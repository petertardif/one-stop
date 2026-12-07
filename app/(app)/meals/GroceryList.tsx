'use client'

import { FormEvent, useState } from 'react'
import { Plus, ShoppingBasket, UtensilsCrossed, X } from 'lucide-react'
import { Tooltip } from '@/components/Tooltip'
import { Spinner } from '@/components/Spinner'
import { useGroceries, type GroceryItem } from './useMeals'
import { WeekNav } from './WeekCalendar'

/** The week's shared shopping checklist: planned meals' ingredients + extras. */
export function GroceryList({ weekStart, onWeekChange }: { weekStart: string; onWeekChange: (ws: string) => void }) {
  const { list, add, check, remove } = useGroceries(weekStart)
  const [text, setText] = useState('')
  const items = list.data ?? []
  const done = items.filter((i) => i.checked).length

  const groups = new Map<string, GroceryItem[]>()
  for (const i of items) {
    const k = i.meal_title ?? 'Extras'
    groups.set(k, [...(groups.get(k) ?? []), i])
  }

  const onAdd = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    add.mutate(text.trim(), { onSuccess: () => setText('') })
  }

  return (
    <div className="grocery">
      <div className="grocery__top">
        <WeekNav weekStart={weekStart} onChange={onWeekChange} />
        {items.length > 0 && (
          <div className="grocery__progress">
            <div className="grocery__bar"><div className={`grocery__fill grocery__fill--${Math.round((done / items.length) * 10)}`} /></div>
            <span>{done} of {items.length} picked up{done === items.length ? ' · All done!' : ''}</span>
          </div>
        )}
      </div>

      <form className="grocery__add" onSubmit={onAdd}>
        <input type="text" className="ledger-filter" aria-label="Add grocery item" placeholder="Add something else (milk, paper towels…)" value={text}
          onChange={(e) => setText(e.target.value)} />
        <div className="ledger-actions">
          <button type="submit" className="primary" disabled={!text.trim() || add.isPending}>
            <Plus size={14} /> {add.isPending ? 'Adding…' : 'Add item'}
          </button>
        </div>
      </form>

      {list.isLoading && <Spinner />}
      {!list.isLoading && items.length === 0 && (
        <p className="empty-state empty-state__text">Nothing on the list yet. Plan some meals with ingredients and they’ll show up here.</p>
      )}

      <div className="grocery__groups">
        {Array.from(groups.entries()).map(([title, group]) => (
          <section key={title} className="grocery__group">
            <h3>{title === 'Extras' ? <><ShoppingBasket size={14} /> Extras</> : <><UtensilsCrossed size={14} /> {title}</>}</h3>
            <ul>
              {group.map((i) => (
                <li key={i.id} className={i.checked ? 'grocery__item grocery__item--checked' : 'grocery__item'}>
                  <label>
                    <input type="checkbox" checked={i.checked}
                      onChange={(e) => check.mutate({ id: i.id, checked: e.target.checked })} />
                    <span>{i.text}</span>
                  </label>
                  {i.meal_id === null && (
                    <Tooltip text="Remove item">
                      <button className="icon-btn icon-btn--delete" onClick={() => remove.mutate(i.id)} aria-label="Remove">
                        <X size={14} />
                      </button>
                    </Tooltip>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
