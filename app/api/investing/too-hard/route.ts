import { getServerSession } from 'next-auth'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { query } from '@/lib/db'
import { householdOwnerId, isParent } from '@/lib/household'

const addSchema = z.object({
  ticker: z.string().min(1).max(10).transform((v) => v.toUpperCase()),
  company_name: z.string().min(1),
  reason: z.string().nullable().optional(),
})

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const ownerId = await householdOwnerId()

  const result = await query(
    `SELECT id, ticker, company_name, reason, dismissed_at
     FROM too_hard_entries WHERE user_id = $1 AND reanalyzed_at IS NULL ORDER BY dismissed_at DESC`,
    [ownerId]
  )
  return NextResponse.json(result.rows)
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || !isParent(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const ownerId = await householdOwnerId()

  const body = await req.json()
  const parsed = addSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const d = parsed.data

  // Capture saved big5 data from watchlist before deleting
  const savedRes = await query(
    `SELECT we.big5_data, we.growth_rate_used, s.sector
     FROM watchlist_entries we
     JOIN stocks s ON s.id = we.stock_id
     WHERE s.ticker = $1 AND we.user_id = $2`,
    [d.ticker, ownerId]
  )
  const saved = savedRes.rows[0] ?? null

  await query(
    `DELETE FROM watchlist_entries we
     USING stocks s
     WHERE we.stock_id = s.id AND s.ticker = $1 AND we.user_id = $2`,
    [d.ticker, ownerId]
  )

  const result = await query<{ id: string }>(
    `INSERT INTO too_hard_entries (user_id, ticker, company_name, reason, sector, growth_rate_used, big5_data)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [
      ownerId,
      d.ticker,
      d.company_name,
      d.reason ?? null,
      saved?.sector ?? null,
      saved?.growth_rate_used ?? null,
      saved?.big5_data ? JSON.stringify(saved.big5_data) : null,
    ]
  )

  return NextResponse.json({ id: result.rows[0].id }, { status: 201 })
}
