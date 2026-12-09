import { getServerSession } from 'next-auth'
import { NextRequest, NextResponse } from 'next/server'
import { authOptions } from '@/lib/auth'
import { query } from '@/lib/db'
import { resolveTimeZone } from '@/lib/timezone'
import { householdOwnerId } from '@/lib/household'
import { giftBlurredSql, giftForcedSql, giftRecipientIdsSql } from '@/lib/gifts'

// GET /api/christmas?year=YYYY&tz=IANA — one calendar year's XMAS ledger rows against
// that year's Christmas budget. Remaining = budget + SUM(amounts) (debits are negative).
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const params = new URL(req.url).searchParams
  const yearParam = params.get('year')
  if (yearParam && !/^\d{4}$/.test(yearParam)) {
    return NextResponse.json({ error: 'Invalid year' }, { status: 400 })
  }
  const tz = resolveTimeZone(params.get('tz'))
  const uid = await householdOwnerId()
  const viewer = session.user.id

  const cur = await query<{ y: number }>(
    `SELECT EXTRACT(YEAR FROM (now() AT TIME ZONE $1::text))::int AS y`, [tz])
  const currentYear = cur.rows[0].y
  const year = yearParam ? Number(yearParam) : currentYear

  const yearsRes = await query<{ y: number }>(
    `SELECT DISTINCT EXTRACT(YEAR FROM date)::int AS y FROM transactions
     WHERE user_id = $1 AND category = 'XMAS'
     UNION SELECT year FROM christmas_budgets WHERE user_id = $1
     UNION SELECT $2::int`,
    [uid, currentYear])
  const years = yearsRes.rows.map((r) => r.y).sort((a, b) => b - a)

  const tx = await query(
    `SELECT t.id, t.amount, t.description, to_char(t.date, 'YYYY-MM-DD') AS date, t.is_posted,
            t.notes, t.check_number, t.transferred_from_savings,
            ${giftRecipientIdsSql('t')} AS recipient_ids,
            ${giftForcedSql('t', '$3')} AS forced_blur,
            ${giftBlurredSql('t', '$3')} AS my_blur
     FROM transactions t
     WHERE t.user_id = $1 AND t.category = 'XMAS'
       AND t.date >= make_date($2, 1, 1) AND t.date < make_date($2 + 1, 1, 1)
     ORDER BY t.seq DESC NULLS LAST, t.date DESC, t.created_at DESC`,
    [uid, year, viewer])

  const b = await query<{ amount: string }>(
    `SELECT amount FROM christmas_budgets WHERE user_id = $1 AND year = $2`, [uid, year])
  const budget = b.rows[0] ? Number(b.rows[0].amount) : 0
  const net = tx.rows.reduce((s, r) => s + Math.round(Number(r.amount) * 100), 0) / 100

  return NextResponse.json({
    year, current_year: currentYear, years, budget,
    spent: -net, remaining: Math.round((budget + net) * 100) / 100,
    transactions: tx.rows,
  })
}
