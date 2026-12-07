'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Baby, ChefHat, Heart, Pencil, ShoppingCart } from 'lucide-react'
import { Spinner } from '@/components/Spinner'
import { useMeal, useMealMutations } from '../../useMeals'
import { StarRating } from '../../StarRating'
import { CookTimeTag, DifficultyPill, SlotChip } from '../../MealChips'
import { MealModal } from '../../MealModal'

/** A meal's recipe: ingredients (tick off while cooking — local only) and numbered steps. */
export function RecipeView({ id }: { id: string }) {
  const { data: meal, isLoading, isError } = useMeal(id)
  const { rate, favorite } = useMealMutations()
  const editDialog = useRef<HTMLDialogElement>(null)
  const [got, setGot] = useState<Set<number>>(new Set())

  if (isLoading) return <Spinner />
  if (isError || !meal) {
    return <div className="recipe"><Link href="/meals" className="btn-secondary btn-sm recipe__back"><ArrowLeft size={14} /> Back to Meals</Link><p>Recipe not found.</p></div>
  }

  const toggle = (i: number) => setGot((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n })

  return (
    <div className="recipe">
      <Link href="/meals" className="btn-secondary btn-sm recipe__back"><ArrowLeft size={14} /> Back to Meals</Link>

      <header className="recipe__header">
        <div>
          <h1>{meal.title}{meal.kid_friendly && <Baby size={20} className="recipe__kid" aria-label="Kid-friendly" />}</h1>
          {meal.description && <p className="recipe__desc">{meal.description}</p>}
          <div className="meals-chips">
            {meal.meal_types.map((t) => <SlotChip key={t} slot={t} />)}
            <DifficultyPill d={meal.difficulty} />
            <CookTimeTag t={meal.cook_time} />
          </div>
        </div>
        <div className="ledger-actions">
          <button onClick={() => favorite.mutate({ id: meal.id, value: !meal.is_favorite })}>
            <Heart size={14} className={meal.is_favorite ? 'recipe__fav--on' : undefined} /> Favorite
          </button>
          <button onClick={() => editDialog.current?.showModal()}><Pencil size={14} /> Edit</button>
        </div>
      </header>

      <div className="recipe__ratings">
        <span><StarRating value={meal.avg_rating} /> {meal.avg_rating ? `${meal.avg_rating.toFixed(1)} from ${meal.rating_count} rating${meal.rating_count === 1 ? '' : 's'}` : 'No ratings yet'}</span>
        <span>Your rating: <StarRating value={meal.my_rating} label="Your rating" onChange={(stars) => rate.mutate({ id: meal.id, stars })} /></span>
        {meal.created_by_name && <span className="recipe__by">Added by {meal.created_by_name}</span>}
      </div>

      <div className="recipe__body">
        <section className="recipe__card">
          <h2><ShoppingCart size={16} /> Ingredients</h2>
          {meal.ingredients.length === 0 ? <p className="empty-state__text">No ingredients listed yet.</p> : (
            <ul className="recipe__ingredients">
              {meal.ingredients.map((ing, i) => (
                <li key={i} className={got.has(i) ? 'grocery__item--checked' : undefined}>
                  <label><input type="checkbox" checked={got.has(i)} onChange={() => toggle(i)} /> {ing}</label>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="recipe__card">
          <h2><ChefHat size={16} /> Steps</h2>
          {meal.steps.length === 0 ? <p className="empty-state__text">No steps written yet.</p> : (
            <ol className="recipe__steps">{meal.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          )}
        </section>
      </div>

      <MealModal dialogRef={editDialog} meal={meal} />
    </div>
  )
}
