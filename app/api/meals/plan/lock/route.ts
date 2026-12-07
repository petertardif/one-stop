import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query } from '@/lib/db'
import { DATE_RE, SLOTS } from '@/lib/meals'
import { mealsSession } from '../../_shared'

const schema = z.object({ day: z.string().regex(DATE_RE), slot: z.enum(SLOTS), value: z.boolean() })

// PUT /api/meals/plan/lock — { day, slot, value }; lock/unlock a planned meal. Anyone.
export async function PUT(req: NextRequest) {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = schema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid lock' }, { status: 400 })
  const { day, slot, value } = parsed.data
  const res = await query(`UPDATE meal_plan SET locked = $3, updated_at = NOW() WHERE day = $1 AND slot = $2`, [day, slot, value])
  if (!res.rowCount) return NextResponse.json({ error: 'Nothing planned there' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
