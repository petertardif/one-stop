'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, X, ZoomIn } from 'lucide-react'
import { PhotoUpload } from './useCars'

/** Card photo shape (matches .car-card__photo aspect-ratio). */
const ASPECT = 16 / 10
const OUT_W = 1280
const OUT_H = Math.round(OUT_W / ASPECT)

interface View { x: number; y: number; zoom: number }

/**
 * Drag-and-zoom cropper locked to the car card's 16:10 frame. The image always
 * covers the frame (no gaps), so the saved photo fills every card undistorted.
 */
export function PhotoCropper({ src, onDone, onCancel }: {
  src: string
  onDone: (photo: PhotoUpload) => void
  onCancel: () => void
}) {
  const frameRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null)
  const [frameW, setFrameW] = useState(0)
  const [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 })
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null)

  const frameH = frameW / ASPECT
  const base = nat && frameW ? Math.max(frameW / nat.w, frameH / nat.h) : 1
  const scale = base * view.zoom

  // Keep the image covering the frame.
  const clamp = useCallback((v: View): View => {
    if (!nat) return v
    const s = base * v.zoom
    const minX = frameW - nat.w * s
    const minY = frameH - nat.h * s
    return { zoom: v.zoom, x: Math.min(0, Math.max(minX, v.x)), y: Math.min(0, Math.max(minY, v.y)) }
  }, [nat, base, frameW, frameH])

  useLayoutEffect(() => {
    const el = frameRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setFrameW(el.clientWidth))
    ro.observe(el)
    setFrameW(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  // Center the image once its size and the frame are known.
  useEffect(() => {
    if (!nat || !frameW) return
    const s = Math.max(frameW / nat.w, frameH / nat.h)
    setView({ zoom: 1, x: (frameW - nat.w * s) / 2, y: (frameH - nat.h * s) / 2 })
  }, [nat, frameW, frameH])

  // Position via CSS custom properties (no inline styles).
  useLayoutEffect(() => {
    const img = imgRef.current
    if (!img || !nat) return
    img.style.setProperty('--crop-x', `${view.x}px`)
    img.style.setProperty('--crop-y', `${view.y}px`)
    img.style.setProperty('--crop-w', `${nat.w * scale}px`)
    img.style.setProperty('--crop-h', `${nat.h * scale}px`)
  }, [view, scale, nat])

  const setZoom = (zoom: number) => {
    // Zoom around the frame center.
    const cx = frameW / 2, cy = frameH / 2
    const k = zoom / view.zoom
    setView(clamp({ zoom, x: cx - (cx - view.x) * k, y: cy - (cy - view.y) * k }))
  }

  const finish = () => {
    const img = imgRef.current
    if (!img || !nat) return
    const canvas = document.createElement('canvas')
    canvas.width = OUT_W
    canvas.height = OUT_H
    canvas.getContext('2d')?.drawImage(img, -view.x / scale, -view.y / scale, frameW / scale, frameH / scale, 0, 0, OUT_W, OUT_H)
    const url = canvas.toDataURL('image/jpeg', 0.88)
    onDone({ mime: 'image/jpeg', data: url.slice(url.indexOf(',') + 1) })
  }

  return (
    <div className="photo-cropper">
      <div ref={frameRef} className="photo-cropper__frame"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { px: e.clientX, py: e.clientY, x: view.x, y: view.y }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (d) setView(clamp({ zoom: view.zoom, x: d.x + e.clientX - d.px, y: d.y + e.clientY - d.py }))
        }}
        onPointerUp={() => { drag.current = null }}
        onPointerCancel={() => { drag.current = null }}
        onWheel={(e) => setZoom(Math.min(4, Math.max(1, view.zoom - e.deltaY * 0.002)))}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- local blob/data URL, drawn to canvas */}
        <img ref={imgRef} src={src} alt="" draggable={false} crossOrigin="anonymous"
          className={`photo-cropper__img${nat ? '' : ' photo-cropper__img--loading'}`}
          onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
      </div>
      <div className="photo-cropper__controls">
        <ZoomIn size={14} />
        <input type="range" min={1} max={4} step={0.01} value={view.zoom} aria-label="Zoom"
          onChange={(e) => setZoom(Number(e.target.value))} />
        <button type="button" className="btn-secondary btn-sm" onClick={onCancel}><X size={14} /> Cancel</button>
        <button type="button" className="btn-primary btn-sm" onClick={finish} disabled={!nat}><Check size={14} /> Use photo</button>
      </div>
      <p className="car-photo-field__caption">Drag to position · scroll or slide to zoom</p>
    </div>
  )
}
