import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query } from '@/lib/db'
import { DATE_RE, addDays } from '@/lib/meals'
import { mealsSession } from '../../_shared'

const schema = z.object({ week_start: z.string().regex(DATE_RE) })

const shuffle = <T,>(a: T[]): T[] => {
  const out = [...a]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// POST /api/meals/plan/randomize — { week_start (Sunday) }. Fills Mon–Fri dinners with
// random dinner-tagged meals (equal odds, no repeats in the week while meals last),
// replacing every unlocked dinner and clearing its cook. Locked dinners are untouched.
export async function POST(req: NextRequest) {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = schema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid week' }, { status: 400 })
  const ws = parsed.data.week_start
  const workDays = [1, 2, 3, 4, 5].map((i) => addDays(ws, i))

  const meals = (await query(`SELECT id FROM meals WHERE 'dinner' = ANY(meal_types)`)).rows.map((r) => r.id as string)
  if (meals.length === 0) return NextResponse.json({ error: 'No meals are tagged Dinner yet' }, { status: 400 })

  const locked = (await query(
    `SELECT to_char(day, 'YYYY-MM-DD') AS day, meal_id FROM meal_plan
     WHERE slot = 'dinner' AND locked AND day = ANY($1::date[])`, [workDays])).rows as { day: string; meal_id: string }[]
  const lockedDays = new Set(locked.map((l) => l.day))
  const openDays = workDays.filter((d) => !lockedDays.has(d))

  // Prefer meals not already locked this week; refill the pool (allowing repeats) only if it runs dry.
  const lockedMeals = new Set(locked.map((l) => l.meal_id))
  let pool = shuffle(meals.filter((m) => !lockedMeals.has(m)))
  const picks: string[] = []
  for (let i = 0; i < openDays.length; i++) {
    if (pool.length === 0) pool = shuffle(meals)
    picks.push(pool.pop() as string)
  }

  for (let i = 0; i < openDays.length; i++) {
    await query(
      `INSERT INTO meal_plan (day, slot, meal_id, cook_user_id, locked) VALUES ($1, 'dinner', $2, NULL, FALSE)
       ON CONFLICT (day, slot) DO UPDATE
         SET meal_id = EXCLUDED.meal_id, cook_user_id = NULL, updated_at = NOW()
         WHERE meal_plan.locked = FALSE`,
      [openDays[i], picks[i]])
  }
  return NextResponse.json({ filled: openDays.length, locked: lockedDays.size })
}
