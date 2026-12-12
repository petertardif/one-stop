import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { wishlistSchema } from '@/lib/wishlists'
import { accessFor, badRequest, forbidden, loadList, notFound, unauthorized, wishlistSession } from '../_shared'

// PUT /api/wishlists/[id] — rename / change owner / year (creator, owner, parents).
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await wishlistSession()
  if (!ctx) return unauthorized()
  const list = await loadList(params.id)
  if (!list) return notFound()
  if (!accessFor(list, ctx.session, ctx.firstName).canEditList) return forbidden()
  const parsed = wishlistSchema.safeParse(await req.json())
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? 'Invalid list')
  const d = parsed.data
  await query(
    `UPDATE wishlists SET title = $2, owner_recipient_id = $3, year = $4, updated_at = NOW() WHERE id = $1`,
    [params.id, d.title, d.owner_recipient_id, d.year])
  return NextResponse.json({ ok: true })
}

// DELETE /api/wishlists/[id] — removes the list and its items (creator, owner, parents).
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await wishlistSession()
  if (!ctx) return unauthorized()
  const list = await loadList(params.id)
  if (!list) return notFound()
  if (!accessFor(list, ctx.session, ctx.firstName).canEditList) return forbidden()
  await query(`DELETE FROM wishlists WHERE id = $1`, [params.id])
  return NextResponse.json({ ok: true })
}
