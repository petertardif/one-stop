'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Pencil, Archive, ArchiveRestore } from 'lucide-react'
import { Spinner } from '@/components/Spinner'
import { Car, carTitle } from '@/lib/cars'
import { CarModal } from '../../CarModal'
import { CarPhoto } from '../../CarCards'
import { useArchiveCar, useCar } from '../../useCars'

const money = (v: string | number | null) =>
  v == null ? null : `$${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const fmtDate = (d: string | null) =>
  d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : null

const SECTIONS: { title: string; rows: [string, (c: Car) => string | null][] }[] = [
  {
    title: 'Identification',
    rows: [
      ['Year', (c) => c.year?.toString() ?? null],
      ['Make', (c) => c.make],
      ['Model', (c) => c.model],
      ['Trim', (c) => c.trim],
      ['Color', (c) => c.color],
      ['VIN', (c) => c.vin],
      ['License plate', (c) => [c.license_plate, c.plate_state].filter(Boolean).join(' · ') || null],
    ],
  },
  {
    title: 'Tires & fluids',
    rows: [
      ['Tire size', (c) => c.tire_size],
      ['Tire pressure', (c) => c.tire_pressure],
      ['Oil type', (c) => c.oil_type],
      ['Oil capacity', (c) => c.oil_capacity],
      ['Wiper (driver)', (c) => c.wiper_driver],
      ['Wiper (passenger)', (c) => c.wiper_passenger],
    ],
  },
  {
    title: 'Ownership',
    rows: [
      ['Purchase date', (c) => fmtDate(c.purchase_date)],
      ['Purchase price', (c) => money(c.purchase_price)],
      ['Mileage', (c) => (c.mileage != null ? c.mileage.toLocaleString('en-US') : null)],
      ['Insurance policy #', (c) => c.insurance_policy],
      ['Registration renewal', (c) => fmtDate(c.registration_renewal)],
    ],
  },
]

/** Everything about one car on a single page (VIN, tire size, service history…). */
export function CarDetail({ id }: { id: string }) {
  const { data, isLoading, error } = useCar(id)
  const archive = useArchiveCar()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [openKey, setOpenKey] = useState(0)

  const back = (
    <Link href="/auto" className="btn-secondary btn-sm car-detail__back"><ArrowLeft size={14} /> Back to Auto</Link>
  )

  if (isLoading) return <Spinner />
  if (error || !data) return <div className="car-detail">{back}<p className="negative">{error?.message ?? 'Car not found'}</p></div>

  const { car, services } = data
  const total = services.reduce((s, r) => s + Number(r.cost), 0)

  return (
    <div className="car-detail">
      {back}

      <div className="car-detail__hero">
        <span className="car-detail__photo"><CarPhoto car={car} className="car-card__img" /></span>
        <div className="car-detail__heading">
          <h1>{carTitle(car)}</h1>
          {car.archived_at && <span className="status-badge status-badge--sell">Sold</span>}
          <div className="ledger-actions">
            <button className="primary" onClick={() => { setOpenKey((k) => k + 1); dialogRef.current?.showModal() }}>
              <Pencil size={14} /> Edit
            </button>
            <button onClick={() => archive.mutate({ id: car.id, archived: !car.archived_at })} disabled={archive.isPending}>
              {car.archived_at ? <><ArchiveRestore size={14} /> Mark not sold</> : <><Archive size={14} /> Mark sold</>}
            </button>
          </div>
        </div>
      </div>

      <div className="car-detail__grid">
        {SECTIONS.map((s) => (
          <section key={s.title} className="car-detail__card">
            <h2>{s.title}</h2>
            <dl>
              {s.rows.map(([label, get]) => (
                <div key={label} className="car-detail__row">
                  <dt>{label}</dt>
                  <dd>{get(car) ?? <span className="car-detail__blank">—</span>}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <section className="car-detail__card">
          <h2>Notes</h2>
          <p className="car-detail__notes">{car.notes || <span className="car-detail__blank">No notes yet.</span>}</p>
        </section>
      </div>

      <section className="car-detail__card car-detail__services">
        <h2>Service history</h2>
        {services.length === 0 ? (
          <p className="empty-state__text">No service records for this car yet.</p>
        ) : (
          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr><th>Date</th><th>Description</th><th className="amount-col">Cost</th><th>Performed by</th></tr>
              </thead>
              <tbody>
                {services.map((r) => (
                  <tr key={r.id}>
                    <td>{fmtDate(r.date)}</td>
                    <td>{r.description}</td>
                    <td className="amount-col">{money(r.cost)}</td>
                    <td>{r.performed_by}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="budget-total-row">
                  <td>Total</td><td></td><td className="amount-col">{money(total)}</td><td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <CarModal dialogRef={dialogRef} car={car} openKey={openKey} />
    </div>
  )
}
