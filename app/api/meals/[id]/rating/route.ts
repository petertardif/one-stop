import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query } from '@/lib/db'
import { UUID_RE } from '@/lib/meals'
import { mealsSession } from '../../_shared'

const schema = z.object({ stars: z.number().int().min(1).max(5) })

// PUT /api/meals/[id]/rating — { stars }; the viewer's own rating (upsert).
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const parsed = schema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Rating must be 1–5 stars' }, { status: 400 })
  await query(
    `INSERT INTO meal_ratings (meal_id, user_id, stars) VALUES ($1, $2, $3)
     ON CONFLICT (meal_id, user_id) DO UPDATE SET stars = EXCLUDED.stars, updated_at = NOW()`,
    [params.id, session.user.id, parsed.data.stars]
  )
  return NextResponse.json({ ok: true })
}
