'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Baby, BookOpen, Plus, Shuffle, ChevronDown, ChevronUp, GripVertical, Heart, Pencil, Search, Trash2 } from 'lucide-react'
import { ColumnFilter } from '@/components/ColumnFilter'
import { Tooltip } from '@/components/Tooltip'
import {
  COOK_TIMES, COOK_TIME_META, DIFFICULTIES, DIFFICULTY_LABEL, SLOTS, SLOT_META, type Meal,
} from '@/lib/meals'
import { useMealMutations } from './useMeals'
import { StarRating } from './StarRating'
import { CookTimeTag, DifficultyPill, SlotChip } from './MealChips'
import { MEAL_DRAG_TYPE } from './WeekCalendar'

type SortKey = 'title' | 'avg' | 'mine'
const YES_NO = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]
const matchesYesNo = (sel: string[], v: boolean) => sel.length === 0 || sel.includes(v ? 'yes' : 'no')

/** The meal library. `draggable` rows can be dropped onto the week calendar. */
export function MealsTable({
  meals, draggable = false, recipeView = false, canDelete, onAdd, onRandomize, randomizing = false, onEdit, onDelete,
}: {
  meals: Meal[]
  draggable?: boolean
  recipeView?: boolean
  canDelete: boolean
  onAdd: () => void
  /** Weekly Menu only: fill Mon–Fri dinners at random. */
  onRandomize?: () => void
  randomizing?: boolean
  onEdit: (m: Meal) => void
  onDelete: (meals: Meal[], done: () => void) => void
}) {
  const { rate, favorite } = useMealMutations()
  const [search, setSearch] = useState('')
  const [types, setTypes] = useState<string[]>([])
  const [diffs, setDiffs] = useState<string[]>([])
  const [times, setTimes] = useState<string[]>([])
  const [favs, setFavs] = useState<string[]>([])
  const [kids, setKids] = useState<string[]>([])
  const [sortKey, setSortKey] = useState<SortKey | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const out = meals.filter((m) =>
      (!q || m.title.toLowerCase().includes(q) || (m.description ?? '').toLowerCase().includes(q)) &&
      (types.length === 0 || m.meal_types.some((t) => types.includes(t))) &&
      (diffs.length === 0 || diffs.includes(m.difficulty)) &&
      (times.length === 0 || times.includes(m.cook_time)) &&
      matchesYesNo(favs, m.is_favorite) &&
      matchesYesNo(kids, m.kid_friendly)
    )
    if (!sortKey) return out
    const val = (m: Meal): string | number => {
      switch (sortKey) {
        case 'title': return m.title.toLowerCase()
        case 'avg': return m.avg_rating ?? -1
        case 'mine': return m.my_rating ?? -1
      }
    }
    return [...out].sort((a, b) => {
      const av = val(a), bv = val(b)
      if (av < bv) return sortDir === 'asc' ? -1 : 1
      if (av > bv) return sortDir === 'asc' ? 1 : -1
      return 0
    })
  }, [meals, search, types, diffs, times, favs, kids, sortKey, sortDir])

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

  const toggleSelect = (id: string) => setSelected((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id); else next.add(id)
    return next
  })
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id))
  const selectedMeals = meals.filter((m) => selected.has(m.id))

  const colCount = 9 + (draggable ? 1 : 0)

  return (
    <>
      <div className="ledger-controls">
        <div className="ledger-search">
          <Search size={14} />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search meals…" aria-label="Search meals" />
        </div>
        <div className="ledger-actions">
          <button className="primary" onClick={onAdd}><Plus size={14} /> Add meal</button>
          {onRandomize && (
            <Tooltip text="Fill Mon–Fri dinners at random (locked dinners stay)">
              <button onClick={onRandomize} disabled={randomizing}>
                <Shuffle size={14} /> {randomizing ? 'Randomizing…' : 'Randomize dinners'}
              </button>
            </Tooltip>
          )}
          {canDelete && (
            <button onClick={() => onDelete(selectedMeals, () => setSelected(new Set()))} disabled={selected.size === 0}>
              <Trash2 size={14} /> Delete
            </button>
          )}
        </div>
      </div>

      <div className="ledger-table-wrap">
        <table className="ledger-table meals-table">
          <thead>
            <tr>
              <th className="col-center">
                {canDelete && (
                  <input type="checkbox" checked={allSelected} aria-label="Select all"
                    onChange={(e) => setSelected(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set())} />
                )}
              </th>
              {draggable && <th aria-label="Drag" />}
              <th className="col-center">
                <ColumnFilter label="" icon={<Heart size={14} />} mode="multi" allLabel="All" selected={favs} onChange={setFavs}
                  options={[{ value: 'yes', label: 'My favorites' }, { value: 'no', label: 'Not favorites' }]} />
              </th>
              {sortableTh('title', 'Meal')}
              <th>
                <ColumnFilter label="Type" mode="multi" allLabel="All types" selected={types} onChange={setTypes}
                  options={SLOTS.map((s) => ({ value: s, label: SLOT_META[s].label }))} />
              </th>
              <th className="col-center">
                <ColumnFilter label="Kid-friendly" mode="multi" allLabel="All" selected={kids} onChange={setKids} options={YES_NO} />
              </th>
              <th>
                <ColumnFilter label="Difficulty" mode="multi" allLabel="All" selected={diffs} onChange={setDiffs}
                  options={DIFFICULTIES.map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] }))} />
              </th>
              <th>
                <ColumnFilter label="Time to Cook" mode="multi" allLabel="All" selected={times} onChange={setTimes}
                  options={COOK_TIMES.map((t) => ({ value: t, label: COOK_TIME_META[t].label }))} />
              </th>
              {sortableTh('avg', 'Family rating')}
              {sortableTh('mine', 'Your rating')}
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}
                draggable={draggable}
                onDragStart={draggable ? (e) => {
                  e.dataTransfer.setData(MEAL_DRAG_TYPE, m.id)
                  e.dataTransfer.effectAllowed = 'copy'
                } : undefined}
                className={draggable ? 'meals-row--draggable' : undefined}>
                <td className="col-center">
                  {canDelete && <input type="checkbox" checked={selected.has(m.id)} onChange={() => toggleSelect(m.id)} aria-label={`Select ${m.title}`} />}
                </td>
                {draggable && <td className="meals-grip"><GripVertical size={14} /></td>}
                <td className="col-center">
                  <Tooltip text={m.is_favorite ? 'Remove from my favorites' : 'Add to my favorites'}>
                    <button className={`icon-btn meals-heart${m.is_favorite ? ' meals-heart--on' : ''}`}
                      aria-pressed={m.is_favorite} aria-label="Favorite"
                      onClick={() => favorite.mutate({ id: m.id, value: !m.is_favorite })}>
                      <Heart size={16} />
                    </button>
                  </Tooltip>
                </td>
                <td className="meals-title-cell">
                  <Link href={`/meals/recipes/${m.id}`} className="meals-title">{m.title}</Link>
                  {m.description && <Tooltip text={m.description}><div className="meals-desc">{m.description}</div></Tooltip>}
                  {recipeView && (
                    <div className="meals-desc">
                      {m.ingredients.length} ingredient{m.ingredients.length === 1 ? '' : 's'} · {m.steps.length} step{m.steps.length === 1 ? '' : 's'}
                    </div>
                  )}
                </td>
                <td><span className="meals-chips">{m.meal_types.map((t) => <SlotChip key={t} slot={t} />)}</span></td>
                <td className="col-center">
                  {m.kid_friendly && <Tooltip text="Kid-friendly"><span className="meals-kid"><Baby size={16} /></span></Tooltip>}
                </td>
                <td><DifficultyPill d={m.difficulty} /></td>
                <td><CookTimeTag t={m.cook_time} /></td>
                <td>
                  <span className="meals-avg">
                    <StarRating value={m.avg_rating} size={14} />
                    <span className="meals-avg__num">
                      {m.avg_rating ? `${m.avg_rating.toFixed(1)} (${m.rating_count})` : 'No ratings yet'}
                    </span>
                  </span>
                </td>
                <td>
                  <StarRating value={m.my_rating} size={16} label="Your rating"
                    onChange={(stars) => rate.mutate({ id: m.id, stars })} />
                </td>
                <td className="meals-actions">
                  {recipeView && (
                    <Tooltip text="View recipe">
                      <Link className="icon-btn" href={`/meals/recipes/${m.id}`} aria-label="View recipe"><BookOpen size={16} /></Link>
                    </Tooltip>
                  )}
                  <Tooltip text="Edit meal">
                    <button className="icon-btn icon-btn--edit" onClick={() => onEdit(m)} aria-label="Edit"><Pencil size={16} /></button>
                  </Tooltip>
                  {canDelete && (
                    <Tooltip text="Delete meal">
                      <button className="icon-btn icon-btn--delete" onClick={() => onDelete([m], () => {})} aria-label="Delete"><Trash2 size={16} /></button>
                    </Tooltip>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={colCount} className="col-center meals-empty">
                  {meals.length === 0 ? 'No meals yet. Add your family’s first favorite!' : 'No meals match those filters.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
