import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { wishlistItemSchema } from '@/lib/wishlists'
import { accessFor, badRequest, forbidden, loadListOfItem, notFound, unauthorized, wishlistSession } from '../../_shared'

export async function PUT(req: NextRequest, { params }: { params: { itemId: string } }) {
  const ctx = await wishlistSession()
  if (!ctx) return unauthorized()
  const list = await loadListOfItem(params.itemId)
  if (!list) return notFound()
  if (!accessFor(list, ctx.session, ctx.firstName).canEditItems) return forbidden()
  const parsed = wishlistItemSchema.safeParse(await req.json())
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? 'Invalid item')
  const d = parsed.data
  await query(
    `UPDATE wishlist_items SET description = $2, price = $3, url = $4, updated_at = NOW() WHERE id = $1`,
    [params.itemId, d.description, d.price, d.url])
  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: NextRequest, { params }: { params: { itemId: string } }) {
  const ctx = await wishlistSession()
  if (!ctx) return unauthorized()
  const list = await loadListOfItem(params.itemId)
  if (!list) return notFound()
  if (!accessFor(list, ctx.session, ctx.firstName).canEditItems) return forbidden()
  await query(`DELETE FROM wishlist_items WHERE id = $1`, [params.itemId])
  return NextResponse.json({ ok: true })
}
