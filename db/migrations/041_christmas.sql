-- Christmas tab on Ledgers: per-transaction "Transferred from Savings?" tracker (no
-- balance impact) and an editable Christmas budget per calendar year. Remaining for a
-- year = budget + SUM(that year's XMAS amounts). A year with no row reads as $0.
ALTER TABLE transactions ADD COLUMN transferred_from_savings BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE christmas_budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  year INT NOT NULL CHECK (year BETWEEN 2000 AND 2100),
  amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, year)
);

INSERT INTO christmas_budgets (user_id, year, amount)
SELECT id, 2026, 2400.00 FROM users WHERE role = 'admin'
ON CONFLICT (user_id, year) DO NOTHING;
