'use client'

import { useMemo, useRef, useState } from 'react'
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react'
import { Spinner } from '@/components/Spinner'
import { Tooltip } from '@/components/Tooltip'
import { RecordModal, ModalField } from '@/components/RecordModal'
import { DragHandle, useDragHandle } from '@/components/DragHandle'
import { formatMoneyCents, money } from '@/lib/format'
import { isParent } from '@/lib/roles'
import { SANTA_PRIORITY, GiftRecipient } from '@/lib/gifts'
import { MAX_WISHLIST_ITEMS, Wishlist as WishlistT, WishlistItem } from '@/lib/wishlists'
import { GiftForPicker, GiftPill, useGiftRecipients } from '../monthly/GiftFor'
import { ChristmasYearPicker } from './useChristmas'
import { useWishlists, useWishlistMutation } from './useWishlists'
import { SantaPaper, santaFonts } from './SantaPaper'

interface ListForm { id?: string; title: string; owner: string[] }
interface ItemForm { listId: string; id?: string; description: string; price: string; url: string }
type Confirm = { kind: 'list'; list: WishlistT } | { kind: 'item'; item: WishlistItem } | null

const rank = (r: GiftRecipient | undefined) => {
  if (!r) return SANTA_PRIORITY.length + 1
  const i = SANTA_PRIORITY.findIndex((p) => p.toLowerCase() === r.name.toLowerCase())
  return i === -1 ? SANTA_PRIORITY.length : i
}

function WishlistCard({ list, owner, onEditList, onDeleteList, onAddItem, onEditItem, onDeleteItem }: {
  list: WishlistT
  owner: GiftRecipient | undefined
  onEditList: () => void
  onDeleteList: () => void
  onAddItem: () => void
  onEditItem: (it: WishlistItem) => void
  onDeleteItem: (it: WishlistItem) => void
}) {
  const { armedId, arm, disarm } = useDragHandle()
  const [dragId, setDragId] = useState<string | null>(null)
  const purchase = useWishlistMutation((v: { id: string; value: boolean }) =>
    ({ url: `/api/wishlists/items/${v.id}/purchased`, method: 'PUT', body: { value: v.value } }))
  const reorder = useWishlistMutation((ids: string[]) =>
    ({ url: `/api/wishlists/${list.id}/reorder`, method: 'POST', body: { ids } }))

  const full = list.items.length >= MAX_WISHLIST_ITEMS
  const total = list.items.reduce((s, it) => s + (it.price ? Number(it.price) : 0), 0)
  const canDrag = list.can_edit_items && list.items.length > 1

  const drop = (targetId: string) => {
    if (!dragId || dragId === targetId) return
    const ids = list.items.map((i) => i.id).filter((id) => id !== dragId)
    ids.splice(ids.indexOf(targetId), 0, dragId)
    reorder.mutate(ids)
  }

  return (
    <SantaPaper
      title={list.title}
      color={owner?.color}
      muted={!owner}
      total={total}
      countLabel={`${list.items.length}/${MAX_WISHLIST_ITEMS} items`}
      banner={owner && <div className="wishlist-card__owner"><GiftPill r={owner} /></div>}
      actions={list.can_edit_list && (
        <>
          <Tooltip text="Edit list">
            <button className="icon-btn" onClick={onEditList} aria-label="Edit list"><Pencil size={14} /></button>
          </Tooltip>
          <Tooltip text="Delete list">
            <button className="icon-btn" onClick={onDeleteList} aria-label="Delete list"><Trash2 size={14} /></button>
          </Tooltip>
        </>
      )}
    >
      {list.items.length === 0 ? (
        <p className="santa-card__empty">No wishes yet</p>
      ) : (
        <ul className="santa-card__items">
          {list.items.map((it) => (
            <li key={it.id}
              className={`santa-card__item wishlist-item${it.purchased ? ' wishlist-item--purchased' : ''}${dragId === it.id ? ' dragging' : ''}`}
              draggable={canDrag && armedId === it.id}
              onDragStart={canDrag ? () => setDragId(it.id) : undefined}
              onDragOver={canDrag ? (e) => e.preventDefault() : undefined}
              onDrop={canDrag ? () => drop(it.id) : undefined}
              onDragEnd={canDrag ? () => { setDragId(null); disarm() } : undefined}>
              {canDrag && <DragHandle onArm={() => arm(it.id)} />}
              {!list.is_mine && (
                <Tooltip text={it.purchased ? 'Mark not purchased' : 'Mark purchased'}>
                  <input type="checkbox" className="wishlist-item__check" checked={it.purchased}
                    aria-label={`Purchased: ${it.description}`}
                    onChange={() => purchase.mutate({ id: it.id, value: !it.purchased })} />
                </Tooltip>
              )}
              <span className="santa-card__desc">
                <span className="wishlist-item__text">{it.description}</span>
                {it.url && (
                  <Tooltip text="Open link">
                    <a href={it.url} target="_blank" rel="noopener noreferrer" className="wishlist-item__link" aria-label="Open link">
                      <ExternalLink size={13} />
                    </a>
                  </Tooltip>
                )}
                {it.purchased && it.purchased_by_name && (
                  <span className="wishlist-item__by">· {it.purchased_by_name}</span>
                )}
              </span>
              <span className="santa-card__leader" />
              <span className="santa-card__price wishlist-item__text">{it.price ? money(Number(it.price)) : '—'}</span>
              {list.can_edit_items && (
                <span className="wishlist-item__actions">
                  <Tooltip text="Edit item">
                    <button className="icon-btn" onClick={() => onEditItem(it)} aria-label="Edit item"><Pencil size={13} /></button>
                  </Tooltip>
                  <Tooltip text="Delete item">
                    <button className="icon-btn" onClick={() => onDeleteItem(it)} aria-label="Delete item"><Trash2 size={13} /></button>
                  </Tooltip>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {list.can_edit_items && (
        <div className="ledger-actions wishlist-card__add">
          {full ? (
            <Tooltip text={`Lists are limited to ${MAX_WISHLIST_ITEMS} items`}>
              <span><button disabled><Plus size={14} /> Add item</button></span>
            </Tooltip>
          ) : (
            <button onClick={onAddItem}><Plus size={14} /> Add item</button>
          )}
        </div>
      )}
    </SantaPaper>
  )
}

/** Christmas › Wishlist: shared per-year wish lists, one paper card each. */
export function Wishlist({ role, year, onYearChange }: {
  role: string
  year: number | null
  onYearChange: (year: number) => void
}) {
  const { data, isLoading, shownYear } = useWishlists(year)
  const { data: recipients = [] } = useGiftRecipients()
  const byId = useMemo(() => new Map(recipients.map((r) => [r.id, r])), [recipients])

  const listRef = useRef<HTMLDialogElement>(null)
  const itemRef = useRef<HTMLDialogElement>(null)
  const confirmRef = useRef<HTMLDialogElement>(null)
  const [listForm, setListForm] = useState<ListForm>({ title: '', owner: [] })
  const [itemForm, setItemForm] = useState<ItemForm>({ listId: '', description: '', price: '', url: '' })
  const [confirm, setConfirm] = useState<Confirm>(null)

  const saveList = useWishlistMutation((f: ListForm) => ({
    url: f.id ? `/api/wishlists/${f.id}` : '/api/wishlists',
    method: f.id ? 'PUT' : 'POST',
    body: { title: f.title.trim(), owner_recipient_id: f.owner[0] ?? null, year: shownYear },
  }), () => listRef.current?.close())

  const saveItem = useWishlistMutation((f: ItemForm) => ({
    url: f.id ? `/api/wishlists/items/${f.id}` : `/api/wishlists/${f.listId}/items`,
    method: f.id ? 'PUT' : 'POST',
    body: {
      description: f.description.trim(),
      price: f.price.trim() === '' ? null : Number(f.price),
      url: f.url.trim() === '' ? null : f.url.trim(),
    },
  }), () => itemRef.current?.close())

  const remove = useWishlistMutation((c: NonNullable<Confirm>) => (c.kind === 'list'
    ? { url: `/api/wishlists/${c.list.id}`, method: 'DELETE' }
    : { url: `/api/wishlists/items/${c.item.id}`, method: 'DELETE' }), () => confirmRef.current?.close())

  const lists = useMemo(() => [...(data?.lists ?? [])].sort((a, b) => {
    const ra = byId.get(a.owner_recipient_id ?? ''), rb = byId.get(b.owner_recipient_id ?? '')
    return rank(ra) - rank(rb)
      || (ra?.name ?? '').localeCompare(rb?.name ?? '')
      || a.title.localeCompare(b.title)
  }), [data, byId])

  const openList = (l?: WishlistT) => {
    saveList.reset()
    setListForm(l ? { id: l.id, title: l.title, owner: l.owner_recipient_id ? [l.owner_recipient_id] : [] } : { title: '', owner: [] })
    listRef.current?.showModal()
  }
  const openItem = (listId: string, it?: WishlistItem) => {
    saveItem.reset()
    setItemForm(it
      ? { listId, id: it.id, description: it.description, price: it.price ? Number(it.price).toFixed(2) : '', url: it.url ?? '' }
      : { listId, description: '', price: '', url: '' })
    itemRef.current?.showModal()
  }
  const ask = (c: NonNullable<Confirm>) => { remove.reset(); setConfirm(c); confirmRef.current?.showModal() }

  return (
    <div className={`santas-list ${santaFonts}`}>
      <div className="ledger-header">
        <div className="ledger-controls">
          <ChristmasYearPicker data={data} shownYear={shownYear} onChange={onYearChange} />
          <div className="ledger-actions">
            <button className="primary" onClick={() => openList()}><Plus size={14} /> Add wishlist</button>
          </div>
        </div>
      </div>

      {isLoading && <Spinner />}

      <h2 className="santas-list__title">Wishlists {shownYear}</h2>
      {!isLoading && lists.length === 0 && (
        <div className="empty-state"><p className="empty-state__text">No wishlists for {shownYear} yet — add one to start wishing! 🎁</p></div>
      )}
      <div className="santas-list__grid">
        {lists.map((l) => (
          <WishlistCard key={l.id} list={l} owner={byId.get(l.owner_recipient_id ?? '')}
            onEditList={() => openList(l)}
            onDeleteList={() => ask({ kind: 'list', list: l })}
            onAddItem={() => openItem(l.id)}
            onEditItem={(it) => openItem(l.id, it)}
            onDeleteItem={(it) => ask({ kind: 'item', item: it })} />
        ))}
      </div>

      <RecordModal dialogRef={listRef} title={listForm.id ? 'Edit wishlist' : 'New wishlist'}
        onSave={() => saveList.mutate(listForm)} saving={saveList.isPending} canSave={listForm.title.trim() !== ''}>
        <ModalField label="Wishlist name" full>
          <input value={listForm.title} maxLength={80} autoFocus placeholder="e.g. Lennox's Christmas list"
            onChange={(e) => setListForm({ ...listForm, title: e.target.value })} />
        </ModalField>
        <div className="record-field record-field--full">
          <span>Wishlist owner</span>
          <GiftForPicker single canEdit allowAdd={isParent(role)} value={listForm.owner}
            onChange={(owner) => setListForm({ ...listForm, owner })} />
        </div>
        {saveList.error && <p className="negative record-field--full">{saveList.error.message}</p>}
      </RecordModal>

      <RecordModal dialogRef={itemRef} title={itemForm.id ? 'Edit item' : 'New item'}
        onSave={() => saveItem.mutate(itemForm)} saving={saveItem.isPending} canSave={itemForm.description.trim() !== ''}>
        <ModalField label="Description" full>
          <input value={itemForm.description} maxLength={200} autoFocus placeholder="What's the wish?"
            onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })} />
        </ModalField>
        <ModalField label="Price">
          <input type="text" inputMode="numeric" value={itemForm.price} placeholder="0.00"
            onChange={(e) => setItemForm({ ...itemForm, price: formatMoneyCents(e.target.value) })} />
        </ModalField>
        <ModalField label="Link">
          <input type="url" value={itemForm.url} placeholder="https://…"
            onChange={(e) => setItemForm({ ...itemForm, url: e.target.value })} />
        </ModalField>
        {saveItem.error && <p className="negative record-field--full">{saveItem.error.message}</p>}
      </RecordModal>

      <dialog ref={confirmRef} className="confirm-dialog">
        <p>
          {confirm?.kind === 'list'
            ? <>Delete the wishlist “{confirm.list.title}” and its {confirm.list.items.length} items? This can&apos;t be undone.</>
            : <>Delete “{confirm?.item.description}”?</>}
        </p>
        {remove.error && <p className="negative">{remove.error.message}</p>}
        <div className="dialog-actions">
          <button onClick={() => confirmRef.current?.close()}>Cancel</button>
          <button className="danger" disabled={remove.isPending} onClick={() => confirm && remove.mutate(confirm)}>
            {remove.isPending ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </dialog>
    </div>
  )
}
