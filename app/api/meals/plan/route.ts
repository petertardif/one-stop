import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query } from '@/lib/db'
import { DATE_RE, SLOTS } from '@/lib/meals'
import { USER_NAME_SQL, mealsSession } from '../_shared'

// GET /api/meals/plan?week_start=YYYY-MM-DD — the 7 days from that Sunday.
export async function GET(req: NextRequest) {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const ws = new URL(req.url).searchParams.get('week_start') ?? ''
  if (!DATE_RE.test(ws)) return NextResponse.json({ error: 'Invalid week_start' }, { status: 400 })
  const res = await query(
    `SELECT to_char(p.day, 'YYYY-MM-DD') AS day, p.slot, p.meal_id, m.title, p.cook_user_id, p.locked,
            CASE WHEN cu.id IS NULL THEN NULL ELSE ${USER_NAME_SQL('cu', 'cp')} END AS cook_name
     FROM meal_plan p
     JOIN meals m ON m.id = p.meal_id
     LEFT JOIN users cu ON cu.id = p.cook_user_id
     LEFT JOIN user_profiles cp ON cp.user_id = cu.id
     WHERE p.day >= $1::date AND p.day < $1::date + 7`,
    [ws]
  )
  return NextResponse.json(res.rows)
}

const putSchema = z.object({
  day: z.string().regex(DATE_RE),
  slot: z.enum(SLOTS),
  meal_id: z.string().uuid(),
  cook_user_id: z.string().uuid().nullable().optional(),
})

// PUT /api/meals/plan — fill (or replace) one day's slot. Anyone.
export async function PUT(req: NextRequest) {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = putSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid plan entry' }, { status: 400 })
  const d = parsed.data
  await query(
    `INSERT INTO meal_plan (day, slot, meal_id, cook_user_id) VALUES ($1, $2, $3, $4)
     ON CONFLICT (day, slot) DO UPDATE
       SET meal_id = EXCLUDED.meal_id, cook_user_id = EXCLUDED.cook_user_id, updated_at = NOW()`,
    [d.day, d.slot, d.meal_id, d.slot === 'dinner' ? d.cook_user_id ?? null : null]
  )
  return NextResponse.json({ ok: true })
}

const delSchema = z.object({ day: z.string().regex(DATE_RE), slot: z.enum(SLOTS) })

// DELETE /api/meals/plan — clear one slot. Anyone.
export async function DELETE(req: NextRequest) {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = delSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid slot' }, { status: 400 })
  await query(`DELETE FROM meal_plan WHERE day = $1 AND slot = $2`, [parsed.data.day, parsed.data.slot])
  return NextResponse.json({ ok: true })
}
