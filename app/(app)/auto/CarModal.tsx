'use client'

import { RefObject, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { Crop, ImagePlus, Trash2 } from 'lucide-react'
import { RecordModal, ModalField } from '@/components/RecordModal'
import { Car, CarInput, carPhotoUrl } from '@/lib/cars'
import { formatMoneyCents } from '@/lib/format'
import { PhotoUpload, useDecodeVin, useSaveCar } from './useCars'
import { PhotoCropper } from './PhotoCropper'

const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/

type TextKey = Exclude<keyof CarInput, 'year' | 'purchase_price' | 'mileage'>
type FormState = Record<TextKey | 'year' | 'purchase_price' | 'mileage', string>

const FIELDS: { key: keyof FormState; label: string; full?: boolean; type?: string; placeholder?: string }[] = [
  { key: 'name', label: 'Name (used in the service log)', full: true, placeholder: 'e.g. GMC Acadia' },
  { key: 'year', label: 'Year', type: 'number' },
  { key: 'make', label: 'Make' },
  { key: 'model', label: 'Model' },
  { key: 'trim', label: 'Trim' },
  { key: 'color', label: 'Color' },
  { key: 'license_plate', label: 'License plate' },
  { key: 'plate_state', label: 'Plate state' },
  { key: 'tire_size', label: 'Tire size', placeholder: 'e.g. 235/65R18' },
  { key: 'tire_pressure', label: 'Tire pressure', placeholder: 'e.g. 35 PSI' },
  { key: 'oil_type', label: 'Oil type', placeholder: 'e.g. 5W-30 synthetic' },
  { key: 'oil_capacity', label: 'Oil capacity', placeholder: 'e.g. 6 qt' },
  { key: 'wiper_driver', label: 'Wiper (driver)', placeholder: 'e.g. 26"' },
  { key: 'wiper_passenger', label: 'Wiper (passenger)', placeholder: 'e.g. 18"' },
  { key: 'purchase_date', label: 'Purchase date', type: 'date' },
  { key: 'purchase_price', label: 'Purchase price', type: 'money' },
  { key: 'mileage', label: 'Mileage', type: 'number' },
  { key: 'insurance_policy', label: 'Insurance policy #' },
  { key: 'registration_renewal', label: 'Registration renewal', type: 'date' },
]

const toForm = (c: Car | null): FormState => {
  const f = {} as FormState
  for (const { key } of FIELDS) {
    const v = c?.[key as keyof Car]
    f[key] = v == null ? '' : String(v)
  }
  f.notes = c?.notes ?? ''
  return f
}

const num = (s: string) => (s.trim() === '' ? null : Number(s))

const toInput = (f: FormState): CarInput => ({
  ...f,
  year: num(f.year),
  purchase_price: num(f.purchase_price),
  mileage: num(f.mileage),
  notes: f.notes || null,
})

/** Add / edit a car, including its photo. `car` null = new car. */
export function CarModal({ dialogRef, car, openKey }: {
  dialogRef: RefObject<HTMLDialogElement>
  car: Car | null
  /** Bumped each time the modal opens so the form resets. */
  openKey: number
}) {
  const [form, setForm] = useState<FormState>(() => toForm(car))
  const [photo, setPhoto] = useState<PhotoUpload | null | undefined>(undefined)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [isStock, setIsStock] = useState(false)
  /** Image being framed in the cropper (object/data URL), plus whether it's the stock photo. */
  const [crop, setCrop] = useState<{ src: string; stock: boolean } | null>(null)
  const save = useSaveCar(() => dialogRef.current?.close())
  const decode = useDecodeVin()
  const lastVin = useRef<string>('')

  useEffect(() => {
    setForm(toForm(car)); setPhoto(undefined); setPhotoError(null); setIsStock(false); closeCrop(); save.reset(); decode.reset()
    lastVin.current = car?.vin?.toUpperCase() ?? ''
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKey])

  const preview = photo
    ? `data:${photo.mime};base64,${photo.data}`
    : photo === undefined && car?.has_photo ? carPhotoUrl(car) : null

  function closeCrop() {
    setCrop((c) => { if (c?.src.startsWith('blob:')) URL.revokeObjectURL(c.src); return null })
  }

  // Every new photo goes through the 16:10 cropper so it fills the card exactly.
  const pick = (file: File | undefined) => {
    if (!file) return
    setPhotoError(null)
    closeCrop()
    setCrop({ src: URL.createObjectURL(file), stock: false })
  }

  // Auto-decode once a full VIN is typed: overwrite year/make/model/trim; fill the
  // name and notes only when blank; use the stock photo only if no photo exists or
  // was chosen (a stock photo may be replaced by a newer stock photo).
  const onVin = (raw: string) => {
    const vin = raw.toUpperCase().replace(/\s/g, '')
    setForm((f) => ({ ...f, vin }))
    if (!VIN_RE.test(vin) || vin === lastVin.current) return
    lastVin.current = vin
    decode.mutate(vin, {
      onSuccess: (d) => {
        setForm((f) => ({
          ...f,
          year: d.year != null ? String(d.year) : f.year,
          make: d.make ?? f.make,
          model: d.model ?? f.model,
          trim: d.trim ?? f.trim,
          name: f.name.trim() ? f.name : [d.make, d.model].filter(Boolean).join(' '),
          notes: f.notes.trim() ? f.notes : d.specs ?? '',
        }))
        const canUseStock = (photo === undefined && !car?.has_photo) || isStock
        if (d.photo && canUseStock) setCrop({ src: `data:${d.photo.mime};base64,${d.photo.data}`, stock: true })
      },
      onError: () => { lastVin.current = '' },
    })
  }

  return (
    <RecordModal
      dialogRef={dialogRef}
      title={car ? `Edit ${car.name}` : 'New car'}
      onSave={() => save.mutate({ id: car?.id, input: toInput(form), photo })}
      saving={save.isPending}
      canSave={form.name.trim() !== ''}
    >
      <ModalField label="VIN (auto-fills the car)" full>
        <input value={form.vin} maxLength={17} autoFocus placeholder="17-character VIN" spellCheck={false}
          onChange={(e) => onVin(e.target.value)} />
      </ModalField>
      {(decode.isPending || decode.isSuccess || decode.isError) && (
        <p className={`record-field--full car-vin-status${decode.isError ? ' negative' : ''}`}>
          {decode.isPending ? 'Decoding VIN…' : decode.isError ? decode.error.message : 'Filled from VIN ✓'}
        </p>
      )}
      <div className="record-field record-field--full car-photo-field">
        <span>Photo</span>
        {crop ? (
          <PhotoCropper src={crop.src}
            onCancel={closeCrop}
            onDone={(p) => { setPhoto(p); setIsStock(crop.stock); closeCrop() }} />
        ) : (
          <div className="car-photo-field__row">
            {preview && (
              <Image src={preview} alt="" width={160} height={100} unoptimized className="car-photo-field__preview" />
            )}
            <label className="btn-secondary btn-sm car-photo-field__pick">
              <ImagePlus size={14} /> {preview ? 'Replace photo' : 'Upload photo'}
              <input type="file" accept="image/*" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
            </label>
            {preview && (
              <button type="button" className="btn-secondary btn-sm" onClick={() => setCrop({ src: preview, stock: isStock })}>
                <Crop size={14} /> Adjust
              </button>
            )}
            {preview && (
              <button type="button" className="btn-secondary btn-sm" onClick={() => { setPhoto(null); setIsStock(false) }}>
                <Trash2 size={14} /> Remove
              </button>
            )}
          </div>
        )}
        {isStock && photo && <p className="car-photo-field__caption">Stock photo from Wikipedia — replace it anytime.</p>}
        {photoError && <p className="negative">{photoError}</p>}
      </div>
      {FIELDS.map(({ key, label, full, type, placeholder }) => (
        <ModalField key={key} label={label} full={full}>
          {type === 'money' ? (
            <input type="text" inputMode="numeric" value={form[key]} placeholder="0.00"
              onChange={(e) => setForm({ ...form, [key]: formatMoneyCents(e.target.value) })} />
          ) : (
            <input type={type ?? 'text'} value={form[key]} placeholder={placeholder}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
          )}
        </ModalField>
      ))}
      <ModalField label="Notes" full>
        <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      </ModalField>
      {save.error && <p className="negative record-field--full">{save.error.message}</p>}
    </RecordModal>
  )
}
