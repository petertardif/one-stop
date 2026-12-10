import { z } from 'zod'

export interface GiftRecipient { id: string; name: string; color: string }

export const HEX_RE = /^#[0-9A-Fa-f]{6}$/
export const recipientSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  color: z.string().regex(HEX_RE, 'Pick a color'),
})

export const canEditGifts = (role: string | undefined) => role === 'admin' || role === 'partner_admin'

const DARK_TEXT = '#1F2937'

/** WCAG relative luminance of a #RRGGBB color. */
function luminance(hex: string): number {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

/**
 * Pill text color for a background: whichever of white / dark gray has the higher
 * WCAG contrast ratio. That puts the cutoff near luminance 0.18 — mid-tone colors
 * (e.g. a medium blue) get white; pastels and yellows get dark gray.
 */
export function pillTextColor(bg: string): string {
  if (!HEX_RE.test(bg)) return DARK_TEXT
  const L = luminance(bg)
  const vsWhite = 1.05 / (L + 0.05)
  const vsDark = (L + 0.05) / (luminance(DARK_TEXT) + 0.05)
  return vsWhite >= vsDark ? '#FFFFFF' : DARK_TEXT
}

/**
 * SQL: is transaction `tx` hidden from viewer `viewer` (a $n param)? Forced when the
 * viewer's profile first name matches one of the row's Gift For names, or blurred
 * voluntarily via the eye toggle.
 */
export const giftForcedSql = (tx: string, viewer: string) => `EXISTS (
  SELECT 1 FROM transaction_gift_recipients tg
  JOIN gift_recipients g ON g.id = tg.recipient_id
  JOIN user_profiles up ON up.user_id = ${viewer}
  WHERE tg.transaction_id = ${tx}.id
    AND lower(g.name) = lower(trim(up.first_name)))`

export const giftBlurredSql = (tx: string, viewer: string) =>
  `EXISTS (SELECT 1 FROM transaction_blurs tb WHERE tb.transaction_id = ${tx}.id AND tb.user_id = ${viewer})`

export const giftRecipientIdsSql = (tx: string) =>
  `COALESCE((SELECT array_agg(tg.recipient_id::text) FROM transaction_gift_recipients tg
             WHERE tg.transaction_id = ${tx}.id), '{}')`

/** Santa's List card order: kids, then parents, then everyone else A–Z. */
export const SANTA_PRIORITY = ['Lennox', 'Tanner', 'Stella', 'Melissa', 'Peter']

export interface GiftItem { id: string; description: string; price: number; hidden: boolean }
export interface PersonGifts {
  /** null = the "Unassigned" card (XMAS rows with no Gift For). */
  recipient: GiftRecipient | null
  items: GiftItem[]
  total: number
}

interface GroupableTx {
  id: string
  amount: string
  description: string | null
  recipient_ids: string[]
  forced_blur: boolean
  my_blur: boolean
}

/**
 * Group a year's XMAS rows into one card per Gift For person. A gift for several
 * people is listed at full price on each card. Priority people always get a card;
 * others only when they have gifts. Unassigned rows go on a final card.
 */
export function groupGiftsByPerson(txs: GroupableTx[], recipients: GiftRecipient[]): PersonGifts[] {
  const byId = new Map<string, PersonGifts>()
  const unassigned: PersonGifts = { recipient: null, items: [], total: 0 }
  const add = (card: PersonGifts, t: GroupableTx) => {
    const price = Math.abs(parseFloat(t.amount))
    card.items.push({ id: t.id, description: t.description ?? '', price, hidden: t.forced_blur || t.my_blur })
    card.total += price
  }
  for (const r of recipients) byId.set(r.id, { recipient: r, items: [], total: 0 })
  for (const t of txs) {
    const cards = t.recipient_ids.map((id) => byId.get(id)).filter((c): c is PersonGifts => Boolean(c))
    if (cards.length === 0) add(unassigned, t)
    else cards.forEach((c) => add(c, t))
  }
  const rank = (name: string) => {
    const i = SANTA_PRIORITY.findIndex((p) => p.toLowerCase() === name.toLowerCase())
    return i === -1 ? SANTA_PRIORITY.length : i
  }
  const cards = Array.from(byId.values())
    .filter((c) => c.items.length > 0 || rank(c.recipient!.name) < SANTA_PRIORITY.length)
    .sort((a, b) => rank(a.recipient!.name) - rank(b.recipient!.name)
      || a.recipient!.name.localeCompare(b.recipient!.name))
  return unassigned.items.length > 0 ? [...cards, unassigned] : cards
}
