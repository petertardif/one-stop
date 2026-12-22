'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Car, CarInput } from '@/lib/cars'

export interface CarService {
  id: string
  date: string
  description: string | null
  cost: string
  performed_by: string | null
}

async function json<T>(res: Response, fallback: string): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => null) as { error?: unknown } | null
    throw new Error(typeof body?.error === 'string' ? body.error : fallback)
  }
  return res.json() as Promise<T>
}

export function useCars() {
  return useQuery<{ cars: Car[] }>({
    queryKey: ['cars'],
    queryFn: async () => json(await fetch('/api/cars'), 'Failed to load cars'),
  })
}

export function useCar(id: string) {
  return useQuery<{ car: Car; services: CarService[] }>({
    queryKey: ['cars', id],
    queryFn: async () => json(await fetch(`/api/cars/${id}`), 'Failed to load car'),
  })
}

export interface PhotoUpload { mime: 'image/jpeg' | 'image/png' | 'image/webp'; data: string }

export interface DecodedVin {
  year: number | null
  make: string
  model: string | null
  trim: string | null
  specs: string | null
  photo: PhotoUpload | null
}

/** NHTSA VIN decode + Wikipedia stock photo (server-side). */
export function useDecodeVin() {
  return useMutation({
    mutationFn: async (vin: string) =>
      json<DecodedVin>(await fetch(`/api/cars/decode-vin?vin=${encodeURIComponent(vin)}`), "Couldn't decode that VIN"),
  })
}

/** Save a car (create or update), then upload/remove its photo if that changed. */
export function useSaveCar(onDone: () => void) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input, photo }: { id?: string; input: CarInput; photo?: PhotoUpload | null }) => {
      const res = await fetch(id ? `/api/cars/${id}` : '/api/cars', {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const saved = await json<{ id?: string }>(res, 'Failed to save car')
      const carId = id ?? saved.id
      if (carId && photo !== undefined) {
        const r = photo === null
          ? await fetch(`/api/cars/${carId}/photo`, { method: 'DELETE' })
          : await fetch(`/api/cars/${carId}/photo`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(photo),
          })
        await json(r, 'Car saved, but the photo failed to upload')
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cars'] })
      qc.invalidateQueries({ queryKey: ['auto'] })
      onDone()
    },
  })
}

export function useArchiveCar() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, archived }: { id: string; archived: boolean }) => {
      const res = await fetch(`/api/cars/${id}/archive`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived }),
      })
      await json(res, 'Failed to update car')
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cars'] }),
  })
}

/** Downscale a picked image to ≤1200px JPEG and return it base64-encoded. */
export async function resizePhoto(file: File): Promise<PhotoUpload> {
  const url = URL.createObjectURL(file)
  try {
    const img = new window.Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
    return { mime: 'image/jpeg', data: dataUrl.slice(dataUrl.indexOf(',') + 1) }
  } finally {
    URL.revokeObjectURL(url)
  }
}
