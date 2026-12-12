'use client'

import { ReactNode, useLayoutEffect, useRef } from 'react'
import { Mountains_of_Christmas, Caveat } from 'next/font/google'
import { money } from '@/lib/format'
import { Mittens } from './Mittens'

const titleFont = Mountains_of_Christmas({ subsets: ['latin'], weight: '700', variable: '--font-santa-title' })
const handFont = Caveat({ subsets: ['latin'], weight: '600', variable: '--font-santa-hand' })

/** Class that scopes the festive fonts; put it on the page wrapper. */
export const santaFonts = `${titleFont.variable} ${handFont.variable}`

export const giftCount = (n: number) => `${n} ${n === 1 ? 'gift' : 'gifts'}`

/**
 * The white airmail-bordered "paper" list shared by Santa's List and Wishlist:
 * script title in the person's color, list body, double-ruled total row.
 */
export function SantaPaper({ title, color, banner, muted = false, mittens = false, actions, total, countLabel, children }: {
  title: string
  /** Person's Gift For color for the title; falls back to Santa red. */
  color?: string | null
  banner?: ReactNode
  /** Grey title (Unassigned / unowned). */
  muted?: boolean
  mittens?: boolean
  /** Small icon buttons in the top corner. */
  actions?: ReactNode
  total: number
  countLabel: string
  children: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  // Person colors are user data: set as a CSS custom property, not an inline style.
  useLayoutEffect(() => {
    if (color) ref.current?.style.setProperty('--santa-name', color)
    else ref.current?.style.removeProperty('--santa-name')
  }, [color])

  return (
    <article ref={ref} className={`santa-card${muted ? ' santa-card--unassigned' : ''}`}>
      <div className="santa-card__paper">
        {actions && <div className="santa-card__actions">{actions}</div>}
        {banner}
        <h3 className="santa-card__name">{title}</h3>
        {children}
        <div className="santa-card__total">
          <span>Total <span className="santa-card__count">· {countLabel}</span></span>
          <span>{money(total)}</span>
        </div>
      </div>
      {mittens && <Mittens />}
    </article>
  )
}
