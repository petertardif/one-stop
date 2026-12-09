import { z } from 'zod'

const DATE = /^\d{4}-\d{2}-\d{2}$/

/** Add/edit payload. `amount` is signed (expense < 0), matching transactions.amount. */
export const upcomingSchema = z.object({
  description: z.string().trim().min(1, 'Description is required').max(500),
  category: z.string().trim().min(1, 'Category is required').max(100).transform((s) => s.toUpperCase()),
  type: z.enum(['income', 'expense']),
  budget_account: z.enum(['bank', 'chase_cc', 'boa_cc']).nullable(),
  expected_date: z.string().regex(DATE, 'Pick a date'),
  amount: z.number().refine((n) => n !== 0, 'Amount is required'),
  notes: z.string().max(2000).nullable(),
})
export type UpcomingInput = z.infer<typeof upcomingSchema>

export const idsSchema = z.object({ ids: z.array(z.string().uuid()).min(1) })

export interface UpcomingItem extends UpcomingInput {
  id: string
}

/** Parents (admin + partner_admin) write; everyone else views. */
export { isParent as canWriteUpcoming } from '@/lib/roles'
