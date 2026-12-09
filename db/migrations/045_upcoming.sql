-- Ledger › Upcoming: household list of expected transactions (shared; parents write).
-- "Move to ledger" turns rows into transactions in the admin's ledger and deletes them here.
CREATE TABLE IF NOT EXISTS upcoming_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  budget_account TEXT CHECK (budget_account IN ('bank', 'chase_cc', 'boa_cc')),
  expected_date DATE NOT NULL,
  -- Signed like transactions.amount: expenses negative, income positive.
  amount NUMERIC(14, 2) NOT NULL,
  notes TEXT,
  -- Manual (drag) order; NULL rows follow, by expected_date.
  sort_order INT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS upcoming_transactions_order ON upcoming_transactions (sort_order, expected_date);
