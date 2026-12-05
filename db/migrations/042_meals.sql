-- Everyday Living > Meals: a shared family meal planner. A meal IS its recipe (one
-- record). Household data (not per-user) except ratings and favorites, which are one
-- row per person per meal. Everyone may write; only parents delete meals (API rule).
CREATE TABLE meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  description TEXT,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  cook_time TEXT NOT NULL CHECK (cook_time IN ('fast', 'average', 'long')),
  meal_types TEXT[] NOT NULL CHECK (
    cardinality(meal_types) > 0 AND meal_types <@ ARRAY['breakfast', 'lunch', 'dinner']::text[]
  ),
  kid_friendly BOOLEAN NOT NULL DEFAULT FALSE,
  ingredients TEXT[] NOT NULL DEFAULT '{}',
  steps TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE meal_ratings (
  meal_id UUID NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stars SMALLINT NOT NULL CHECK (stars BETWEEN 1 AND 5),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (meal_id, user_id)
);

CREATE TABLE meal_favorites (
  meal_id UUID NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (meal_id, user_id)
);

-- One meal per (day, slot). cook_user_id is "who's cooking" (used for dinner).
CREATE TABLE meal_plan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day DATE NOT NULL,
  slot TEXT NOT NULL CHECK (slot IN ('breakfast', 'lunch', 'dinner')),
  meal_id UUID NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
  cook_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (day, slot)
);

-- Weekly grocery checklist (week_start = the Sunday). meal_id NULL = extra item added by
-- hand. Lines from planned meals are synced in on read; the unique key keeps that idempotent.
CREATE TABLE grocery_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  week_start DATE NOT NULL,
  meal_id UUID REFERENCES meals(id) ON DELETE CASCADE,
  text TEXT NOT NULL CHECK (length(trim(text)) > 0),
  checked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE NULLS NOT DISTINCT (week_start, meal_id, text)
);
CREATE INDEX grocery_items_week_idx ON grocery_items (week_start);
