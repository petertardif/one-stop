'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { BookOpen, GripVertical, Heart, Pencil, Trash2 } from 'lucide-react'
import { ColumnFilter } from '@/components/ColumnFilter'
import { Tooltip } from '@/components/Tooltip'
import {
  COOK_TIMES, COOK_TIME_META, DIFFICULTIES, DIFFICULTY_LABEL, SLOTS, SLOT_META, type Meal,
} from '@/lib/meals'
import { useMealMutations } from './useMeals'
import { StarRating } from './StarRating'
import { CookTimeTag, DifficultyPill, SlotChip } from './MealChips'
import { MEAL_DRAG_TYPE } from './WeekCalendar'

/** The meal library. `draggable` rows can be dropped onto the week calendar. */
export function MealsTable({
  meals, draggable = false, recipeView = false, canDelete, onEdit, onDelete,
}: {
  meals: Meal[]
  draggable?: boolean
  recipeView?: boolean
  canDelete: boolean
  onEdit: (m: Meal) => void
  onDelete: (m: Meal) => void
}) {
  const { rate, favorite } = useMealMutations()
  const [search, setSearch] = useState('')
  const [types, setTypes] = useState<string[]>([])
  const [diffs, setDiffs] = useState<string[]>([])
  const [times, setTimes] = useState<string[]>([])
  const [favOnly, setFavOnly] = useState(false)
  const [kidOnly, setKidOnly] = useState(false)

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return meals.filter((m) =>
      (!q || m.title.toLowerCase().includes(q) || (m.description ?? '').toLowerCase().includes(q)) &&
      (types.length === 0 || m.meal_types.some((t) => types.includes(t))) &&
      (diffs.length === 0 || diffs.includes(m.difficulty)) &&
      (times.length === 0 || times.includes(m.cook_time)) &&
      (!favOnly || m.is_favorite) &&
      (!kidOnly || m.kid_friendly)
    )
  }, [meals, search, types, diffs, times, favOnly, kidOnly])

  const colCount = 8 + (draggable ? 1 : 0)

  return (
    <>
      <div className="meals-table-controls">
        <input type="search" className="meals-search" placeholder="🔎 Search meals…" value={search}
          onChange={(e) => setSearch(e.target.value)} />
        <button className={`meals-toggle${favOnly ? ' meals-toggle--on' : ''}`} aria-pressed={favOnly}
          onClick={() => setFavOnly((v) => !v)}>
          <Heart size={14} /> My favorites
        </button>
        <button className={`meals-toggle${kidOnly ? ' meals-toggle--on' : ''}`} aria-pressed={kidOnly}
          onClick={() => setKidOnly((v) => !v)}>
          🧒 Kid-friendly
        </button>
        {draggable && <span className="meals-hint">Tip: drag a meal onto a day to plan it ✨</span>}
      </div>

      <div className="ledger-table-wrap">
        <table className="ledger-table meals-table">
          <thead>
            <tr>
              {draggable && <th aria-label="Drag" />}
              <th aria-label="Favorite" />
              <th>Meal</th>
              <th>
                <ColumnFilter label="Type" mode="multi" allLabel="All types" selected={types} onChange={setTypes}
                  options={SLOTS.map((s) => ({ value: s, label: `${SLOT_META[s].emoji} ${SLOT_META[s].label}` }))} />
              </th>
              <th>
                <ColumnFilter label="Difficulty" mode="multi" allLabel="All" selected={diffs} onChange={setDiffs}
                  options={DIFFICULTIES.map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] }))} />
              </th>
              <th>
                <ColumnFilter label="Time to Cook" mode="multi" allLabel="All" selected={times} onChange={setTimes}
                  options={COOK_TIMES.map((t) => ({ value: t, label: `${COOK_TIME_META[t].emoji} ${COOK_TIME_META[t].label}` }))} />
              </th>
              <th>Family rating</th>
              <th>Your rating</th>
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
                {draggable && <td className="meals-grip"><GripVertical size={14} /></td>}
                <td>
                  <Tooltip text={m.is_favorite ? 'Remove from my favorites' : 'Add to my favorites'}>
                    <button className={`meals-heart${m.is_favorite ? ' meals-heart--on' : ''}`}
                      aria-pressed={m.is_favorite} aria-label="Favorite"
                      onClick={() => favorite.mutate({ id: m.id, value: !m.is_favorite })}>
                      <Heart size={16} />
                    </button>
                  </Tooltip>
                </td>
                <td className="meals-title-cell">
                  <Link href={`/meals/recipes/${m.id}`} className="meals-title">{m.title}</Link>
                  {m.kid_friendly && <Tooltip text="Kid-friendly"><span className="meals-kid">🧒</span></Tooltip>}
                  {m.description && <div className="meals-desc">{m.description}</div>}
                  {recipeView && (
                    <div className="meals-desc">
                      {m.ingredients.length} ingredient{m.ingredients.length === 1 ? '' : 's'} · {m.steps.length} step{m.steps.length === 1 ? '' : 's'}
                    </div>
                  )}
                </td>
                <td><span className="meals-chips">{m.meal_types.map((t) => <SlotChip key={t} slot={t} />)}</span></td>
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
                      <button className="icon-btn icon-btn--delete" onClick={() => onDelete(m)} aria-label="Delete"><Trash2 size={16} /></button>
                    </Tooltip>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={colCount} className="col-center meals-empty">
                  {meals.length === 0 ? 'No meals yet — add your family’s first favorite! 🥘' : 'No meals match those filters.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
