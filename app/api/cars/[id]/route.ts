import { NextRequest, NextResponse } from 'next/server'
import { pool, query } from '@/lib/db'
import { CAR_COLUMNS, CAR_FIELDS, carSchema } from '@/lib/cars'
import { carsSession, carValues, isUniqueViolation } from '../_shared'

// GET /api/cars/[id] — full details plus this car's service history.
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await carsSession()
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const car = await query(`SELECT ${CAR_COLUMNS} FROM cars WHERE id = $1 AND user_id = $2`, [params.id, ctx.ownerId])
  if (car.rowCount === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const services = await query(
    `SELECT id, to_char(date, 'YYYY-MM-DD') AS date, description, cost, performed_by
     FROM auto_services WHERE user_id = $1 AND car = $2 ORDER BY date DESC`,
    [ctx.ownerId, car.rows[0].name]
  )
  return NextResponse.json({ car: car.rows[0], services: services.rows })
}

// PUT — update details. A rename carries the car's service rows along.
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await carsSession()
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = carSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const sets = CAR_FIELDS.map((f, i) => `${f} = $${i + 3}`).join(', ')
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const prev = await client.query<{ name: string }>(
      `SELECT name FROM cars WHERE id = $1 AND user_id = $2 FOR UPDATE`, [params.id, ctx.ownerId]
    )
    if (prev.rowCount === 0) {
      await client.query('ROLLBACK')
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }
    await client.query(
      `UPDATE cars SET ${sets}, updated_at = NOW() WHERE id = $1 AND user_id = $2`,
      [params.id, ctx.ownerId, ...carValues(parsed.data)]
    )
    if (prev.rows[0].name !== parsed.data.name) {
      await client.query(
        `UPDATE auto_services SET car = $3, updated_at = NOW() WHERE user_id = $1 AND car = $2`,
        [ctx.ownerId, prev.rows[0].name, parsed.data.name]
      )
    }
    await client.query('COMMIT')
    return NextResponse.json({ ok: true })
  } catch (e) {
    await client.query('ROLLBACK')
    if (isUniqueViolation(e)) return NextResponse.json({ error: 'A car with that name already exists' }, { status: 409 })
    throw e
  } finally {
    client.release()
  }
}
