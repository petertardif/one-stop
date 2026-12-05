import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query } from '@/lib/db'
import { UUID_RE } from '@/lib/meals'
import { mealsSession } from '../../_shared'

const schema = z.object({ value: z.boolean() })

// PUT /api/meals/[id]/favorite — { value }; the viewer's own heart.
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const parsed = schema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid value' }, { status: 400 })
  if (parsed.data.value) {
    await query(`INSERT INTO meal_favorites (meal_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [params.id, session.user.id])
  } else {
    await query(`DELETE FROM meal_favorites WHERE meal_id = $1 AND user_id = $2`, [params.id, session.user.id])
  }
  return NextResponse.json({ ok: true })
}
