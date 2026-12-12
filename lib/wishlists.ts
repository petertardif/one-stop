import { z } from 'zod'

export const MAX_WISHLIST_ITEMS = 20

export const wishlistSchema = z.object({
  title: z.string().trim().min(1, 'Name is required').max(80),
  owner_recipient_id: z.string().uuid().nullable(),
  year: z.number().int().min(2000).max(2100),
})

export const wishlistItemSchema = z.object({
  description: z.string().trim().min(1, 'Description is required').max(200),
  price: z.number().nonnegative().nullable(),
  url: z.string().trim().url('Enter a full link (https://…)').max(1000).nullable(),
})

export interface WishlistItem {
  id: string
  description: string
  price: string | null
  url: string | null
  /** Always false/null for the list's owner (kept a surprise). */
  purchased: boolean
  purchased_by_name: string | null
}

export interface Wishlist {
  id: string
  title: string
  owner_recipient_id: string | null
  year: number
  /** Viewer is this list's owner: purchased info is hidden. */
  is_mine: boolean
  can_edit_list: boolean
  can_edit_items: boolean
  items: WishlistItem[]
}

export interface WishlistsResponse {
  year: number
  current_year: number
  years: number[]
  lists: Wishlist[]
}
