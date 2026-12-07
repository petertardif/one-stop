import { getServerSession } from 'next-auth'
import { NextRequest, NextResponse } from 'next/server'
import { authOptions } from '@/lib/auth'
import { query } from '@/lib/db'
import { canEditGifts, recipientSchema } from '@/lib/gifts'

// GET /api/christmas/recipients — every Gift For name with its pill color.
export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const res = await query(`SELECT id, name, color FROM gift_recipients ORDER BY sort_order, lower(name)`)
  return NextResponse.json(res.rows)
}

// POST /api/christmas/recipients — { name, color }; add a name (parents).
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || !canEditGifts(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const parsed = recipientSchema.safeParse(await req.json())
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid name' }, { status: 400 })
  }
  const { name, color } = parsed.data
  const existing = await query(`SELECT 1 FROM gift_recipients WHERE lower(name) = lower($1)`, [name])
  if (existing.rowCount) {
    return NextResponse.json({ error: `"${name}" is already on the list` }, { status: 409 })
  }
  const res = await query(
    `INSERT INTO gift_recipients (name, color, sort_order)
     VALUES ($1, $2, COALESCE((SELECT MAX(sort_order) FROM gift_recipients), 0) + 1)
     RETURNING id, name, color`,
    [name, color])
  return NextResponse.json(res.rows[0], { status: 201 })
}
