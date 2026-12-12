import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { query } from '@/lib/db'
import { accessFor, badRequest, forbidden, loadList, notFound, unauthorized, wishlistSession } from '../../_shared'

// POST /api/wishlists/[id]/reorder — { ids } in the new priority order.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await wishlistSession()
  if (!ctx) return unauthorized()
  const list = await loadList(params.id)
  if (!list) return notFound()
  if (!accessFor(list, ctx.session, ctx.firstName).canEditItems) return forbidden()
  const parsed = z.object({ ids: z.array(z.string().uuid()).max(50) }).safeParse(await req.json())
  if (!parsed.success) return badRequest('Invalid order')
  await query(
    `UPDATE wishlist_items i SET sort_order = o.ord
     FROM unnest($2::uuid[]) WITH ORDINALITY AS o(id, ord)
     WHERE i.id = o.id AND i.wishlist_id = $1`,
    [params.id, parsed.data.ids])
  return NextResponse.json({ ok: true })
}
