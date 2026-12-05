import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

/** Display name for a user: profile first name, else the part of the email before @. */
export const USER_NAME_SQL = (u: string, p: string) =>
  `COALESCE(NULLIF(trim(${p}.first_name), ''), split_part(${u}.email, '@', 1))`

export async function mealsSession() {
  const session = await getServerSession(authOptions)
  return session?.user ? session : null
}

/** Meal row with the viewer's rating/favorite plus the family average. $1 = viewer id. */
export const MEAL_SELECT = `
  SELECT m.id, m.title, m.description, m.difficulty, m.cook_time, m.meal_types,
         m.kid_friendly, m.ingredients, m.steps,
         ${USER_NAME_SQL('cu', 'cp')} AS created_by_name,
         (SELECT ROUND(AVG(r.stars)::numeric, 1)::float FROM meal_ratings r WHERE r.meal_id = m.id) AS avg_rating,
         (SELECT COUNT(*)::int FROM meal_ratings r WHERE r.meal_id = m.id) AS rating_count,
         (SELECT r.stars FROM meal_ratings r WHERE r.meal_id = m.id AND r.user_id = $1) AS my_rating,
         EXISTS (SELECT 1 FROM meal_favorites f WHERE f.meal_id = m.id AND f.user_id = $1) AS is_favorite
  FROM meals m
  LEFT JOIN users cu ON cu.id = m.created_by
  LEFT JOIN user_profiles cp ON cp.user_id = cu.id`
