import { Coffee, Hourglass, Sandwich, Timer, UtensilsCrossed, Zap, type LucideIcon } from 'lucide-react'
import { COOK_TIME_META, DIFFICULTY_LABEL, SLOT_META, type CookTime, type Difficulty, type Slot } from '@/lib/meals'

export const SLOT_ICON: Record<Slot, LucideIcon> = { breakfast: Coffee, lunch: Sandwich, dinner: UtensilsCrossed }
export const COOK_TIME_ICON: Record<CookTime, LucideIcon> = { fast: Zap, average: Timer, long: Hourglass }

export const SlotIcon = ({ slot, size = 14 }: { slot: Slot; size?: number }) => {
  const Icon = SLOT_ICON[slot]
  return <Icon size={size} />
}

/** Slot icon + label, e.g. for picker titles and toggles. */
export const SlotLabel = ({ slot }: { slot: Slot }) => {
  const Icon = SLOT_ICON[slot]
  return <span className="meal-icon-label"><Icon size={14} /> {SLOT_META[slot].label}</span>
}

export const SlotChip = ({ slot }: { slot: Slot }) => {
  const Icon = SLOT_ICON[slot]
  return <span className={`meal-chip meal-chip--${slot}`}><Icon size={12} /> {SLOT_META[slot].label}</span>
}

const DIFFICULTY_BADGE: Record<Difficulty, string> = { easy: 'buy', medium: 'watch', hard: 'sell' }
export const DifficultyPill = ({ d }: { d: Difficulty }) => (
  <span className={`status-badge status-badge--${DIFFICULTY_BADGE[d]}`}>{DIFFICULTY_LABEL[d]}</span>
)

export const CookTimeTag = ({ t }: { t: CookTime }) => {
  const Icon = COOK_TIME_ICON[t]
  return <span className="meal-time meal-icon-label"><Icon size={14} /> {COOK_TIME_META[t].label}</span>
}
