import { getServerSession } from 'next-auth'
import { NextRequest, NextResponse } from 'next/server'
import { authOptions } from '@/lib/auth'
import { query } from '@/lib/db'
import { householdOwnerId, isParent } from '@/lib/household'

export async function PATCH(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions)
  if (!session || !isParent(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const ownerId = await householdOwnerId()

  const result = await query(
    `UPDATE too_hard_entries SET reanalyzed_at = NOW() WHERE id = $1 AND user_id = $2 RETURNING id`,
    [params.id, ownerId]
  )

  if (result.rowCount === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ success: true })
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions)
  if (!session || !isParent(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const ownerId = await householdOwnerId()

  const result = await query(
    `DELETE FROM too_hard_entries WHERE id = $1 AND user_id = $2 RETURNING id`,
    [params.id, ownerId]
  )

  if (result.rowCount === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ success: true })
}
