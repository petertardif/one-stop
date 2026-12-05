'use client'

import { RefObject, useEffect, useState } from 'react'
import Link from 'next/link'
import { RecordModal, ModalField } from '@/components/RecordModal'
import {
  COOK_TIMES, COOK_TIME_META, DIFFICULTIES, DIFFICULTY_LABEL, SLOTS, SLOT_META,
  type CookTime, type Difficulty, type Meal, type Slot,
} from '@/lib/meals'
import { useMealMutations } from './useMeals'

const empty = {
  title: '', description: '', difficulty: 'easy' as Difficulty, cook_time: 'average' as CookTime,
  meal_types: ['dinner'] as Slot[], kid_friendly: false, ingredients: '', steps: '',
}
const toLines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean)

/** Add or edit a meal (= its recipe). */
export function MealModal({ dialogRef, meal }: { dialogRef: RefObject<HTMLDialogElement>; meal: Meal | null }) {
  const { save } = useMealMutations()
  const [form, setForm] = useState(empty)
  const [savedId, setSavedId] = useState<string | null>(null)

  useEffect(() => {
    setSavedId(null)
    save.reset()
    setForm(meal ? {
      title: meal.title, description: meal.description ?? '', difficulty: meal.difficulty,
      cook_time: meal.cook_time, meal_types: meal.meal_types, kid_friendly: meal.kid_friendly,
      ingredients: meal.ingredients.join('\n'), steps: meal.steps.join('\n'),
    } : empty)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meal])

  const toggleType = (s: Slot) => setForm((f) => ({
    ...f, meal_types: f.meal_types.includes(s) ? f.meal_types.filter((x) => x !== s) : [...f.meal_types, s],
  }))

  const onSave = () => save.mutate(
    {
      id: meal?.id ?? null,
      input: {
        title: form.title.trim(), description: form.description.trim() || null,
        difficulty: form.difficulty, cook_time: form.cook_time,
        meal_types: SLOTS.filter((s) => form.meal_types.includes(s)), kid_friendly: form.kid_friendly,
        ingredients: toLines(form.ingredients), steps: toLines(form.steps),
      },
    },
    {
      onSuccess: (res) => {
        if (meal) dialogRef.current?.close()
        else { setSavedId(res.id ?? null); setForm(empty) }
      },
    },
  )

  return (
    <RecordModal
      dialogRef={dialogRef}
      title={meal ? `Edit ${meal.title}` : 'Add a meal 🍽️'}
      onSave={onSave}
      saving={save.isPending}
      canSave={form.title.trim() !== '' && form.meal_types.length > 0}
    >
      {savedId && (
        <p className="record-field--full meals-saved">
          Saved! 🎉 <Link href={`/meals/recipes/${savedId}`}>View recipe →</Link> or add another.
        </p>
      )}
      <ModalField label="Title" full>
        <input type="text" value={form.title} placeholder="e.g. Taco Tuesday tacos"
          onChange={(e) => setForm({ ...form, title: e.target.value })} />
      </ModalField>
      <ModalField label="Description" full>
        <textarea rows={2} value={form.description} placeholder="What makes it yummy?"
          onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </ModalField>
      <div className="record-field record-field--full">
        <span>Meal types</span>
        <div className="meal-type-toggles">
          {SLOTS.map((s) => (
            <button key={s} type="button"
              className={`meal-chip meal-chip--${s}${form.meal_types.includes(s) ? ' meal-chip--selected' : ' meal-chip--off'}`}
              aria-pressed={form.meal_types.includes(s)} onClick={() => toggleType(s)}>
              {SLOT_META[s].emoji} {SLOT_META[s].label}
            </button>
          ))}
        </div>
      </div>
      <ModalField label="Difficulty">
        <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as Difficulty })}>
          {DIFFICULTIES.map((d) => <option key={d} value={d}>{DIFFICULTY_LABEL[d]}</option>)}
        </select>
      </ModalField>
      <ModalField label="Time to cook">
        <select value={form.cook_time} onChange={(e) => setForm({ ...form, cook_time: e.target.value as CookTime })}>
          {COOK_TIMES.map((t) => <option key={t} value={t}>{COOK_TIME_META[t].emoji} {COOK_TIME_META[t].label}</option>)}
        </select>
      </ModalField>
      <label className="record-field record-field--full meals-checkbox">
        <input type="checkbox" checked={form.kid_friendly}
          onChange={(e) => setForm({ ...form, kid_friendly: e.target.checked })} />
        🧒 Kid-friendly
      </label>
      <ModalField label="Ingredients (one per line)" full>
        <textarea rows={5} value={form.ingredients} placeholder={'1 lb ground beef\n8 taco shells'}
          onChange={(e) => setForm({ ...form, ingredients: e.target.value })} />
      </ModalField>
      <ModalField label="Steps (one per line)" full>
        <textarea rows={5} value={form.steps} placeholder={'Brown the beef\nWarm the shells'}
          onChange={(e) => setForm({ ...form, steps: e.target.value })} />
      </ModalField>
      {save.isError && <p className="record-field--full negative">{save.error.message}</p>}
    </RecordModal>
  )
}
