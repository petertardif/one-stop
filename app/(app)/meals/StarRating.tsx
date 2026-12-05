'use client'

import { useState } from 'react'
import { Star } from 'lucide-react'

/** Five stars. Read-only shows a (fractional-rounded) value; interactive previews on hover. */
export function StarRating({
  value, onChange, size = 16, label,
}: { value: number | null; onChange?: (stars: number) => void; size?: number; label?: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const shown = hover ?? Math.round(value ?? 0)
  return (
    <span
      className={`star-rating${onChange ? ' star-rating--interactive' : ''}`}
      role={onChange ? 'radiogroup' : 'img'}
      aria-label={label ?? (value ? `${value} of 5 stars` : 'Not rated')}
      onMouseLeave={() => setHover(null)}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = <Star size={size} className={n <= shown ? 'star-rating__on' : 'star-rating__off'} />
        return onChange ? (
          <button
            key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`}
            onMouseEnter={() => setHover(n)} onFocus={() => setHover(n)} onBlur={() => setHover(null)}
            onClick={() => onChange(n)}
          >
            {icon}
          </button>
        ) : (
          <span key={n}>{icon}</span>
        )
      })}
    </span>
  )
}
