'use client'

import { useRef, useState } from 'react'
import { BookOpen, CalendarDays, Plus, ShoppingCart } from 'lucide-react'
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
  const { remove } = useMealMutations()

  const mealDialog = useRef<HTMLDialogElement>(null)
  const pickDialog = useRef<HTMLDialogElement>(null)
  const deleteDialog = useRef<HTMLDialogElement>(null)
  const [editing, setEditing] = useState<Meal | null>(null)
  const [pick, setPick] = useState<PickTarget | null>(null)
  const [deleting, setDeleting] = useState<Meal | null>(null)

  const openAdd = () => { setEditing(null); mealDialog.current?.showModal() }
  const openEdit = (m: Meal) => { setEditing(m); mealDialog.current?.showModal() }
  const openPick = (t: PickTarget) => { setPick(t); pickDialog.current?.showModal() }
  const openDelete = (m: Meal) => { setDeleting(m); deleteDialog.current?.showModal() }

  const table = (
    <MealsTable meals={meals} draggable={tab === 'menu'} recipeView={tab === 'recipes'}
      canDelete={canDelete} onEdit={openEdit} onDelete={openDelete} />
  )

  return (
    <div className="meals-page">
      <div className="ledger-header meals-header">
        <div>
          <h1>Meals</h1>
          <p className="meals-tagline">What&apos;s cooking this week? 🍽️</p>
        </div>
        <div className="ledger-actions">
          <button className="primary" onClick={openAdd}><Plus size={14} /> Add meal</button>
        </div>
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
          <h2 className="meals-section-title">All meals</h2>
          {table}
        </>
      )}
      {tab === 'recipes' && table}
      {tab === 'groceries' && <GroceryList weekStart={weekStart} onWeekChange={setWeekStart} />}

      <MealModal dialogRef={mealDialog} meal={editing} />
      <MealPicker dialogRef={pickDialog} target={pick} meals={meals} />

      <dialog ref={deleteDialog} className="confirm-dialog">
        <p>
          Delete <strong>{deleting?.title}</strong>? It will also come off any days it&apos;s planned for
          and out of grocery lists. This can&apos;t be undone.
        </p>
        <div className="dialog-actions">
          <button onClick={() => deleteDialog.current?.close()}>Cancel</button>
          <button className="danger" onClick={() => {
            if (deleting) remove.mutate(deleting.id)
            deleteDialog.current?.close()
          }}>
            Delete
          </button>
        </div>
      </dialog>
    </div>
  )
}
