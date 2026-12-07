-- Lock a planned meal so "Randomize week" leaves it alone (shared; anyone can toggle).
ALTER TABLE meal_plan ADD COLUMN IF NOT EXISTS locked BOOLEAN NOT NULL DEFAULT FALSE;
