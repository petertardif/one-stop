import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query } from '@/lib/db'
import { MAX_PHOTO_BYTES } from '@/lib/cars'
import { carsSession } from '../../_shared'

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await carsSession()
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const result = await query<{ photo: Buffer | null; photo_mime: string | null }>(
    `SELECT photo, photo_mime FROM cars WHERE id = $1 AND user_id = $2`, [params.id, ctx.ownerId]
  )
  const row = result.rows[0]
  if (!row?.photo) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return new NextResponse(new Uint8Array(row.photo), {
    headers: {
      'Content-Type': row.photo_mime ?? 'image/jpeg',
      // URLs carry ?v=<photo_updated_at>, so a cached copy is never stale.
      'Cache-Control': 'private, max-age=31536000, immutable',
    },
  })
}

const uploadSchema = z.object({
  mime: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  data: z.string().min(1), // base64, no data: prefix
})

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await carsSession()
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = uploadSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  const bytes = Buffer.from(parsed.data.data, 'base64')
  if (bytes.length === 0 || bytes.length > MAX_PHOTO_BYTES) {
    return NextResponse.json({ error: 'Photo is too large' }, { status: 413 })
  }
  const result = await query(
    `UPDATE cars SET photo = $3, photo_mime = $4, photo_updated_at = NOW(), updated_at = NOW()
     WHERE id = $1 AND user_id = $2 RETURNING id`,
    [params.id, ctx.ownerId, bytes, parsed.data.mime]
  )
  if (result.rowCount === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await carsSession()
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const result = await query(
    `UPDATE cars SET photo = NULL, photo_mime = NULL, photo_updated_at = NOW(), updated_at = NOW()
     WHERE id = $1 AND user_id = $2 RETURNING id`,
    [params.id, ctx.ownerId]
  )
  if (result.rowCount === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
