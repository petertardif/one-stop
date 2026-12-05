import { COOK_TIME_META, DIFFICULTY_LABEL, SLOT_META, type CookTime, type Difficulty, type Slot } from '@/lib/meals'

export const SlotChip = ({ slot }: { slot: Slot }) => (
  <span className={`meal-chip meal-chip--${slot}`}>{SLOT_META[slot].emoji} {SLOT_META[slot].label}</span>
)
export const DifficultyPill = ({ d }: { d: Difficulty }) => (
  <span className={`meal-pill meal-pill--${d}`}>{DIFFICULTY_LABEL[d]}</span>
)
export const CookTimeTag = ({ t }: { t: CookTime }) => (
  <span className="meal-time">{COOK_TIME_META[t].emoji} {COOK_TIME_META[t].label}</span>
)
