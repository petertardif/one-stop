'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Palette, Plus } from 'lucide-react'
import { Tooltip } from '@/components/Tooltip'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { pillTextColor, type GiftRecipient } from '@/lib/gifts'

const NEW_COLOR = '#B91C1C'

export function useGiftRecipients() {
  return useQuery<GiftRecipient[]>({
    queryKey: ['gift-recipients'],
    queryFn: async () => {
      const res = await fetch('/api/christmas/recipients')
      if (!res.ok) throw new Error('Failed to load names')
      return res.json()
    },
    staleTime: 60_000,
  })
}

/** Replace a transaction's Gift For set. */
export async function saveGiftRecipients(transactionId: string, ids: string[]) {
  const res = await fetch(`/api/christmas/${transactionId}/recipients`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipient_ids: ids }),
  })
  if (!res.ok) throw new Error('Failed to save Gift For')
}

/** A colored name pill; text flips white/dark gray by contrast. */
export function GiftPill({ r }: { r: GiftRecipient }) {
  const ref = useRef<HTMLSpanElement>(null)
  // Colors are user data, so set them as CSS custom properties rather than inline styles.
  useLayoutEffect(() => {
    ref.current?.style.setProperty('--pill-bg', r.color)
    ref.current?.style.setProperty('--pill-fg', pillTextColor(r.color))
  }, [r.color])
  return <span ref={ref} className="gift-pill">{r.name}</span>
}

export function GiftPills({ ids, all }: { ids: string[]; all: GiftRecipient[] }) {
  const chosen = all.filter((r) => ids.includes(r.id))
  return <span className="gift-pills">{chosen.map((r) => <GiftPill key={r.id} r={r} />)}</span>
}

/**
 * Multi-select of Gift For names: a checkbox per name, plus a type-in box + color picker to add a new name (auto-selected).
 */
export function GiftForPicker({
  value, onChange, canEdit, single = false, allowAdd = canEdit,
}: {
  value: string[]
  onChange: (ids: string[]) => void
  canEdit: boolean
  /** Pick at most one name (e.g. Wishlist owner); clicking the chosen one clears it. */
  single?: boolean
  /** Show the add-a-name box (adding names is parents-only on the API). */
  allowAdd?: boolean
}) {
  const qc = useQueryClient()
  const { data: all = [] } = useGiftRecipients()
  const [name, setName] = useState('')
  const [color, setColor] = useState(NEW_COLOR)
  const colorRef = useRef<HTMLLabelElement>(null)
  // Chosen color shows as the button's swatch (CSS var, no inline style).
  useLayoutEffect(() => {
    colorRef.current?.style.setProperty('--swatch', color)
    colorRef.current?.style.setProperty('--swatch-fg', pillTextColor(color))
  }, [color, canEdit])

  const add = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/christmas/recipients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), color }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(typeof body.error === 'string' ? body.error : 'Could not add name')
      return body as GiftRecipient
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['gift-recipients'] })
      if (single) onChange([r.id])
      else if (!value.includes(r.id)) onChange([...value, r.id])
      setName('')
    },
  })

  const toggle = (id: string) => onChange(value.includes(id)
    ? value.filter((v) => v !== id)
    : single ? [id] : [...value, id])
  const trimmed = name.trim()
  const duplicate = trimmed !== '' && all.some((r) => r.name.toLowerCase() === trimmed.toLowerCase())
  const canAdd = trimmed !== '' && !duplicate && !add.isPending
  const onAdd = (e: { preventDefault: () => void }) => { e.preventDefault(); if (canAdd) add.mutate() }

  return (
    <div className="gift-picker">
      <ul className="gift-picker__list">
        {all.map((r) => (
          <li key={r.id}>
            <label className="gift-picker__row">
              <input type="checkbox" checked={value.includes(r.id)} disabled={!canEdit} onChange={() => toggle(r.id)} />
              <GiftPill r={r} />
            </label>
          </li>
        ))}
      </ul>
      {canEdit && allowAdd && (
        // Not a <form>: this picker also renders inside the transaction modal's form.
        <div className="gift-picker__add">
          <input type="text" placeholder="Add a name…" value={name} maxLength={60}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') onAdd(e) }} />
          <Tooltip text="Pick a color">
            <label ref={colorRef} className="gift-picker__color-btn">
              <Palette size={16} />
              <input type="color" value={color} aria-label="Color for new name"
                onChange={(e) => setColor(e.target.value)} />
            </label>
          </Tooltip>
          <button type="button" className="primary gift-picker__add-btn" onClick={onAdd} disabled={!canAdd}>
            <Plus size={14} /> {add.isPending ? 'Adding…' : 'Add'}
          </button>
        </div>
      )}
      {duplicate && <p className="negative gift-picker__error">“{trimmed}” is already on the list.</p>}
      {add.isError && <p className="negative gift-picker__error">{add.error.message}</p>}
    </div>
  )
}

/** Table cell: pills; parents click to open the picker in a popover (saves on change). */
export function GiftForCell({
  transactionId, ids, canEdit, onSaved,
}: { transactionId: string; ids: string[]; canEdit: boolean; onSaved: () => void }) {
  const { data: all = [] } = useGiftRecipients()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(ids)
  const btnRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  useEffect(() => { if (!open) setDraft(ids) }, [ids, open])

  const save = useMutation({
    mutationFn: (next: string[]) => saveGiftRecipients(transactionId, next),
    onSuccess: onSaved,
  })

  // Position below the cell (fixed, so the table's scroll container can't clip it).
  useLayoutEffect(() => {
    if (!open || !btnRef.current || !popRef.current) return
    const r = btnRef.current.getBoundingClientRect()
    const pop = popRef.current
    const h = pop.offsetHeight
    const top = r.bottom + 4 + h > window.innerHeight ? Math.max(8, r.top - 4 - h) : r.bottom + 4
    pop.style.setProperty('top', `${top}px`)
    pop.style.setProperty('left', `${Math.min(r.left, window.innerWidth - pop.offsetWidth - 8)}px`)
  }, [open, all.length])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!popRef.current?.contains(t) && !btnRef.current?.contains(t)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  const onChange = (next: string[]) => { setDraft(next); save.mutate(next) }

  if (!canEdit) return <GiftPills ids={ids} all={all} />

  return (
    <>
      <button ref={btnRef} type="button" className="gift-cell" onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog" aria-expanded={open}>
        {draft.length > 0 ? <GiftPills ids={draft} all={all} /> : <span className="gift-cell__empty">+ Add</span>}
      </button>
      {open && createPortal(
        <div ref={popRef} className="gift-popover" role="dialog" aria-label="Gift for">
          <GiftForPicker value={draft} onChange={onChange} canEdit />
        </div>,
        document.body,
      )}
    </>
  )
}
