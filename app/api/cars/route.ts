import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { CAR_COLUMNS, CAR_FIELDS, carSchema } from '@/lib/cars'
import { carsSession, carValues, isUniqueViolation } from './_shared'

// GET /api/cars — every household car (active first, then archived).
export async function GET() {
  const ctx = await carsSession()
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const rows = await query(
    `SELECT ${CAR_COLUMNS} FROM cars WHERE user_id = $1
     ORDER BY archived_at IS NOT NULL, sort_order NULLS LAST, name`,
    [ctx.ownerId]
  )
  return NextResponse.json({ cars: rows.rows })
}

export async function POST(req: NextRequest) {
  const ctx = await carsSession()
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = carSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const cols = CAR_FIELDS.join(', ')
  const params = CAR_FIELDS.map((_, i) => `$${i + 2}`).join(', ')
  try {
    const result = await query<{ id: string }>(
      `INSERT INTO cars (user_id, ${cols}, sort_order)
       VALUES ($1, ${params}, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM cars WHERE user_id = $1))
       RETURNING id`,
      [ctx.ownerId, ...carValues(parsed.data)]
    )
    return NextResponse.json({ id: result.rows[0].id }, { status: 201 })
  } catch (e) {
    if (isUniqueViolation(e)) return NextResponse.json({ error: 'A car with that name already exists' }, { status: 409 })
    throw e
  }
}
