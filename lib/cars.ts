import { z } from 'zod'

const text = z.string().trim().max(200).nullable().optional().transform((v) => (v ? v : null))
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().or(z.literal('').transform(() => null))

export const carSchema = z.object({
  name: z.string().trim().min(1).max(80),
  year: z.number().int().min(1900).max(2100).nullable().optional(),
  make: text, model: text, trim: text, color: text,
  vin: text, license_plate: text, plate_state: text,
  tire_size: text, tire_pressure: text, oil_type: text, oil_capacity: text,
  wiper_driver: text, wiper_passenger: text,
  purchase_date: date,
  purchase_price: z.number().nonnegative().nullable().optional(),
  mileage: z.number().int().nonnegative().nullable().optional(),
  insurance_policy: text,
  registration_renewal: date,
  notes: z.string().max(5000).nullable().optional(),
})
export type CarInput = z.infer<typeof carSchema>

export interface Car {
  id: string
  name: string
  year: number | null
  make: string | null
  model: string | null
  trim: string | null
  color: string | null
  vin: string | null
  license_plate: string | null
  plate_state: string | null
  tire_size: string | null
  tire_pressure: string | null
  oil_type: string | null
  oil_capacity: string | null
  wiper_driver: string | null
  wiper_passenger: string | null
  purchase_date: string | null
  purchase_price: string | null
  mileage: number | null
  insurance_policy: string | null
  registration_renewal: string | null
  notes: string | null
  has_photo: boolean
  photo_version: string | null
  archived_at: string | null
}

/** Column list for SELECTs (never the photo bytes). */
export const CAR_COLUMNS = `id, name, year, make, model, trim, color, vin, license_plate, plate_state,
  tire_size, tire_pressure, oil_type, oil_capacity, wiper_driver, wiper_passenger,
  to_char(purchase_date, 'YYYY-MM-DD') AS purchase_date, purchase_price, mileage, insurance_policy,
  to_char(registration_renewal, 'YYYY-MM-DD') AS registration_renewal, notes,
  photo IS NOT NULL AS has_photo, extract(epoch FROM photo_updated_at)::bigint::text AS photo_version,
  archived_at`

/** Ordered field list for inserts/updates (matches carSchema keys). */
export const CAR_FIELDS = [
  'name', 'year', 'make', 'model', 'trim', 'color', 'vin', 'license_plate', 'plate_state',
  'tire_size', 'tire_pressure', 'oil_type', 'oil_capacity', 'wiper_driver', 'wiper_passenger',
  'purchase_date', 'purchase_price', 'mileage', 'insurance_policy', 'registration_renewal', 'notes',
] as const

export const carTitle = (c: Pick<Car, 'year' | 'make' | 'model' | 'name'>) =>
  [c.year, c.make, c.model].filter(Boolean).join(' ') || c.name

export const carPhotoUrl = (c: Pick<Car, 'id' | 'photo_version'>) =>
  `/api/cars/${c.id}/photo?v=${c.photo_version ?? '0'}`

export const MAX_PHOTO_BYTES = 3 * 1024 * 1024
