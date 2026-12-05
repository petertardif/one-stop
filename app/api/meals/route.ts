import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { mealSchema } from '@/lib/meals'
import { MEAL_SELECT, mealsSession } from './_shared'

// GET /api/meals — every meal with ratings/favorites for the viewer. Open to everyone.
export async function GET() {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const res = await query(`${MEAL_SELECT} ORDER BY lower(m.title)`, [session.user.id])
  return NextResponse.json(res.rows)
}

// POST /api/meals — add a meal (anyone in the family).
export async function POST(req: NextRequest) {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = mealSchema.safeParse(await req.json())
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid meal' }, { status: 400 })
  }
  const d = parsed.data
  const res = await query<{ id: string }>(
    `INSERT INTO meals (created_by, title, description, difficulty, cook_time, meal_types, kid_friendly, ingredients, steps)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [session.user.id, d.title, d.description || null, d.difficulty, d.cook_time, d.meal_types,
      d.kid_friendly, d.ingredients, d.steps]
  )
  return NextResponse.json({ id: res.rows[0].id }, { status: 201 })
}
