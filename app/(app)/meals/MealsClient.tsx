'use client'

import { useRef, useState } from 'react'
import { BookOpen, CalendarDays, ShoppingCart } from 'lucide-react'
import { Spinner } from '@/components/Spinner'
import { weekStartSunday, type Meal } from '@/lib/meals'
import { useMealMutations, useMealsList, usePlan } from './useMeals'
import { WeekCalendar, WeekNav } from './WeekCalendar'
import { MealsTable } from './MealsTable'
import { MealModal } from './MealModal'
import { MealPicker, type PickTarget } from './MealPicker'
import { GroceryList } from './GroceryList'

type Tab = 'menu' | 'recipes' | 'groceries'

export function MealsClient({ canDelete }: { canDelete: boolean }) {
  const [tab, setTab] = useState<Tab>('menu')
  const [weekStart, setWeekStart] = useState(() => weekStartSunday(new Date()))
  const { data: meals = [], isLoading } = useMealsList()
  const { data: plan = [] } = usePlan(weekStart)
  const { remove, randomize } = useMealMutations()

  const mealDialog = useRef<HTMLDialogElement>(null)
  const pickDialog = useRef<HTMLDialogElement>(null)
  const deleteDialog = useRef<HTMLDialogElement>(null)
  const [editing, setEditing] = useState<Meal | null>(null)
  const [pick, setPick] = useState<PickTarget | null>(null)
  const [deleting, setDeleting] = useState<{ meals: Meal[]; done: () => void } | null>(null)

  const openAdd = () => { setEditing(null); mealDialog.current?.showModal() }
  const openEdit = (m: Meal) => { setEditing(m); mealDialog.current?.showModal() }
  const openPick = (t: PickTarget) => { setPick(t); pickDialog.current?.showModal() }
  const openDelete = (ms: Meal[], done: () => void) => {
    if (ms.length === 0) return
    setDeleting({ meals: ms, done }); deleteDialog.current?.showModal()
  }

  const table = (
    <MealsTable meals={meals} draggable={tab === 'menu'} recipeView={tab === 'recipes'}
      canDelete={canDelete} onAdd={openAdd}
      onRandomize={tab === 'menu' ? () => randomize.mutate(weekStart) : undefined} randomizing={randomize.isPending} onEdit={openEdit} onDelete={openDelete} />
  )

  return (
    <div className="meals-page">
      <div className="ledger-header">
        <h1>Meals</h1>
      </div>

      <div className="account-tabs debts-tabs">
        <button className={tab === 'menu' ? 'active' : ''} onClick={() => setTab('menu')}><CalendarDays size={14} /> Weekly Menu</button>
        <button className={tab === 'recipes' ? 'active' : ''} onClick={() => setTab('recipes')}><BookOpen size={14} /> Recipes</button>
        <button className={tab === 'groceries' ? 'active' : ''} onClick={() => setTab('groceries')}><ShoppingCart size={14} /> Grocery List</button>
      </div>

      {isLoading && <Spinner />}

      {tab === 'menu' && (
        <>
          <WeekNav weekStart={weekStart} onChange={setWeekStart} />
          <WeekCalendar weekStart={weekStart} plan={plan} meals={meals} onPick={openPick} />
          {randomize.isError && <p className="negative">{randomize.error.message}</p>}
          {table}
        </>
      )}
      {tab === 'recipes' && table}
      {tab === 'groceries' && <GroceryList weekStart={weekStart} onWeekChange={setWeekStart} />}

      <MealModal dialogRef={mealDialog} meal={editing} />
      <MealPicker dialogRef={pickDialog} target={pick} meals={meals} />

      <dialog ref={deleteDialog} className="confirm-dialog">
        <p>
          Delete {deleting?.meals.length === 1 ? <strong>{deleting.meals[0].title}</strong> : <strong>{deleting?.meals.length} meals</strong>}? They&apos;ll also come off any days they&apos;re planned for
          and out of grocery lists. This can&apos;t be undone.
        </p>
        <div className="dialog-actions">
          <button onClick={() => deleteDialog.current?.close()}>Cancel</button>
          <button className="danger" onClick={() => {
            if (deleting) {
              deleting.meals.forEach((m) => remove.mutate(m.id))
              deleting.done()
            }
            deleteDialog.current?.close()
          }}>
            Delete
          </button>
        </div>
      </dialog>
    </div>
  )
}
