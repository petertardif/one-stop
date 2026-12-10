'use client'

import { useLayoutEffect, useMemo, useRef } from 'react'
import { Mountains_of_Christmas, Caveat } from 'next/font/google'
import { Spinner } from '@/components/Spinner'
import { money } from '@/lib/format'
import { groupGiftsByPerson, PersonGifts } from '@/lib/gifts'
import { useGiftRecipients } from '../monthly/GiftFor'
import { ChristmasYearPicker, useChristmas } from './useChristmas'
import { Mittens } from './Mittens'

const titleFont = Mountains_of_Christmas({ subsets: ['latin'], weight: '700', variable: '--font-santa-title' })
const handFont = Caveat({ subsets: ['latin'], weight: '600', variable: '--font-santa-hand' })

const plural = (n: number) => `${n} ${n === 1 ? 'gift' : 'gifts'}`

function SantaCard({ card, isOwn }: { card: PersonGifts; isOwn: boolean }) {
  const ref = useRef<HTMLElement>(null)
  const color = card.recipient?.color
  // Person colors are user data: set as a CSS custom property, not an inline style.
  useLayoutEffect(() => {
    if (color) ref.current?.style.setProperty('--santa-name', color)
  }, [color])

  const name = card.recipient?.name ?? 'Unassigned'
  return (
    <article ref={ref} className={`santa-card${card.recipient ? '' : ' santa-card--unassigned'}`}>
      <div className="santa-card__paper">
        {isOwn && <p className="santa-card__surprise">Shhh… it&apos;s a surprise! 🤫</p>}
        <h3 className="santa-card__name">{name}</h3>
        {card.items.length === 0 ? (
          <p className="santa-card__empty">Nothing on the list yet</p>
        ) : (
          <ul className="santa-card__items">
            {card.items.map((it) => (
              <li key={it.id} className={`santa-card__item${it.hidden ? ' gift-blur' : ''}`} aria-hidden={it.hidden || undefined}>
                <span className="santa-card__desc">{it.description || 'Gift'}</span>
                <span className="santa-card__leader" />
                <span className="santa-card__price">{money(it.price)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="santa-card__total">
          <span>Total <span className="santa-card__count">· {plural(card.items.length)}</span></span>
          <span>{money(card.total)}</span>
        </div>
      </div>
      <Mittens />
    </article>
  )
}

/** Christmas › Santa's List: the year's gifts grouped into one card per person. */
export function SantasList({ year, onYearChange, viewerFirstName }: {
  year: number | null
  onYearChange: (year: number) => void
  viewerFirstName: string | null
}) {
  const { data, isLoading, shownYear } = useChristmas(year)
  const { data: recipients } = useGiftRecipients()
  const cards = useMemo(
    () => groupGiftsByPerson(data?.transactions ?? [], recipients ?? []),
    [data, recipients]
  )
  const grandTotal = cards.reduce((s, c) => s + c.total, 0)
  const giftCount = (data?.transactions ?? []).length
  const me = viewerFirstName?.trim().toLowerCase()

  return (
    <div className={`santas-list ${titleFont.variable} ${handFont.variable}`}>
      <div className="ledger-header">
        <div className="weekly-cards">
          <div className="weekly-budget-card weekly-budget-card--total">
            <div className="weekly-budget-card__info">
              <span className="weekly-budget-card__label">{shownYear} Santa&apos;s List</span>
              <span className="weekly-budget-card__range">{plural(giftCount)} for {cards.filter((c) => c.recipient && c.items.length).length} people</span>
            </div>
            <div className="weekly-budget-card__amount">
              {money(grandTotal)}
              <span className="weekly-budget-card__amount-label">on the list</span>
            </div>
          </div>
        </div>
        <div className="ledger-controls">
          <ChristmasYearPicker data={data} shownYear={shownYear} onChange={onYearChange} />
        </div>
      </div>

      {isLoading && <Spinner />}

      <h2 className="santas-list__title">Santa&apos;s List {shownYear}</h2>
      <div className="santas-list__grid">
        {cards.map((c) => (
          <SantaCard key={c.recipient?.id ?? 'unassigned'} card={c}
            isOwn={Boolean(me && c.recipient && c.recipient.name.toLowerCase() === me)} />
        ))}
      </div>
    </div>
  )
}
