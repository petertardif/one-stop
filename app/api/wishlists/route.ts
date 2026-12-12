import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { resolveTimeZone } from '@/lib/timezone'
import { Wishlist, wishlistSchema } from '@/lib/wishlists'
import { accessFor, badRequest, unauthorized, wishlistSession } from './_shared'

// GET /api/wishlists?year=&tz= — every list for a Christmas year with its items.
// Purchased info is stripped from lists the viewer owns.
export async function GET(req: NextRequest) {
  const ctx = await wishlistSession()
  if (!ctx) return unauthorized()
  const params = new URL(req.url).searchParams
  const yearParam = params.get('year')
  if (yearParam && !/^\d{4}$/.test(yearParam)) return badRequest('Invalid year')
  const tz = resolveTimeZone(params.get('tz'))
  const cur = await query<{ y: number }>(`SELECT EXTRACT(YEAR FROM (now() AT TIME ZONE $1::text))::int AS y`, [tz])
  const currentYear = cur.rows[0].y
  const year = yearParam ? Number(yearParam) : currentYear

  const years = await query<{ y: number }>(
    `SELECT DISTINCT year AS y FROM wishlists UNION SELECT $1::int ORDER BY y DESC`, [currentYear])

  const lists = await query<{
    id: string; title: string; owner_recipient_id: string | null; year: number
    owner_name: string | null; created_by: string | null
  }>(
    `SELECT w.id, w.title, w.owner_recipient_id, w.year, g.name AS owner_name, w.created_by
     FROM wishlists w LEFT JOIN gift_recipients g ON g.id = w.owner_recipient_id
     WHERE w.year = $1`, [year])

  const items = await query<{
    id: string; wishlist_id: string; description: string; price: string | null; url: string | null
    purchased: boolean; purchased_by_name: string | null
  }>(
    `SELECT i.id, i.wishlist_id, i.description, i.price, i.url, i.purchased,
            NULLIF(trim(up.first_name), '') AS purchased_by_name
     FROM wishlist_items i
     JOIN wishlists w ON w.id = i.wishlist_id
     LEFT JOIN user_profiles up ON up.user_id = i.purchased_by
     WHERE w.year = $1
     ORDER BY i.sort_order, i.created_at`, [year])

  const result: Wishlist[] = lists.rows.map((l) => {
    const a = accessFor(l, ctx.session, ctx.firstName)
    return {
      id: l.id, title: l.title, owner_recipient_id: l.owner_recipient_id, year: l.year,
      is_mine: a.isOwner, can_edit_list: a.canEditList, can_edit_items: a.canEditItems,
      items: items.rows.filter((i) => i.wishlist_id === l.id).map((i) => ({
        id: i.id, description: i.description, price: i.price, url: i.url,
        purchased: a.isOwner ? false : i.purchased,
        purchased_by_name: a.isOwner ? null : i.purchased_by_name,
      })),
    }
  })

  return NextResponse.json({ year, current_year: currentYear, years: years.rows.map((r) => r.y), lists: result })
}

// POST /api/wishlists — { title, owner_recipient_id, year }; any signed-in member.
export async function POST(req: NextRequest) {
  const ctx = await wishlistSession()
  if (!ctx) return unauthorized()
  const parsed = wishlistSchema.safeParse(await req.json())
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? 'Invalid list')
  const d = parsed.data
  const r = await query<{ id: string }>(
    `INSERT INTO wishlists (title, owner_recipient_id, year, created_by) VALUES ($1, $2, $3, $4) RETURNING id`,
    [d.title, d.owner_recipient_id, d.year, ctx.session.user.id])
  return NextResponse.json({ id: r.rows[0].id }, { status: 201 })
}
