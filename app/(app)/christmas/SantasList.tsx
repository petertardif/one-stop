'use client'

import { useMemo } from 'react'
import { Spinner } from '@/components/Spinner'
import { money } from '@/lib/format'
import { groupGiftsByPerson } from '@/lib/gifts'
import { useGiftRecipients } from '../monthly/GiftFor'
import { ChristmasYearPicker, useChristmas } from './useChristmas'
import { SantaPaper, giftCount, santaFonts } from './SantaPaper'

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
  const txCount = (data?.transactions ?? []).length
  const me = viewerFirstName?.trim().toLowerCase()

  return (
    <div className={`santas-list ${santaFonts}`}>
      <div className="ledger-header">
        <div className="weekly-cards">
          <div className="weekly-budget-card weekly-budget-card--total">
            <div className="weekly-budget-card__info">
              <span className="weekly-budget-card__label">{shownYear} Santa&apos;s List</span>
              <span className="weekly-budget-card__range">{giftCount(txCount)} for {cards.filter((c) => c.recipient && c.items.length).length} people</span>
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
      <div className="santas-list__grid santas-list__grid--mittens">
        {cards.map((c) => {
          const isOwn = Boolean(me && c.recipient && c.recipient.name.toLowerCase() === me)
          return (
            <SantaPaper key={c.recipient?.id ?? 'unassigned'} mittens
              title={c.recipient?.name ?? 'Unassigned'} color={c.recipient?.color} muted={!c.recipient}
              banner={isOwn ? <p className="santa-card__surprise">Shhh… it&apos;s a surprise! 🤫</p> : undefined}
              total={c.total} countLabel={giftCount(c.items.length)}>
              {c.items.length === 0 ? (
                <p className="santa-card__empty">Nothing on the list yet</p>
              ) : (
                <ul className="santa-card__items">
                  {c.items.map((it) => (
                    <li key={it.id} className={`santa-card__item${it.hidden ? ' gift-blur' : ''}`} aria-hidden={it.hidden || undefined}>
                      <span className="santa-card__desc">{it.description || 'Gift'}</span>
                      <span className="santa-card__leader" />
                      <span className="santa-card__price">{money(it.price)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </SantaPaper>
          )
        })}
      </div>
    </div>
  )
}
