'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Car as CarIcon, Plus, Archive } from 'lucide-react'
import { Car, carPhotoUrl, carTitle } from '@/lib/cars'
import { CarModal } from './CarModal'
import { useCars } from './useCars'

export function CarPhoto({ car, className }: { car: Car; className: string }) {
  return car.has_photo ? (
    <Image src={carPhotoUrl(car)} alt={carTitle(car)} fill unoptimized sizes="320px" className={className} />
  ) : (
    <span className={`${className} car-photo--empty`}><CarIcon size={40} /></span>
  )
}

/** Photo cards for the household's cars, shown above the Auto service log. */
export function CarCards() {
  const { data } = useCars()
  const [showSold, setShowSold] = useState(false)
  const [openKey, setOpenKey] = useState(0)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const cars = data?.cars ?? []
  const active = cars.filter((c) => !c.archived_at)
  const sold = cars.filter((c) => c.archived_at)
  const shown = showSold ? [...active, ...sold] : active

  const openAdd = () => { setOpenKey((k) => k + 1); dialogRef.current?.showModal() }

  return (
    <section className="car-cards-section">
      <div className="ledger-actions car-cards__actions">
        <button className="primary" onClick={openAdd}><Plus size={14} /> Add car</button>
        {sold.length > 0 && (
          <button onClick={() => setShowSold((v) => !v)}>
            <Archive size={14} /> {showSold ? 'Hide sold' : `Show sold (${sold.length})`}
          </button>
        )}
      </div>
      <div className="car-cards">
        {shown.map((c) => (
          <Link key={c.id} href={`/auto/cars/${c.id}`} className={`car-card${c.archived_at ? ' car-card--sold' : ''}`}>
            <span className="car-card__photo"><CarPhoto car={c} className="car-card__img" /></span>
            <span className="car-card__body">
              <span className="car-card__title">{carTitle(c)}</span>
              {c.archived_at && <span className="status-badge status-badge--sell">Sold</span>}
            </span>
          </Link>
        ))}
        {shown.length === 0 && <p className="empty-state__text">No cars yet — add one to get started.</p>}
      </div>
      <CarModal dialogRef={dialogRef} car={null} openKey={openKey} />
    </section>
  )
}
