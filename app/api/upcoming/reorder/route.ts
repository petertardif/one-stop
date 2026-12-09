import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { idsSchema } from '@/lib/upcoming'
import { upcomingSession } from '../_shared'

// POST /api/upcoming/reorder — { ids } in the new display order (parents).
export async function POST(req: NextRequest) {
  const s = await upcomingSession()
  if (!s?.write) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = idsSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid ids' }, { status: 400 })
  await query(
    `UPDATE upcoming_transactions AS u SET sort_order = v.ord, updated_at = NOW()
     FROM unnest($1::uuid[]) WITH ORDINALITY AS v(id, ord) WHERE u.id = v.id`,
    [parsed.data.ids])
  return NextResponse.json({ ok: true })
}
