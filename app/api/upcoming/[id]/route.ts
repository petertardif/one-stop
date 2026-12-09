import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { upcomingSchema } from '@/lib/upcoming'
import { upcomingSession } from '../_shared'

type Ctx = { params: { id: string } }
const UUID = /^[0-9a-f-]{36}$/i

// PUT /api/upcoming/[id] — edit (parents).
export async function PUT(req: NextRequest, { params }: Ctx) {
  const s = await upcomingSession()
  if (!s?.write) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!UUID.test(params.id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const parsed = upcomingSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid' }, { status: 400 })
  const d = parsed.data
  const res = await query(
    `UPDATE upcoming_transactions
     SET description = $2, category = $3, type = $4, budget_account = $5, expected_date = $6,
         amount = $7, notes = $8, updated_at = NOW()
     WHERE id = $1`,
    [params.id, d.description, d.category, d.type, d.budget_account, d.expected_date, d.amount, d.notes])
  if (!res.rowCount) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true })
}

// DELETE /api/upcoming/[id] — delete one (parents).
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const s = await upcomingSession()
  if (!s?.write) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!UUID.test(params.id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await query(`DELETE FROM upcoming_transactions WHERE id = $1`, [params.id])
  return NextResponse.json({ ok: true })
}
