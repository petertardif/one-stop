import { getServerSession } from 'next-auth'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { query } from '@/lib/db'
import { householdOwnerId, isParent } from '@/lib/household'

const schema = z.object({ ids: z.array(z.string().uuid()).min(1) })

// Mark selected active subscriptions as cancelled (move to the Cancelled tab).
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || !isParent(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const ownerId = await householdOwnerId()

  const parsed = schema.safeParse(await req.json())
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const result = await query(
    `UPDATE subscriptions SET cancelled_at = NOW(), updated_at = NOW()
     WHERE user_id = $1 AND id = ANY($2::uuid[]) AND cancelled_at IS NULL
     RETURNING id`,
    [ownerId, parsed.data.ids]
  )
  return NextResponse.json({ cancelled: result.rowCount })
}
