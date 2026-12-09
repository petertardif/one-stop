import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { canWriteUpcoming } from '@/lib/upcoming'

export const UPCOMING_SELECT = `
  SELECT id, description, category, type, budget_account,
         to_char(expected_date, 'YYYY-MM-DD') AS expected_date,
         amount::float AS amount, notes
  FROM upcoming_transactions`

/** Session for any signed-in user (`write` = parent). null when signed out. */
export async function upcomingSession() {
  const session = await getServerSession(authOptions)
  if (!session?.user) return null
  return { session, write: canWriteUpcoming(session.user.role) }
}
