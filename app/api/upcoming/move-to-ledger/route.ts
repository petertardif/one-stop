import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { pool } from '@/lib/db'
import { resolveTimeZone } from '@/lib/timezone'
import { householdOwnerId } from '@/lib/household'
import { upcomingSession } from '../_shared'

const schema = z.object({ ids: z.array(z.string().uuid()).min(1), tz: z.string().optional() })

// POST /api/upcoming/move-to-ledger — { ids, tz } (parents). Each item becomes an
// unposted transaction dated today in the ADMIN's ledger (whoever clicks), appended
// to the checkbook (next seq, running balance), then is removed from Upcoming.
export async function POST(req: NextRequest) {
  const s = await upcomingSession()
  if (!s?.write) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = schema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid ids' }, { status: 400 })
  const tz = resolveTimeZone(parsed.data.tz)

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const adminId = await householdOwnerId()

    const items = await client.query<{
      id: string; description: string; category: string; type: string
      budget_account: string | null; amount: string; notes: string | null
    }>(
      `SELECT id, description, category, type, budget_account, amount, notes
       FROM upcoming_transactions WHERE id = ANY($1::uuid[])
       ORDER BY sort_order NULLS LAST, expected_date, created_at
       FOR UPDATE`, [parsed.data.ids])

    // Lock the admin's latest row so concurrent appends can't share a seq.
    const latest = await client.query<{ seq: string | null; balance: string | null }>(
      `SELECT seq, balance FROM transactions WHERE user_id = $1
       ORDER BY seq DESC NULLS LAST, created_at DESC LIMIT 1 FOR UPDATE`, [adminId])
    let seq = latest.rows[0]?.seq != null ? Number(latest.rows[0].seq) : 0
    let balance = latest.rows[0]?.balance != null ? Number(latest.rows[0].balance) : 0

    for (const it of items.rows) {
      seq += 1
      balance = Math.round((balance + Number(it.amount)) * 100) / 100
      await client.query(
        `INSERT INTO transactions
           (user_id, account_id, is_manual, seq, amount, type, category, description,
            check_number, date, is_posted, budget_flagged, budget_account, balance, notes)
         VALUES ($1, NULL, true, $2, $3, $4, $5, $6, NULL,
                 (now() AT TIME ZONE $7::text)::date, false, $8, $9, $10, $11)`,
        [adminId, seq, it.amount, it.type, it.category, it.description, tz,
         it.budget_account !== null, it.budget_account, balance, it.notes])
    }
    await client.query(`DELETE FROM upcoming_transactions WHERE id = ANY($1::uuid[])`, [items.rows.map((r) => r.id)])
    await client.query('COMMIT')
    return NextResponse.json({ moved: items.rowCount })
  } catch (e) {
    await client.query('ROLLBACK')
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Move failed' }, { status: 500 })
  } finally {
    client.release()
  }
}
