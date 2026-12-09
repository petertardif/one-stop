import { getServerSession } from 'next-auth'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { query } from '@/lib/db'
import { householdOwnerId, isParent } from '@/lib/household'

const schema = z.object({ value: z.boolean() })

// PUT /api/christmas/[id]/transferred — { value }; toggle "Transferred from Savings?" on
// an XMAS row (admin). Tracker only: never touches balance.
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session || !isParent(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const ownerId = await householdOwnerId()
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const parsed = schema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid value' }, { status: 400 })
  const r = await query(
    `UPDATE transactions SET transferred_from_savings = $3, updated_at = NOW()
     WHERE id = $1 AND user_id = $2 AND category = 'XMAS'`,
    [params.id, ownerId, parsed.data.value])
  if (r.rowCount === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
