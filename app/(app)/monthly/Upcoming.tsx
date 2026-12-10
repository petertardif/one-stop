'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRightToLine, ChevronDown, ChevronUp, Copy, Pencil, Plus, Search, StickyNote, Trash2,
} from 'lucide-react'
import { Spinner } from '@/components/Spinner'
import { Tooltip } from '@/components/Tooltip'
import { ColumnFilter } from '@/components/ColumnFilter'
import { RecordModal, ModalField } from '@/components/RecordModal'
import { DragHandle, useDragHandle } from '@/components/DragHandle'
import { CheckboxesTotalCard, useRowSelection } from '@/components/CheckboxesTotal'
import { BUDGET_ACCOUNTS, BudgetAccountIcon, type BudgetAccount } from '@/components/BudgetAccount'
import { formatMoneyCents, money } from '@/lib/format'
import { canWriteUpcoming, type UpcomingInput, type UpcomingItem } from '@/lib/upcoming'

type SortKey = 'description' | 'category' | 'expected_date' | 'amount'

interface FormState {
  id: string | null
  description: string
  category: string
  type: 'income' | 'expense'
  budget_account: '' | BudgetAccount
  expected_date: string
  amount: string
  notes: string
}

const todayISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const emptyForm = (): FormState => ({
  id: null, description: '', category: '', type: 'expense', budget_account: '',
  expected_date: todayISO(), amount: '', notes: '',
})
const COL_COUNT = 9

async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = (await res.json().catch(() => ({}))) as { error?: unknown }
  if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Something went wrong')
  return data
}

// Ledger › Upcoming: a shared list of expected transactions. Parents add/edit/delete/
// duplicate/reorder and "Move to ledger" (→ unposted rows dated today in the admin's
// ledger, removed from here). Everyone else views.
export function Upcoming({ role }: { role: string }) {
  const qc = useQueryClient()
  const canWrite = canWriteUpcoming(role)
  const selection = useRowSelection()
  const [form, setForm] = useState<FormState>(emptyForm())
  const [search, setSearch] = useState('')
  const [cats, setCats] = useState<string[]>([])
  const [sortKey, setSortKey] = useState<SortKey | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [dragId, setDragId] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<{ kind: 'delete' | 'move'; ids: string[] } | null>(null)
  const { armedId, arm, disarm } = useDragHandle()
  const formRef = useRef<HTMLDialogElement>(null)
  const confirmRef = useRef<HTMLDialogElement>(null)
  const headerCheckboxRef = useRef<HTMLInputElement>(null)

  const { data: items = [], isLoading } = useQuery<UpcomingItem[]>({
    queryKey: ['upcoming'],
    queryFn: () => send('/api/upcoming', 'GET') as Promise<UpcomingItem[]>,
  })
  const { data: categories = [] } = useQuery<string[]>({
    queryKey: ['categories'],
    queryFn: () => send('/api/categories', 'GET') as Promise<string[]>,
  })

  const refresh = () => qc.invalidateQueries({ queryKey: ['upcoming'] })
  const afterBulk = () => { refresh(); selection.clear() }

  const save = useMutation({
    mutationFn: ({ id, body }: { id: string | null; body: UpcomingInput }) =>
      send(id ? `/api/upcoming/${id}` : '/api/upcoming', id ? 'PUT' : 'POST', body),
    onSuccess: () => { refresh(); formRef.current?.close() },
  })
  const remove = useMutation({ mutationFn: (ids: string[]) => send('/api/upcoming/bulk-delete', 'POST', { ids }), onSuccess: afterBulk })
  const duplicate = useMutation({ mutationFn: (ids: string[]) => send('/api/upcoming/bulk-duplicate', 'POST', { ids }), onSuccess: afterBulk })
  const move = useMutation({
    mutationFn: (ids: string[]) => send('/api/upcoming/move-to-ledger', 'POST', {
      ids, tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }),
    onSuccess: () => {
      afterBulk()
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['christmas'] })
      qc.invalidateQueries({ queryKey: ['weekly-budget'] })
    },
  })
  const reorder = useMutation({
    mutationFn: (ids: string[]) => send('/api/upcoming/reorder', 'POST', { ids }),
    onMutate: async (ids: string[]) => {
      await qc.cancelQueries({ queryKey: ['upcoming'] })
      const prev = qc.getQueryData<UpcomingItem[]>(['upcoming'])
      if (prev) {
        const byId = new Map(prev.map((r) => [r.id, r]))
        qc.setQueryData(['upcoming'], ids.map((id) => byId.get(id)).filter(Boolean))
      }
      return { prev }
    },
    onError: (_e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(['upcoming'], ctx.prev) },
    onSettled: refresh,
  })

  const today = todayISO()
  const categoryOptions = useMemo(
    () => Array.from(new Set(items.map((i) => i.category))).sort().map((c) => ({ value: c, label: c })),
    [items],
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = items.filter((r) =>
      (!q || r.description.toLowerCase().includes(q) || r.category.toLowerCase().includes(q) ||
        (r.notes ?? '').toLowerCase().includes(q)) &&
      (cats.length === 0 || cats.includes(r.category)))
    if (sortKey) {
      const val = (r: UpcomingItem): string | number =>
        sortKey === 'amount' ? r.amount : sortKey === 'expected_date' ? r.expected_date : r[sortKey].toLowerCase()
      list = [...list].sort((a, b) => {
        const av = val(a), bv = val(b)
        if (av < bv) return sortDir === 'asc' ? -1 : 1
        if (av > bv) return sortDir === 'asc' ? 1 : -1
        return 0
      })
    }
    return list
  }, [items, search, cats, sortKey, sortDir])

  const reorderable = canWrite && !sortKey && !search.trim() && cats.length === 0
  const total = rows.reduce((s, r) => s + r.amount, 0)
  const overdueCount = rows.filter((r) => r.expected_date < today).length

  const selectable = (r: UpcomingItem) => ({ id: r.id, amount: r.amount, meta: undefined })
  const syncSelection = selection.sync
  useEffect(() => { syncSelection(items.map(selectable)) }, [items, syncSelection])
  const selectedIds = items.filter((r) => selection.has(r.id)).map((r) => r.id)
  const allSelected = rows.length > 0 && rows.every((r) => selection.has(r.id))
  const someSelected = rows.some((r) => selection.has(r.id))
  useEffect(() => {
    if (headerCheckboxRef.current) headerCheckboxRef.current.indeterminate = someSelected && !allSelected
  }, [someSelected, allSelected])

  const toggleSort = (k: SortKey) => {
    if (sortKey !== k) { setSortKey(k); setSortDir('asc') }
    else if (sortDir === 'asc') setSortDir('desc')
    else setSortKey(null)
  }
  const sortableTh = (k: SortKey, content: React.ReactNode, className?: string) => (
    <th className={['sortable', className].filter(Boolean).join(' ')} onClick={() => toggleSort(k)}
      aria-sort={sortKey === k ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <span className="th-sort">{content}
        {sortKey === k ? (sortDir === 'asc' ? <ChevronUp size={13} /> : <ChevronDown size={13} />) : null}
      </span>
    </th>
  )

  const handleDrop = (targetId: string) => {
    if (!dragId || dragId === targetId) { setDragId(null); return }
    const ordered = [...items]
    const from = ordered.findIndex((r) => r.id === dragId)
    const to = ordered.findIndex((r) => r.id === targetId)
    setDragId(null)
    if (from === -1 || to === -1) return
    const [moved] = ordered.splice(from, 1)
    ordered.splice(to, 0, moved)
    reorder.mutate(ordered.map((r) => r.id))
  }

  const openAdd = () => { save.reset(); setForm(emptyForm()); formRef.current?.showModal() }
  const openEdit = (r: UpcomingItem) => {
    save.reset()
    setForm({
      id: r.id, description: r.description, category: r.category, type: r.type,
      budget_account: r.budget_account ?? '', expected_date: r.expected_date,
      amount: Math.abs(r.amount).toFixed(2), notes: r.notes ?? '',
    })
    formRef.current?.showModal()
  }
  const onSave = () => {
    const amt = Math.abs(parseFloat(form.amount))
    save.mutate({
      id: form.id,
      body: {
        description: form.description.trim(),
        category: form.category.trim().toUpperCase(),
        type: form.type,
        budget_account: form.budget_account || null,
        expected_date: form.expected_date,
        amount: form.type === 'expense' ? -amt : amt,
        notes: form.notes.trim() || null,
      },
    })
  }
  const canSave = parseFloat(form.amount) > 0 && form.category.trim() !== '' &&
    form.description.trim() !== '' && form.expected_date !== ''

  const askConfirm = (kind: 'delete' | 'move', ids: string[]) => {
    if (ids.length === 0) return
    setConfirm({ kind, ids }); confirmRef.current?.showModal()
  }
  const confirmCount = confirm?.ids.length ?? 0
  const plural = (n: number) => `${n} item${n === 1 ? '' : 's'}`
  const actionError = (move.error ?? remove.error ?? duplicate.error ?? reorder.error)?.message

  return (
    <>
      <div className="ledger-header">
        <div className="weekly-cards">
          <div className="weekly-budget-card">
            <div className="weekly-budget-card__info">
              <span className="weekly-budget-card__label">Upcoming total</span>
              <span className="weekly-budget-card__range weekly-budget-card__range--matched">
                {plural(rows.length)}{overdueCount > 0 ? ` · ${overdueCount} overdue` : ''}
              </span>
            </div>
            <div className={`weekly-budget-card__amount${total < 0 ? ' negative' : ''}`}>{money(total)}
              <span className="weekly-budget-card__amount-label">total</span>
            </div>
          </div>
          <CheckboxesTotalCard selection={selection} />
        </div>

        <div className="ledger-controls">
          <div className="ledger-search">
            <Search size={14} />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search upcoming…" aria-label="Search upcoming" />
          </div>
          {canWrite && (
            <div className="ledger-actions">
              <button className="primary" onClick={openAdd}><Plus size={14} /> Add</button>
              <button onClick={() => askConfirm('move', selectedIds)} disabled={selectedIds.length === 0 || move.isPending}>
                <ArrowRightToLine size={14} /> {move.isPending ? 'Moving…' : 'Move to Ledger'}
              </button>
              <button onClick={() => duplicate.mutate(selectedIds)} disabled={selectedIds.length === 0 || duplicate.isPending}>
                <Copy size={14} /> {duplicate.isPending ? 'Duplicating…' : 'Duplicate'}
              </button>
              <button onClick={() => askConfirm('delete', selectedIds)} disabled={selectedIds.length === 0 || remove.isPending}>
                <Trash2 size={14} /> Delete
              </button>
            </div>
          )}
        </div>
        {actionError && <p className="negative">{actionError}</p>}
      </div>

      {isLoading && <Spinner />}

      <datalist id="upcoming-categories-list">
        {categories.map((c) => <option key={c} value={c} />)}
      </datalist>

      <div className="ledger-table-wrap">
        <table className="ledger-table">
          <thead>
            <tr>
              <th className="col-center">
                <input ref={headerCheckboxRef} type="checkbox" checked={allSelected} aria-label="Select all"
                  onChange={(e) => selection.setMany(rows.map(selectable), e.target.checked)} />
              </th>
              {sortableTh('description', 'Description', 'desc-col')}
              <th>
                <ColumnFilter label="Category" mode="multi" allLabel="All categories"
                  selected={cats} onChange={setCats} options={categoryOptions} />
              </th>
              <th className="col-center col-narrow">Type</th>
              <th className="col-center col-narrow">Pay From</th>
              {sortableTh('expected_date', 'Expected Date', 'col-narrow')}
              {sortableTh('amount', 'Amount', 'amount-col col-center')}
              <th>Notes</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isCredit = r.amount >= 0
              const overdue = r.expected_date < today
              return (
                <tr key={r.id}
                  className={[
                    isCredit ? 'credit-row' : 'debit-row',
                    overdue ? 'upcoming-overdue' : '',
                    reorderable ? 'draggable-row' : '',
                    dragId === r.id ? 'dragging' : '',
                  ].filter(Boolean).join(' ')}
                  draggable={reorderable && armedId === r.id}
                  onDragStart={reorderable ? () => setDragId(r.id) : undefined}
                  onDragOver={reorderable ? (e) => e.preventDefault() : undefined}
                  onDrop={reorderable ? () => handleDrop(r.id) : undefined}
                  onDragEnd={reorderable ? () => { setDragId(null); disarm() } : undefined}>
                  <td className="col-center">
                    <span className="row-check">
                      {reorderable && <DragHandle onArm={() => arm(r.id)} />}
                      <input type="checkbox" checked={selection.has(r.id)} onChange={() => selection.toggle(selectable(r))}
                        aria-label={`Select ${r.description}`} />
                    </span>
                  </td>
                  <td className="desc-col">{r.description}</td>
                  <td>{r.category}</td>
                  <td className="col-center col-narrow">{isCredit ? 'Credit' : 'Debit'}</td>
                  <td className="col-center col-narrow">
                    {r.budget_account && <BudgetAccountIcon account={r.budget_account} />}
                  </td>
                  <td className="col-narrow">
                    <span className="upcoming-date">
                      {r.expected_date}
                      {overdue && <span className="status-badge status-badge--sell">Overdue</span>}
                    </span>
                  </td>
                  <td className={`col-center ${isCredit ? 'positive' : 'negative'}`}>
                    {isCredit ? '+' : '−'}{Math.abs(r.amount).toFixed(2)}
                  </td>
                  <td>
                    {r.notes && (
                      <Tooltip text={r.notes}><span className="notes-icon"><StickyNote size={14} /></span></Tooltip>
                    )}
                  </td>
                  <td className="upcoming-actions">
                    {canWrite && (
                      <>
                        <Tooltip text="Edit">
                          <button className="icon-btn icon-btn--edit" onClick={() => openEdit(r)} aria-label="Edit"><Pencil size={16} /></button>
                        </Tooltip>
                        <Tooltip text="Delete">
                          <button className="icon-btn icon-btn--delete" onClick={() => askConfirm('delete', [r.id])} aria-label="Delete"><Trash2 size={16} /></button>
                        </Tooltip>
                      </>
                    )}
                  </td>
                </tr>
              )
            })}
            {!isLoading && rows.length === 0 && (
              <tr>
                <td colSpan={COL_COUNT} className="col-center">
                  {items.length === 0 ? 'Nothing upcoming yet.' : 'No upcoming items match your filters.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <RecordModal dialogRef={formRef} title={form.id ? 'Edit upcoming' : 'New upcoming'}
        onSave={onSave} saving={save.isPending} canSave={canSave}>
        <ModalField label="Expected date">
          <input type="date" value={form.expected_date} onChange={(e) => setForm({ ...form, expected_date: e.target.value })} />
        </ModalField>
        <ModalField label="Category">
          <input list="upcoming-categories-list" placeholder="Category" value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value.toUpperCase() })} />
        </ModalField>
        <ModalField label="Description" full>
          <input placeholder="Description" value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </ModalField>
        <ModalField label="Type">
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as 'income' | 'expense' })}>
            <option value="income">+ Credit</option>
            <option value="expense">− Debit</option>
          </select>
        </ModalField>
        <ModalField label="Amount">
          <input type="text" inputMode="numeric" placeholder="0.00" value={form.amount}
            onChange={(e) => setForm({ ...form, amount: formatMoneyCents(e.target.value) })} />
        </ModalField>
        <ModalField label="Pay from">
          <select value={form.budget_account} onChange={(e) => setForm({ ...form, budget_account: e.target.value as '' | BudgetAccount })}>
            <option value="">N/A</option>
            {BUDGET_ACCOUNTS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
          </select>
        </ModalField>
        <ModalField label="Notes" full>
          <input placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </ModalField>
        {save.isError && <p className="record-field--full negative">{save.error.message}</p>}
      </RecordModal>

      <dialog ref={confirmRef} className="confirm-dialog">
        <p>
          {confirm?.kind === 'move'
            ? <>Move {plural(confirmCount)} to the Ledger? Each becomes an unposted transaction dated today and is removed from Upcoming.</>
            : <>Delete {plural(confirmCount)}? This can&apos;t be undone.</>}
        </p>
        <div className="dialog-actions">
          <button onClick={() => confirmRef.current?.close()}>Cancel</button>
          <button className={confirm?.kind === 'move' ? 'primary' : 'danger'} onClick={() => {
            if (confirm?.kind === 'move') move.mutate(confirm.ids)
            else if (confirm) remove.mutate(confirm.ids)
            confirmRef.current?.close()
          }}>
            {confirm?.kind === 'move' ? 'Move to Ledger' : 'Delete'}
          </button>
        </div>
      </dialog>
    </>
  )
}
