import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { UUID_RE, isParent, mealSchema } from '@/lib/meals'
import { MEAL_SELECT, mealsSession } from '../_shared'

type Ctx = { params: { id: string } }

// GET /api/meals/[id] — one meal/recipe.
export async function GET(_req: NextRequest, { params }: Ctx) {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const res = await query(`${MEAL_SELECT} WHERE m.id = $2`, [session.user.id, params.id])
  if (res.rowCount === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(res.rows[0])
}

// PUT /api/meals/[id] — edit (anyone).
export async function PUT(req: NextRequest, { params }: Ctx) {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const parsed = mealSchema.safeParse(await req.json())
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid meal' }, { status: 400 })
  }
  const d = parsed.data
  const res = await query(
    `UPDATE meals SET title = $2, description = $3, difficulty = $4, cook_time = $5, meal_types = $6,
       kid_friendly = $7, ingredients = $8, steps = $9, updated_at = NOW()
     WHERE id = $1`,
    [params.id, d.title, d.description || null, d.difficulty, d.cook_time, d.meal_types,
      d.kid_friendly, d.ingredients, d.steps]
  )
  if (res.rowCount === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true })
}

// DELETE /api/meals/[id] — parents only; cascades off the calendar and grocery list.
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const session = await mealsSession()
  if (!session || !isParent(session.user.role)) {
    return NextResponse.json({ error: 'Only a parent can delete meals' }, { status: 403 })
  }
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const res = await query(`DELETE FROM meals WHERE id = $1`, [params.id])
  if (res.rowCount === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
