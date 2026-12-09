import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { idsSchema } from '@/lib/upcoming'
import { upcomingSession } from '../_shared'

// POST /api/upcoming/bulk-delete — { ids } (parents).
export async function POST(req: NextRequest) {
  const s = await upcomingSession()
  if (!s?.write) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = idsSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid ids' }, { status: 400 })
  await query(`DELETE FROM upcoming_transactions WHERE id = ANY($1::uuid[])`, [parsed.data.ids])
  return NextResponse.json({ ok: true })
}
