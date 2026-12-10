'use client'

import { useState } from 'react'
import { isParent } from '@/lib/roles'
import { MonthlyLedger } from './MonthlyLedger'
import { Weekly1K } from './Weekly1K'
import { Christmas } from './Christmas'
import { Upcoming } from './Upcoming'

interface Account {
  id: string
  name: string
  institution: string | null
  type: string
}

type Tab = 'ledger' | 'weekly' | 'upcoming' | 'christmas'

// Page shell for /monthly: the "Ledgers" heading and the two tabs. Ledger is the full
// transaction ledger (the original page); 1k Weekly narrows to one Fri->Thu week's
// $1,000 allowance. Tab state is local, matching /debts — the Budget page's
// /monthly?period=YYYY-MM deep link still lands on Ledger, the default.
export function LedgerTabs({
  accounts,
  initialPeriod,
  role,
}: {
  accounts: Account[]
  initialPeriod?: string
  role: string
}) {
  const [tab, setTab] = useState<Tab>('ledger')

  return (
    <div className="monthly-ledger">
      <div className="ledger-header">
        <h1>Ledgers</h1>
      </div>

      <div className="account-tabs debts-tabs">
        <button className={tab === 'ledger' ? 'active' : ''} onClick={() => setTab('ledger')}>Ledger</button>
        <button className={tab === 'weekly' ? 'active' : ''} onClick={() => setTab('weekly')}>1k Weekly</button>
        <button className={tab === 'upcoming' ? 'active' : ''} onClick={() => setTab('upcoming')}>Upcoming</button>
        {isParent(role) && (
          <button className={tab === 'christmas' ? 'active' : ''} onClick={() => setTab('christmas')}>Christmas</button>
        )}
      </div>

      {tab === 'ledger' && <MonthlyLedger accounts={accounts} initialPeriod={initialPeriod} role={role} />}
      {tab === 'weekly' && <Weekly1K role={role} />}
      {tab === 'upcoming' && <Upcoming role={role} />}
      {tab === 'christmas' && isParent(role) && <Christmas role={role} />}
    </div>
  )
}
