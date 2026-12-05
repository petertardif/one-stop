import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { isParent } from '@/lib/meals'
import { MealsClient } from './MealsClient'

export default async function MealsPage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/login')
  return <MealsClient canDelete={isParent(session.user.role)} />
}
