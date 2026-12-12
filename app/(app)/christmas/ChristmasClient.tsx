'use client'

import { useState } from 'react'
import { isParent } from '@/lib/roles'
import { Christmas } from '../monthly/Christmas'
import { SantasList } from './SantasList'
import { Wishlist } from './Wishlist'

type Tab = 'finances' | 'santa' | 'wishlist'

// Everyday Living › Christmas. Parents get Xmas Finances (the Ledgers Christmas tab,
// reused), Santa's List and Wishlist; partner/dependent see Wishlist only. The year
// is shared between Xmas Finances and Santa's List.
export function ChristmasClient({ role, viewerFirstName }: { role: string; viewerFirstName: string | null }) {
  const parent = isParent(role)
  const [tab, setTab] = useState<Tab>(parent ? 'finances' : 'wishlist')
  const [year, setYear] = useState<number | null>(null)

  return (
    <div className="monthly-ledger">
      <div className="ledger-header">
        <h1>Christmas</h1>
      </div>

      <div className="account-tabs debts-tabs">
        {parent && (
          <>
            <button className={tab === 'finances' ? 'active' : ''} onClick={() => setTab('finances')}>Xmas Finances</button>
            <button className={tab === 'santa' ? 'active' : ''} onClick={() => setTab('santa')}>Santa&apos;s List</button>
          </>
        )}
        <button className={tab === 'wishlist' ? 'active' : ''} onClick={() => setTab('wishlist')}>Wishlist</button>
      </div>

      {parent && tab === 'finances' && <Christmas role={role} year={year} onYearChange={setYear} />}
      {parent && tab === 'santa' && <SantasList year={year} onYearChange={setYear} viewerFirstName={viewerFirstName} />}
      {tab === 'wishlist' && <Wishlist role={role} year={year} onYearChange={setYear} />}
    </div>
  )
}
