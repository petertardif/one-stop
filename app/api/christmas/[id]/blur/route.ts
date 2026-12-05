import { getServerSession } from 'next-auth'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { query } from '@/lib/db'
import { giftForcedSql } from '@/lib/gifts'

const schema = z.object({ value: z.boolean() })

// PUT /api/christmas/[id]/blur — { value }; the viewer's own eye toggle. Refused when
// the row is a gift for the viewer (it stays blurred for them permanently).
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const parsed = schema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid value' }, { status: 400 })

  const forced = await query<{ forced: boolean }>(
    `SELECT ${giftForcedSql('t', '$2')} AS forced FROM transactions t WHERE t.id = $1`,
    [params.id, session.user.id])
  if (forced.rowCount === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (forced.rows[0].forced) {
    return NextResponse.json({ error: 'This gift is for you, so it stays hidden' }, { status: 403 })
  }

  if (parsed.data.value) {
    await query(`INSERT INTO transaction_blurs (transaction_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [params.id, session.user.id])
  } else {
    await query(`DELETE FROM transaction_blurs WHERE transaction_id = $1 AND user_id = $2`, [params.id, session.user.id])
  }
  return NextResponse.json({ ok: true })
}
