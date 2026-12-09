import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { idsSchema } from '@/lib/upcoming'
import { upcomingSession } from '../_shared'

// POST /api/upcoming/bulk-duplicate — { ids }; exact copies (same date), appended to the end (parents).
export async function POST(req: NextRequest) {
  const s = await upcomingSession()
  if (!s?.write) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = idsSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid ids' }, { status: 400 })
  await query(
    `INSERT INTO upcoming_transactions
       (description, category, type, budget_account, expected_date, amount, notes, sort_order, created_by)
     SELECT u.description, u.category, u.type, u.budget_account, u.expected_date, u.amount, u.notes,
            (SELECT COALESCE(MAX(sort_order), 0) FROM upcoming_transactions) + ROW_NUMBER() OVER (ORDER BY u.sort_order NULLS LAST, u.expected_date),
            $2
     FROM upcoming_transactions u WHERE u.id = ANY($1::uuid[])`,
    [parsed.data.ids, s.session.user.id])
  return NextResponse.json({ ok: true })
}
