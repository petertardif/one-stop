import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { upcomingSchema } from '@/lib/upcoming'
import { UPCOMING_SELECT, upcomingSession } from './_shared'

// GET /api/upcoming — the shared Upcoming list (anyone signed in), drag order then date.
export async function GET() {
  const s = await upcomingSession()
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const res = await query(`${UPCOMING_SELECT} ORDER BY sort_order NULLS LAST, expected_date, created_at`)
  return NextResponse.json(res.rows)
}

// POST /api/upcoming — add an item (parents).
export async function POST(req: NextRequest) {
  const s = await upcomingSession()
  if (!s?.write) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = upcomingSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid' }, { status: 400 })
  const d = parsed.data
  const res = await query<{ id: string }>(
    `INSERT INTO upcoming_transactions
       (description, category, type, budget_account, expected_date, amount, notes, sort_order, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7,
       (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM upcoming_transactions), $8)
     RETURNING id`,
    [d.description, d.category, d.type, d.budget_account, d.expected_date, d.amount, d.notes, s.session.user.id])
  return NextResponse.json({ id: res.rows[0].id }, { status: 201 })
}
