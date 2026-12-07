'use client'

import { RefObject, useEffect, useMemo, useState } from 'react'
import { Baby, Dices, Heart, Search } from 'lucide-react'
import { RecordModal, ModalField } from '@/components/RecordModal'
import { SLOT_META, parseISODate, type Meal, type Slot } from '@/lib/meals'
import { useFamily, useMealMutations } from './useMeals'
import { StarRating } from './StarRating'

export interface PickTarget { day: string; slot: Slot; mealId?: string; cookId?: string | null }

/** Weighted pick: higher-rated meals more likely; unrated count as 3 stars. */
export function surprise(meals: Meal[]): Meal | null {
  if (meals.length === 0) return null
  const w = meals.map((m) => (m.avg_rating ?? 3) ** 2)
  let r = Math.random() * w.reduce((a, b) => a + b, 0)
  for (let i = 0; i < meals.length; i++) { r -= w[i]; if (r <= 0) return meals[i] }
  return meals[meals.length - 1]
}

/** Choose a meal for one day's slot (search, filtered to the slot's type) + who's cooking. */
export function MealPicker({
  dialogRef, target, meals,
}: { dialogRef: RefObject<HTMLDialogElement>; target: PickTarget | null; meals: Meal[] }) {
  const { plan } = useMealMutations()
  const { data: family = [] } = useFamily()
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState<string | null>(null)
  const [cook, setCook] = useState('')

  useEffect(() => {
    setSearch('')
    setChosen(target?.mealId ?? null)
    setCook(target?.cookId ?? '')
  }, [target])

  const fits = useMemo(
    () => (target ? meals.filter((m) => m.meal_types.includes(target.slot)) : []),
    [meals, target]
  )
  const shown = fits.filter((m) => m.title.toLowerCase().includes(search.trim().toLowerCase()))

  if (!target) return <RecordModal dialogRef={dialogRef} title="Pick a meal" onSave={() => {}} saving={false} canSave={false}>{null}</RecordModal>

  const dayLabel = parseISODate(target.day).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
  const onSave = () => {
    if (!chosen) return
    plan.mutate(
      { day: target.day, slot: target.slot, meal_id: chosen, cook_user_id: target.slot === 'dinner' ? cook || null : null },
      { onSuccess: () => dialogRef.current?.close() },
    )
  }

  return (
    <RecordModal
      dialogRef={dialogRef}
      title={`${SLOT_META[target.slot].label} · ${dayLabel}`}
      onSave={onSave}
      saving={plan.isPending}
      canSave={chosen !== null}
    >
      <div className="record-field--full meal-picker__bar">
        <div className="ledger-search">
          <Search size={14} />
          <input type="search" placeholder="Search meals…" aria-label="Search meals" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="ledger-actions">
          <button type="button" onClick={() => setChosen(surprise(fits)?.id ?? null)} disabled={fits.length === 0}>
            <Dices size={14} /> Surprise me
          </button>
        </div>
      </div>
      <ul className="record-field--full meal-picker__list" role="listbox" aria-label="Meals">
        {shown.map((m) => (
          <li key={m.id}>
            <button type="button" role="option" aria-selected={chosen === m.id}
              className={`meal-picker__item${chosen === m.id ? ' meal-picker__item--chosen' : ''}`}
              onClick={() => setChosen(m.id)}>
              <span className="meal-picker__title">{m.is_favorite && <Heart size={13} className="meal-picker__fav" />}{m.title}{m.kid_friendly && <Baby size={13} className="meal-picker__kid" />}</span>
              <StarRating value={m.avg_rating} size={12} />
            </button>
          </li>
        ))}
        {shown.length === 0 && (
          <li className="meal-picker__empty">
            {fits.length === 0 ? `No ${SLOT_META[target.slot].label.toLowerCase()} meals yet. Add one first!` : 'No matches.'}
          </li>
        )}
      </ul>
      {target.slot === 'dinner' && (
        <ModalField label="Who's cooking?" full>
          <select value={cook} onChange={(e) => setCook(e.target.value)}>
            <option value="">Not decided</option>
            {family.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </ModalField>
      )}
      {plan.isError && <p className="record-field--full negative">{plan.error.message}</p>}
    </RecordModal>
  )
}
