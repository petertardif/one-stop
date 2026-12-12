import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query } from '@/lib/db'
import { accessFor, badRequest, forbidden, loadListOfItem, notFound, unauthorized, wishlistSession } from '../../../_shared'

// PUT /api/wishlists/items/[itemId]/purchased — { value }. Anyone except the list's
// owner (who never sees purchased status) may tick it; records who bought it.
export async function PUT(req: NextRequest, { params }: { params: { itemId: string } }) {
  const ctx = await wishlistSession()
  if (!ctx) return unauthorized()
  const list = await loadListOfItem(params.itemId)
  if (!list) return notFound()
  if (accessFor(list, ctx.session, ctx.firstName).isOwner) return forbidden()
  const parsed = z.object({ value: z.boolean() }).safeParse(await req.json())
  if (!parsed.success) return badRequest('Invalid value')
  await query(
    `UPDATE wishlist_items
     SET purchased = $2,
         purchased_by = CASE WHEN $2 THEN $3::uuid ELSE NULL END,
         purchased_at = CASE WHEN $2 THEN NOW() ELSE NULL END,
         updated_at = NOW()
     WHERE id = $1`,
    [params.itemId, parsed.data.value, ctx.session.user.id])
  return NextResponse.json({ ok: true })
}
