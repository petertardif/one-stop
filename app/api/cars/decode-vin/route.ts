import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { MAX_PHOTO_BYTES } from '@/lib/cars'
import { carsSession } from '../_shared'

const vinSchema = z.string().trim().toUpperCase().regex(/^[A-HJ-NPR-Z0-9]{17}$/, 'Enter a valid 17-character VIN')
const UA = { 'User-Agent': 'OneStop/1.0 (household app)' }
const PHOTO_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const
type PhotoMime = typeof PHOTO_MIMES[number]

const clean = (v: unknown) => (typeof v === 'string' && v.trim() && v.trim() !== 'Not Applicable' ? v.trim() : null)

/** "CHEVROLET" -> "Chevrolet"; short makes (GMC, BMW, KIA) stay upper-case. */
const titleMake = (m: string) => (m.length <= 3 ? m.toUpperCase()
  : m.toLowerCase().replace(/(^|[\s-])\w/g, (c) => c.toUpperCase()))

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(10_000), cache: 'no-store' })
  if (!res.ok) return null
  return res.json()
}

interface WikiSummary { originalimage?: { source?: string }; thumbnail?: { source?: string } }

async function wikiImageUrl(make: string, model: string): Promise<string | null> {
  const fromSummary = async (title: string) => {
    const s = await getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`)
      .catch(() => null) as WikiSummary | null
    // Ask Wikimedia for a ~1280px rendition (originals can be 4K+ and exceed the photo cap).
    const thumb = s?.thumbnail?.source
    if (thumb && /\/\d+px-/.test(thumb)) return thumb.replace(/\/\d+px-/, '/1280px-')
    return thumb ?? s?.originalimage?.source ?? null
  }
  const direct = await fromSummary(`${make} ${model}`)
  if (direct) return direct
  const search = await getJson(`https://en.wikipedia.org/w/rest.php/v1/search/title?q=${encodeURIComponent(`${make} ${model}`)}&limit=1`)
    .catch(() => null) as { pages?: { key?: string }[] } | null
  const key = search?.pages?.[0]?.key
  return key ? fromSummary(key) : null
}

async function downloadPhoto(url: string): Promise<{ mime: PhotoMime; data: string } | null> {
  try {
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(10_000), cache: 'no-store' })
    const mime = res.headers.get('content-type')?.split(';')[0].trim() as PhotoMime | undefined
    if (!res.ok || !mime || !PHOTO_MIMES.includes(mime)) return null
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length === 0 || buf.length > MAX_PHOTO_BYTES) return null
    return { mime, data: buf.toString('base64') }
  } catch {
    return null
  }
}

// GET /api/cars/decode-vin?vin= — NHTSA vPIC decode (year/make/model/trim + spec line)
// plus a Wikipedia stock photo for the model (null when none is found).
export async function GET(req: NextRequest) {
  const ctx = await carsSession()
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = vinSchema.safeParse(new URL(req.url).searchParams.get('vin') ?? '')
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  const vin = parsed.data

  const body = await getJson(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${vin}?format=json`)
    .catch(() => null) as { Results?: Record<string, unknown>[] } | null
  const r = body?.Results?.[0]
  if (!r) return NextResponse.json({ error: 'VIN service is unavailable — try again' }, { status: 502 })

  const rawMake = clean(r.Make)
  const errorCode = String(r.ErrorCode ?? '')
  if (!rawMake || (!errorCode.startsWith('0') && !clean(r.Model))) {
    return NextResponse.json({ error: "Couldn't decode that VIN" }, { status: 422 })
  }
  const make = titleMake(rawMake)
  const model = clean(r.Model)
  const yearNum = Number(clean(r.ModelYear))
  const disp = clean(r.DisplacementL)
  const specs = [
    clean(r.BodyClass),
    disp ? `${Number(disp).toFixed(1)}L` : null,
    clean(r.EngineCylinders) ? `${clean(r.EngineCylinders)}-cyl` : null,
    clean(r.FuelTypePrimary),
    clean(r.DriveType),
  ].filter(Boolean).join(' · ') || null

  const imgUrl = model ? await wikiImageUrl(make, model) : null
  const photo = imgUrl ? await downloadPhoto(imgUrl) : null

  return NextResponse.json({
    year: Number.isInteger(yearNum) && yearNum > 1900 ? yearNum : null,
    make,
    model,
    trim: clean(r.Trim) ?? clean(r.Series),
    specs,
    photo,
  })
}
