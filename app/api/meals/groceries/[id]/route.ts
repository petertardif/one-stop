import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query } from '@/lib/db'
import { UUID_RE } from '@/lib/meals'
import { mealsSession } from '../../_shared'

const schema = z.object({ checked: z.boolean() })

// PUT /api/meals/groceries/[id] — { checked }.
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const parsed = schema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid value' }, { status: 400 })
  await query(`UPDATE grocery_items SET checked = $2 WHERE id = $1`, [params.id, parsed.data.checked])
  return NextResponse.json({ ok: true })
}

// DELETE /api/meals/groceries/[id] — remove an item.
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await query(`DELETE FROM grocery_items WHERE id = $1`, [params.id])
  return NextResponse.json({ ok: true })
}
