import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { householdOwnerId } from '@/lib/household'
import { CAR_FIELDS, CarInput } from '@/lib/cars'

/** Cars are household data any signed-in member can view and edit. */
export async function carsSession() {
  const session = await getServerSession(authOptions)
  if (!session) return null
  return { session, ownerId: await householdOwnerId() }
}

export const carValues = (d: CarInput) => CAR_FIELDS.map((f) => d[f] ?? null)

export const isUniqueViolation = (e: unknown) =>
  typeof e === 'object' && e !== null && (e as { code?: string }).code === '23505'
