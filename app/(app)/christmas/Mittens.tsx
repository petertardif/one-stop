import { useId } from 'react'

/**
 * One cartoon arm in a red sleeve + fur cuff ending in a red mitten whose thumb wraps
 * over the front of the paper. Drawn as the LEFT hand; the right hand is the same
 * SVG mirrored in CSS (.santa-mitten--right).
 */
function Mitten({ side }: { side: 'left' | 'right' }) {
  const uid = useId().replace(/:/g, '')
  const red = `red-${uid}`
  const fur = `fur-${uid}`
  return (
    <svg className={`santa-mitten santa-mitten--${side}`} viewBox="0 0 120 210" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={red} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F2484A" />
          <stop offset="0.55" stopColor="#E0242C" />
          <stop offset="1" stopColor="#B5161F" />
        </linearGradient>
        <linearGradient id={fur} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E4E7EC" />
        </linearGradient>
      </defs>
      {/* Sleeve rising from the bottom edge */}
      <path d="M22 210 L30 150 Q60 140 92 150 L104 210 Z" fill={`url(#${red})`} />
      <path d="M86 150 L104 210 L92 210 L78 152 Z" fill="#000" opacity="0.12" />
      {/* Mitten body */}
      <path
        d="M28 128 C14 96 16 52 34 30 C50 10 82 10 94 34 C104 54 104 98 96 128 Z"
        fill={`url(#${red})`}
      />
      <path d="M82 22 C98 36 102 80 96 126 L86 126 C92 88 90 50 76 26 Z" fill="#000" opacity="0.1" />
      <ellipse cx="44" cy="52" rx="9" ry="20" fill="#FFFFFF" opacity="0.32" transform="rotate(-14 44 52)" />
      {/* Fur cuff */}
      <rect x="14" y="118" width="94" height="38" rx="18" fill={`url(#${fur})`} />
      <rect x="14" y="140" width="94" height="16" rx="8" fill="#000" opacity="0.06" />
      {/* Thumb wrapping over the paper (inner side) */}
      <path
        d="M90 96 C104 78 122 72 118 92 C115 106 104 116 92 118 Z"
        fill={`url(#${red})`}
      />
      <ellipse cx="108" cy="88" rx="4" ry="7" fill="#FFFFFF" opacity="0.3" transform="rotate(30 108 88)" />
    </svg>
  )
}

/** Two mittens holding the bottom corners of a Santa's List card. */
export function Mittens() {
  return (
    <>
      <Mitten side="left" />
      <Mitten side="right" />
    </>
  )
}
