import { getServerSession } from 'next-auth'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { pool } from '@/lib/db'
import { canEditGifts } from '@/lib/gifts'

const schema = z.object({ recipient_ids: z.array(z.string().uuid()).max(50) })

// PUT /api/christmas/[id]/recipients — { recipient_ids }; replace a transaction's Gift
// For set (parents). Non-empty sets are only allowed on XMAS rows; [] always clears.
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session || !canEditGifts(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const parsed = schema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid recipients' }, { status: 400 })
  const ids = Array.from(new Set(parsed.data.recipient_ids))

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const tx = await client.query<{ category: string | null }>(
      `SELECT category FROM transactions WHERE id = $1 FOR UPDATE`, [params.id])
    if (tx.rowCount === 0) { await client.query('ROLLBACK'); return NextResponse.json({ error: 'Not found' }, { status: 404 }) }
    if (ids.length > 0 && tx.rows[0].category !== 'XMAS') {
      await client.query('ROLLBACK')
      return NextResponse.json({ error: 'Gift For only applies to XMAS transactions' }, { status: 400 })
    }
    await client.query(`DELETE FROM transaction_gift_recipients WHERE transaction_id = $1`, [params.id])
    if (ids.length > 0) {
      await client.query(
        `INSERT INTO transaction_gift_recipients (transaction_id, recipient_id)
         SELECT $1, g.id FROM gift_recipients g WHERE g.id = ANY($2::uuid[])`,
        [params.id, ids])
    }
    await client.query('COMMIT')
  } catch (e) {
    await client.query('ROLLBACK')
    throw e
  } finally {
    client.release()
  }
  return NextResponse.json({ ok: true })
}
