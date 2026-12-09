import { query } from '@/lib/db'

/**
 * One shared household dataset: every financial table (ledger, budget, debts,
 * investments, subscriptions, auto, donations, …) is stored under the **admin's**
 * user id, and every signed-in user reads/writes those rows. Parents (admin +
 * partner_admin) edit; everyone else views.
 */
export { isParent } from '@/lib/roles'

let cached: Promise<string> | null = null

/** The admin's user id — the owner of all household rows. Memoized per server instance. */
export function householdOwnerId(): Promise<string> {
  if (!cached) {
    cached = query<{ id: string }>(`SELECT id FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1`)
      .then((r) => {
        if (!r.rowCount) throw new Error('No admin user')
        return r.rows[0].id
      })
      .catch((e) => { cached = null; throw e })
  }
  return cached
}
