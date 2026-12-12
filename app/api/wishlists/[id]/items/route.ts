import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { MAX_WISHLIST_ITEMS, wishlistItemSchema } from '@/lib/wishlists'
import { accessFor, badRequest, forbidden, loadList, notFound, unauthorized, wishlistSession } from '../../_shared'

// POST /api/wishlists/[id]/items — { description, price, url }; capped at 20 per list.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await wishlistSession()
  if (!ctx) return unauthorized()
  const list = await loadList(params.id)
  if (!list) return notFound()
  if (!accessFor(list, ctx.session, ctx.firstName).canEditItems) return forbidden()
  const parsed = wishlistItemSchema.safeParse(await req.json())
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? 'Invalid item')
  const d = parsed.data

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // Lock the list row so two concurrent adds can't both slip past the cap.
    await client.query(`SELECT id FROM wishlists WHERE id = $1 FOR UPDATE`, [params.id])
    const count = await client.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM wishlist_items WHERE wishlist_id = $1`, [params.id])
    if (count.rows[0].n >= MAX_WISHLIST_ITEMS) {
      await client.query('ROLLBACK')
      return badRequest(`Lists are limited to ${MAX_WISHLIST_ITEMS} items`)
    }
    const r = await client.query<{ id: string }>(
      `INSERT INTO wishlist_items (wishlist_id, description, price, url, sort_order, created_by)
       VALUES ($1, $2, $3, $4,
               (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM wishlist_items WHERE wishlist_id = $1), $5)
       RETURNING id`,
      [params.id, d.description, d.price, d.url, ctx.session.user.id])
    await client.query('COMMIT')
    return NextResponse.json({ id: r.rows[0].id }, { status: 201 })
  } catch (e) {
    await client.query('ROLLBACK')
    throw e
  } finally {
    client.release()
  }
}
