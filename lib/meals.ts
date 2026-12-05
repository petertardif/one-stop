import { z } from 'zod'

export const SLOTS = ['breakfast', 'lunch', 'dinner'] as const
export type Slot = (typeof SLOTS)[number]
export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const
export type Difficulty = (typeof DIFFICULTIES)[number]
export const COOK_TIMES = ['fast', 'average', 'long'] as const
export type CookTime = (typeof COOK_TIMES)[number]

export const SLOT_META: Record<Slot, { label: string; emoji: string }> = {
  breakfast: { label: 'Breakfast', emoji: '🍳' },
  lunch: { label: 'Lunch', emoji: '🥪' },
  dinner: { label: 'Dinner', emoji: '🍝' },
}
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }
export const COOK_TIME_META: Record<CookTime, { label: string; emoji: string }> = {
  fast: { label: 'Fast', emoji: '⚡' },
  average: { label: 'Average', emoji: '⏱️' },
  long: { label: 'Long', emoji: '🐢' },
}

const lines = z.array(z.string().trim().min(1).max(500)).max(200)

export const mealSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  difficulty: z.enum(DIFFICULTIES),
  cook_time: z.enum(COOK_TIMES),
  meal_types: z.array(z.enum(SLOTS)).min(1, 'Pick at least one meal type'),
  kid_friendly: z.boolean().default(false),
  ingredients: lines.default([]),
  steps: lines.default([]),
})
export type MealInput = z.infer<typeof mealSchema>

export interface Meal {
  id: string
  title: string
  description: string | null
  difficulty: Difficulty
  cook_time: CookTime
  meal_types: Slot[]
  kid_friendly: boolean
  ingredients: string[]
  steps: string[]
  created_by_name: string | null
  avg_rating: number | null
  rating_count: number
  my_rating: number | null
  is_favorite: boolean
}

export interface PlanEntry {
  day: string
  slot: Slot
  meal_id: string
  title: string
  cook_user_id: string | null
  cook_name: string | null
}

export interface FamilyMember { id: string; name: string }

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export const UUID_RE = /^[0-9a-f-]{36}$/i

export const isParent = (role: string | undefined) => role === 'admin' || role === 'partner_admin'

/** YYYY-MM-DD of the Sunday starting the week containing `d` (local date). */
export function weekStartSunday(d: Date): string {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay())
  return toISODate(s)
}

export function toISODate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Parse YYYY-MM-DD as a local date (avoids the UTC shift of new Date(str)). */
export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso: string, n: number): string {
  const d = parseISODate(iso)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}
