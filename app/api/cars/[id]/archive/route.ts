import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query } from '@/lib/db'
import { carsSession } from '../../_shared'

// PUT /api/cars/[id]/archive { archived } — mark a car sold (hidden from cards) or bring it back.
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await carsSession()
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = z.object({ archived: z.boolean() }).safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  const result = await query(
    `UPDATE cars SET archived_at = CASE WHEN $3 THEN NOW() ELSE NULL END, updated_at = NOW()
     WHERE id = $1 AND user_id = $2 RETURNING id`,
    [params.id, ctx.ownerId, parsed.data.archived]
  )
  if (result.rowCount === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
