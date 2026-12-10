import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { query } from '@/lib/db'
import { ChristmasClient } from './ChristmasClient'

export default async function ChristmasPage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/login')

  const profile = await query<{ first_name: string | null }>(
    'SELECT first_name FROM user_profiles WHERE user_id = $1', [session.user.id]
  )

  return (
    <main>
      <ChristmasClient role={session.user.role} viewerFirstName={profile.rows[0]?.first_name ?? null} />
    </main>
  )
}
