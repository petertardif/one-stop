import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { CarDetail } from './CarDetail'

export default async function CarPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/login')
  return (
    <main>
      <CarDetail id={params.id} />
    </main>
  )
}
