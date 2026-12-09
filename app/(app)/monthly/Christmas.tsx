'use client'

import { isParent } from '@/lib/roles'
import { useEffect, useRef, useState } from 'react'
import { Check, Pencil, CalendarDays, StickyNote, Banknote, Eye, EyeOff, Lock } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Spinner } from '@/components/Spinner'
import { RecordModal, ModalField } from '@/components/RecordModal'
import { ColumnFilter } from '@/components/ColumnFilter'
import { Tooltip } from '@/components/Tooltip'
import { CheckboxesTotalCard, useRowSelection } from '@/components/CheckboxesTotal'
import { formatMoneyCents, money } from '@/lib/format'
import { canEditGifts } from '@/lib/gifts'
import { userTz } from './weeks'
import { GiftForCell } from './GiftFor'

interface XmasTransaction {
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

interface ChristmasResponse {
  year: number
  current_year: number
  years: number[]
  budget: number
  spent: number
  remaining: number
  transactions: XmasTransaction[]
}

const COL_COUNT = 9

// Ledgers > Christmas: one calendar year's XMAS rows against that year's editable
// budget. Rows are read-only except the "Transferred from Savings?" tracker.
export function Christmas({ role }: { role: string }) {
  const qc = useQueryClient()
  const canWrite = isParent(role)
  const canGifts = canEditGifts(role)
  const [year, setYear] = useState<number | null>(null)
  const selection = useRowSelection()
  const headerCheckboxRef = useRef<HTMLInputElement>(null)
  const budgetDialogRef = useRef<HTMLDialogElement>(null)
  const [budgetInput, setBudgetInput] = useState('')

  const { data, isLoading } = useQuery<ChristmasResponse>({
    queryKey: ['christmas', year],
    queryFn: async () => {
      const params = new URLSearchParams({ tz: userTz() })
      if (year !== null) params.set('year', String(year))
      const res = await fetch(`/api/christmas?${params}`)
      if (!res.ok) throw new Error('Failed to fetch Christmas ledger')
      return res.json()
    },
  })
  const shownYear = year ?? data?.year ?? new Date().getFullYear()

  const saveBudget = useMutation({
    mutationFn: async (amount: number) => {
      const res = await fetch('/api/christmas/budget', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year: shownYear, amount }),
      })
      if (!res.ok) throw new Error('Failed to save budget')
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['christmas'] })
      budgetDialogRef.current?.close()
    },
  })

  const toggleTransferred = useMutation({
    mutationFn: async ({ id, value }: { id: string; value: boolean }) => {
      const res = await fetch(`/api/christmas/${id}/transferred`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value }),
      })
      if (!res.ok) throw new Error('Failed to update')
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['christmas'] }),
  })

  const blur = useMutation({
    mutationFn: async ({ id, value }: { id: string; value: boolean }) => {
      const res = await fetch(`/api/christmas/${id}/blur`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value }),
      })
      if (!res.ok) throw new Error('Failed to update')
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['christmas'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
    },
  })

  const rows = data?.transactions ?? []
  const selectableRow = (t: XmasTransaction) => ({ id: t.id, amount: parseFloat(t.amount), meta: undefined })

  const syncSelection = selection.sync
  useEffect(() => {
    syncSelection(rows.map(selectableRow))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, syncSelection])

  const allSelected = rows.length > 0 && rows.every((r) => selection.has(r.id))
  const someSelected = rows.some((r) => selection.has(r.id))
  useEffect(() => {
    if (headerCheckboxRef.current) headerCheckboxRef.current.indeterminate = someSelected && !allSelected
  }, [someSelected, allSelected])

  const yearOptions = (data?.years ?? [shownYear]).map((y) => ({
    value: String(y),
    label: `${y}${y === data?.current_year ? ' (this year)' : ''}`,
  }))

  const openBudget = () => {
    setBudgetInput((data?.budget ?? 0).toFixed(2))
    budgetDialogRef.current?.showModal()
  }

  const remaining = data?.remaining ?? 0

  return (
    <>
      <div className="ledger-header">
        <div className="weekly-cards">
          <div className="weekly-budget-card">
            <div className="weekly-budget-card__info">
              <span className="weekly-budget-card__label">
                {shownYear} Christmas Remaining
                {canWrite && (
                  <Tooltip text="Edit this year's budget">
                    <button className="icon-btn icon-btn--edit" onClick={openBudget} aria-label="Edit budget">
                      <Pencil size={14} />
                    </button>
                  </Tooltip>
                )}
              </span>
              <span className="weekly-budget-card__range">of {money(data?.budget ?? 0)} budget</span>
            </div>
            <div className={`weekly-budget-card__amount${remaining < 0 ? ' negative' : ''}`}>
              {money(remaining)}
              <span className="weekly-budget-card__amount-label">remaining</span>
            </div>
          </div>

          <CheckboxesTotalCard selection={selection} />
        </div>

        <div className="ledger-controls">
          <ColumnFilter
            label={String(shownYear)}
            mode="single"
            options={yearOptions}
            selected={[String(shownYear)]}
            onChange={(next) => setYear(next[0] ? Number(next[0]) : shownYear)}
            icon={<CalendarDays size={14} />}
            triggerClassName="filter-chip"
          />
        </div>
      </div>

      {isLoading && <Spinner />}

      <div className="ledger-table-wrap">
        <table className="ledger-table">
          <thead>
            <tr>
              <th className="col-center">
                <input
                  ref={headerCheckboxRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={(e) => selection.setMany(rows.map(selectableRow), e.target.checked)}
                  aria-label="Select all"
                />
              </th>
              <th className="col-center col-narrow" aria-label="Hide"><EyeOff size={14} /></th>
              <th className="col-narrow">Date</th>
              <th className="col-center col-narrow">Posted</th>
              <th>Gift For</th>
              <th className="desc-col">Description</th>
              <th className="amount-col col-center">Amount</th>
              <th className="col-center col-narrow">Transferred<br />from Savings?</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((tx) => {
              const amt = parseFloat(tx.amount)
              const isCredit = amt >= 0
              const hidden = tx.forced_blur || tx.my_blur
              return (
                <tr key={tx.id} className={isCredit ? 'credit-row' : 'debit-row'}>
                  <td className="col-center">
                    <input type="checkbox" checked={selection.has(tx.id)} onChange={() => selection.toggle(selectableRow(tx))} />
                  </td>
                  <td className="col-center col-narrow">
                    {tx.forced_blur ? (
                      <Tooltip text="This gift is for you, so it stays hidden 🎁">
                        <span className="gift-eye gift-eye--locked" aria-label="Hidden gift"><Lock size={14} /></span>
                      </Tooltip>
                    ) : (
                      <Tooltip text={tx.my_blur ? 'Show description and amount' : 'Hide description and amount'}>
                        <button className="icon-btn gift-eye" aria-pressed={tx.my_blur}
                          aria-label={tx.my_blur ? 'Show' : 'Hide'}
                          onClick={() => blur.mutate({ id: tx.id, value: !tx.my_blur })}>
                          {tx.my_blur ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </Tooltip>
                    )}
                  </td>
                  <td className="col-narrow">{tx.date}</td>
                  <td className="col-center col-narrow">{tx.is_posted ? <Check size={14} /> : ''}</td>
                  <td>
                    <GiftForCell transactionId={tx.id} ids={tx.recipient_ids} canEdit={canGifts}
                      onSaved={() => {
                        qc.invalidateQueries({ queryKey: ['christmas'] })
                        qc.invalidateQueries({ queryKey: ['transactions'] })
                      }} />
                  </td>
                  <td className={`desc-col${hidden ? ' gift-blur' : ''}`} aria-hidden={hidden || undefined}>
                    {tx.description ?? ''}
                  </td>
                  <td className={`col-center ${isCredit ? 'positive' : 'negative'}${hidden ? ' gift-blur' : ''}`}
                    aria-hidden={hidden || undefined}>
                    {isCredit ? '+' : '−'}{Math.abs(amt).toFixed(2)}
                  </td>
                  <td className="col-center col-narrow">
                    <input
                      type="checkbox"
                      checked={tx.transferred_from_savings}
                      disabled={!canWrite || toggleTransferred.isPending}
                      onChange={(e) => toggleTransferred.mutate({ id: tx.id, value: e.target.checked })}
                      aria-label="Transferred from savings"
                    />
                  </td>
                  <td>
                    {tx.check_number ? (
                      <Tooltip text={`#${tx.check_number}`}>
                        <span className="notes-icon"><Banknote size={14} /></span>
                      </Tooltip>
                    ) : null}
                    {tx.notes ? (
                      <Tooltip text={tx.notes}>
                        <span className="notes-icon"><StickyNote size={14} /></span>
                      </Tooltip>
                    ) : null}
                  </td>
                </tr>
              )
            })}
            {!isLoading && rows.length === 0 && (
              <tr>
                <td colSpan={COL_COUNT} className="col-center">No XMAS transactions in {shownYear}.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <RecordModal
        dialogRef={budgetDialogRef}
        title={`${shownYear} Christmas budget`}
        onSave={() => saveBudget.mutate(parseFloat(budgetInput || '0'))}
        saving={saveBudget.isPending}
        canSave={budgetInput !== '' && parseFloat(budgetInput) >= 0}
      >
        <ModalField label="Budget" full>
          <input
            type="text" inputMode="numeric" placeholder="0.00" autoFocus
            value={budgetInput}
            onChange={(e) => setBudgetInput(formatMoneyCents(e.target.value))}
          />
        </ModalField>
      </RecordModal>
    </>
  )
}
