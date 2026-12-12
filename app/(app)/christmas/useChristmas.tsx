'use client'

import { CalendarDays } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { ColumnFilter } from '@/components/ColumnFilter'
import { userTz } from '../monthly/weeks'

export interface XmasTransaction {
  id: string
  amount: string
  description: string | null
  date: string
  is_posted: boolean
  notes: string | null
  check_number: string | null
  transferred_from_savings: boolean
  recipient_ids: string[]
  /** A gift for this viewer: always blurred, eye locked. */
  forced_blur: boolean
  /** This viewer's own eye toggle. */
  my_blur: boolean
}

export interface ChristmasResponse {
  year: number
  current_year: number
  years: number[]
  budget: number
  spent: number
  remaining: number
  transactions: XmasTransaction[]
}

/** One calendar year's XMAS rows + budget. `year` null = the current year. Shared by
 *  Ledgers › Christmas, Christmas › Xmas Finances and Christmas › Santa's List. */
export function useChristmas(year: number | null) {
  const q = useQuery<ChristmasResponse>({
    queryKey: ['christmas', year],
    queryFn: async () => {
      const params = new URLSearchParams({ tz: userTz() })
      if (year !== null) params.set('year', String(year))
      const res = await fetch(`/api/christmas?${params}`)
      if (!res.ok) throw new Error('Failed to fetch Christmas ledger')
      return res.json()
    },
  })
  const shownYear = year ?? q.data?.year ?? new Date().getFullYear()
  return { ...q, shownYear }
}

/** The year filter-chip used on every Christmas view (Finances, Santa's List, Wishlist). */
export function ChristmasYearPicker({ data, shownYear, onChange }: {
  data: Pick<ChristmasResponse, 'years' | 'current_year'> | undefined
  shownYear: number
  onChange: (year: number) => void
}) {
  const options = (data?.years ?? [shownYear]).map((y) => ({
    value: String(y),
    label: `${y}${y === data?.current_year ? ' (this year)' : ''}`,
  }))
  return (
    <ColumnFilter
      label={String(shownYear)}
      mode="single"
      options={options}
      selected={[String(shownYear)]}
      onChange={(next) => onChange(next[0] ? Number(next[0]) : shownYear)}
      icon={<CalendarDays size={14} />}
      triggerClassName="filter-chip"
    />
  )
}
