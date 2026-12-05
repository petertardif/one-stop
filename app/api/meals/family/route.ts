import { NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { USER_NAME_SQL, mealsSession } from '../_shared'

// GET /api/meals/family — everyone who can be "who's cooking".
export async function GET() {
  const session = await mealsSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const res = await query(
    `SELECT u.id, ${USER_NAME_SQL('u', 'p')} AS name
     FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id
     ORDER BY name`
  )
  return NextResponse.json(res.rows)
}
