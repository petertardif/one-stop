import { getServerSession } from 'next-auth'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { query } from '@/lib/db'
import { householdOwnerId, isParent } from '@/lib/household'

const schema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  amount: z.coerce.number().min(0).max(1e9),
})

// PUT /api/christmas/budget — { year, amount }; set a year's Christmas budget (admin).
export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || !isParent(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const ownerId = await householdOwnerId()
  const parsed = schema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid budget' }, { status: 400 })
  const { year, amount } = parsed.data
  await query(
    `INSERT INTO christmas_budgets (user_id, year, amount) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, year) DO UPDATE SET amount = EXCLUDED.amount, updated_at = NOW()`,
    [ownerId, year, amount.toFixed(2)])
  return NextResponse.json({ year, amount })
}
