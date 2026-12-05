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
