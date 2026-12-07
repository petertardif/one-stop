'use client'

import { useState } from 'react'
import Link from 'next/link'
import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, Lock, LockOpen, Plus, X } from 'lucide-react'
import { SlotIcon, SlotLabel } from './MealChips'
import { Tooltip } from '@/components/Tooltip'
import { SLOTS, SLOT_META, addDays, parseISODate, toISODate, type Meal, type PlanEntry, type Slot } from '@/lib/meals'
import { useMealMutations } from './useMeals'
import type { PickTarget } from './MealPicker'

export const MEAL_DRAG_TYPE = 'application/x-meal-id'

export function WeekNav({ weekStart, onChange }: { weekStart: string; onChange: (ws: string) => void }) {
  const fmt = (iso: string) => parseISODate(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const thisWeek = (() => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return toISODate(d) })()
  return (
    <div className="ledger-actions meals-weeknav">
      <button onClick={() => onChange(addDays(weekStart, -7))}><ChevronLeft size={14} /> Previous</button>
      <span className="meals-weeknav__range">{fmt(weekStart)} – {fmt(addDays(weekStart, 6))}</span>
      <button onClick={() => onChange(addDays(weekStart, 7))}>Next <ChevronRight size={14} /></button>
      <button onClick={() => onChange(thisWeek)} disabled={weekStart === thisWeek}><CalendarDays size={14} /> This week</button>
    </div>
  )
}

/** Sun–Sat cards; each filled slot is a colored chip, empty slots show only on hover. */
export function WeekCalendar({
  weekStart, plan, meals, onPick,
}: { weekStart: string; plan: PlanEntry[]; meals: Meal[]; onPick: (t: PickTarget) => void }) {
  const { plan: setSlot, unplan, lock } = useMealMutations()
  const [dropOver, setDropOver] = useState<string | null>(null)
  const [choice, setChoice] = useState<{ day: string; mealId: string; slots: Slot[] } | null>(null)
  const today = toISODate(new Date())
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const at = (day: string, slot: Slot) => plan.find((p) => p.day === day && p.slot === slot)

  const onDrop = (day: string, mealId: string) => {
    const meal = meals.find((m) => m.id === mealId)
    if (!meal) return
    const open = meal.meal_types.filter((s) => !at(day, s))
    const options = open.length > 0 ? open : meal.meal_types
    if (options.length === 1) setSlot.mutate({ day, slot: options[0], meal_id: mealId })
    else setChoice({ day, mealId, slots: options })
  }

  return (
    <div className="meals-week">
      {days.map((day) => {
        const d = parseISODate(day)
        return (
          <div
            key={day}
            className={`meals-day${day === today ? ' meals-day--today' : ''}${dropOver === day ? ' meals-day--drop' : ''}`}
            onDragOver={(e) => { if (e.dataTransfer.types.includes(MEAL_DRAG_TYPE)) { e.preventDefault(); setDropOver(day) } }}
            onDragLeave={() => setDropOver((v) => (v === day ? null : v))}
            onDrop={(e) => {
              e.preventDefault(); setDropOver(null)
              const id = e.dataTransfer.getData(MEAL_DRAG_TYPE)
              if (id) onDrop(day, id)
            }}
          >
            <div className="meals-day__head">
              <span className="meals-day__dow">{d.toLocaleDateString('en-US', { weekday: 'short' })}</span>
              <span className="meals-day__date">{d.getDate()}</span>
              {day === today && <span className="meals-day__today">Today</span>}
            </div>

            {choice?.day === day ? (
              <div className="meals-day__choice">
                <span>Which meal?</span>
                {choice.slots.map((s) => (
                  <button key={s} className={`meal-chip meal-chip--${s}`}
                    onClick={() => { setSlot.mutate({ day, slot: s, meal_id: choice.mealId }); setChoice(null) }}>
                    <SlotLabel slot={s} />
                  </button>
                ))}
                <button className="meals-day__cancel" onClick={() => setChoice(null)}>Cancel</button>
              </div>
            ) : SLOTS.map((slot) => {
              const entry = at(day, slot)
              if (!entry) {
                return (
                  <button key={slot} className="meals-slot-add"
                    onClick={() => onPick({ day, slot })}>
                    <Plus size={12} /> {SLOT_META[slot].label}
                  </button>
                )
              }
              return (
                <div key={slot} className={`meals-slot meal-chip--${slot}`}>
                  <span className="meals-slot__emoji" aria-hidden><SlotIcon slot={slot} /></span>
                  <button className="meals-slot__title" onClick={() => onPick({ day, slot, mealId: entry.meal_id, cookId: entry.cook_user_id })}>
                    {entry.title}
                  </button>
                  {slot === 'dinner' && (
                    <Tooltip text={entry.locked ? 'Locked: Randomize won’t change this dinner' : 'Lock so Randomize won’t change this dinner'}>
                      <button className={`meals-slot__lock${entry.locked ? ' meals-slot__lock--on' : ''}`}
                        aria-pressed={entry.locked} aria-label={entry.locked ? 'Unlock dinner' : 'Lock dinner'}
                        onClick={() => lock.mutate({ day, slot, value: !entry.locked })}>
                        {entry.locked ? <Lock size={12} /> : <LockOpen size={12} />}
                      </button>
                    </Tooltip>
                  )}
                  {entry.cook_name && (
                    <Tooltip text={`${entry.cook_name} is cooking`}>
                      <span className="meals-slot__cook">{entry.cook_name.charAt(0).toUpperCase()}</span>
                    </Tooltip>
                  )}
                  <Tooltip text="View recipe">
                    <Link className="meals-slot__link" href={`/meals/recipes/${entry.meal_id}`} aria-label="View recipe"><BookOpen size={14} /></Link>
                  </Tooltip>
                  <Tooltip text="Remove from this day">
                    <button className="meals-slot__remove" onClick={() => unplan.mutate({ day, slot })} aria-label="Remove">
                      <X size={12} />
                    </button>
                  </Tooltip>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
