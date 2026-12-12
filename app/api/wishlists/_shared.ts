import { getServerSession, Session } from 'next-auth'
import { NextResponse } from 'next/server'
import { authOptions } from '@/lib/auth'
import { query } from '@/lib/db'
import { isParent } from '@/lib/roles'

export async function wishlistSession() {
  const session = await getServerSession(authOptions)
  if (!session) return null
  const p = await query<{ first_name: string | null }>(
    'SELECT first_name FROM user_profiles WHERE user_id = $1', [session.user.id])
  return { session, firstName: p.rows[0]?.first_name?.trim().toLowerCase() ?? '' }
}

export interface ListAccess {
  isOwner: boolean
  canEditList: boolean
  canEditItems: boolean
}

/**
 * Permissions for one list. Owner = viewer whose first name matches the owner's Gift
 * For name. List edits: creator, owner, parents. Items: owner + parents (or the creator
 * when the list has no owner).
 */
export function accessFor(
  row: { owner_name: string | null; created_by: string | null },
  session: Session, firstName: string,
): ListAccess {
  const parent = isParent(session.user.role)
  const isOwner = Boolean(row.owner_name && firstName && row.owner_name.toLowerCase() === firstName)
  const isCreator = row.created_by === session.user.id
  return {
    isOwner,
    canEditList: parent || isOwner || isCreator,
    canEditItems: parent || isOwner || (!row.owner_name && isCreator),
  }
}

/** Load a list's access row by list id (or null when missing). */
export async function loadList(listId: string) {
  const r = await query<{ id: string; owner_name: string | null; created_by: string | null }>(
    `SELECT w.id, g.name AS owner_name, w.created_by
     FROM wishlists w LEFT JOIN gift_recipients g ON g.id = w.owner_recipient_id
     WHERE w.id = $1`, [listId])
  return r.rows[0] ?? null
}

/** Load the parent list of an item. */
export async function loadListOfItem(itemId: string) {
  const r = await query<{ id: string; owner_name: string | null; created_by: string | null }>(
    `SELECT w.id, g.name AS owner_name, w.created_by
     FROM wishlist_items i JOIN wishlists w ON w.id = i.wishlist_id
     LEFT JOIN gift_recipients g ON g.id = w.owner_recipient_id
     WHERE i.id = $1`, [itemId])
  return r.rows[0] ?? null
}

export const unauthorized = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
export const forbidden = () => NextResponse.json({ error: 'Not allowed' }, { status: 403 })
export const notFound = () => NextResponse.json({ error: 'Not found' }, { status: 404 })
export const badRequest = (message: string) => NextResponse.json({ error: message }, { status: 400 })
