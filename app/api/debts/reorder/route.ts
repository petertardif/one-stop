import { getServerSession } from 'next-auth'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { query } from '@/lib/db'
import { householdOwnerId, isParent } from '@/lib/household'

const schema = z.object({ ids: z.array(z.string().uuid()).min(1) })

// POST /api/debts/reorder — { ids } in the new display order. Rewrites each
// debt account's sort_order to its position, scoped to the caller's rows.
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

  await query(
    `UPDATE debt_accounts AS d
     SET sort_order = v.ord, updated_at = NOW()
     FROM unnest($2::uuid[]) WITH ORDINALITY AS v(id, ord)
     WHERE d.id = v.id AND d.user_id = $1`,
    [ownerId, parsed.data.ids]
  )

  return NextResponse.json({ ok: true })
}
