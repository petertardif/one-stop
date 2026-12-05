import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { pool, query } from '@/lib/db'
import { DATE_RE } from '@/lib/meals'
import { mealsSession } from '../_shared'

// GET /api/meals/groceries?week_start=YYYY-MM-DD (a Sunday) — syncs the week's list
// from the meals planned that week, then returns it. Sync adds each planned meal's
// ingredient lines (idempotent) and drops UNCHECKED lines whose meal is no longer
// planned or no longer lists that ingredient; checked lines and extras are kept.
export async function GET(req: NextRequest) {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const ws = new URL(req.url).searchParams.get('week_start') ?? ''
  if (!DATE_RE.test(ws)) return NextResponse.json({ error: 'Invalid week_start' }, { status: 400 })

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(
      `WITH wanted AS (
         SELECT DISTINCT m.id AS meal_id, trim(i) AS text
         FROM meal_plan p JOIN meals m ON m.id = p.meal_id, unnest(m.ingredients) AS i
         WHERE p.day >= $1::date AND p.day < $1::date + 7 AND trim(i) <> ''
       )
       DELETE FROM grocery_items g
       WHERE g.week_start = $1::date AND g.meal_id IS NOT NULL AND NOT g.checked
         AND NOT EXISTS (SELECT 1 FROM wanted w WHERE w.meal_id = g.meal_id AND w.text = g.text)`,
      [ws]
    )
    await client.query(
      `INSERT INTO grocery_items (week_start, meal_id, text)
       SELECT DISTINCT $1::date, m.id, trim(i)
       FROM meal_plan p JOIN meals m ON m.id = p.meal_id, unnest(m.ingredients) AS i
       WHERE p.day >= $1::date AND p.day < $1::date + 7 AND trim(i) <> ''
       ON CONFLICT DO NOTHING`,
      [ws]
    )
    await client.query('COMMIT')
  } catch (e) {
    await client.query('ROLLBACK')
    throw e
  } finally {
    client.release()
  }

  const res = await query(
    `SELECT g.id, g.meal_id, m.title AS meal_title, g.text, g.checked
     FROM grocery_items g LEFT JOIN meals m ON m.id = g.meal_id
     WHERE g.week_start = $1::date
     ORDER BY m.title NULLS LAST, g.created_at, g.text`,
    [ws]
  )
  return NextResponse.json(res.rows)
}

const postSchema = z.object({ week_start: z.string().regex(DATE_RE), text: z.string().trim().min(1).max(200) })

// POST /api/meals/groceries — add an extra item to a week.
export async function POST(req: NextRequest) {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = postSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid item' }, { status: 400 })
  await query(
    `INSERT INTO grocery_items (week_start, meal_id, text) VALUES ($1, NULL, $2) ON CONFLICT DO NOTHING`,
    [parsed.data.week_start, parsed.data.text]
  )
  return NextResponse.json({ ok: true }, { status: 201 })
}
