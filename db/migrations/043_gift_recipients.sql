-- Christmas tab "Gift For": who each XMAS transaction is for (multi-select pills with
-- a per-name color), plus per-person "eye" blur of a row's description/amount. A viewer
-- whose profile first name matches one of a row's recipients always sees it blurred
-- (enforced by the API; transaction_blurs only stores voluntary toggles).
CREATE TABLE gift_recipients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  color TEXT NOT NULL CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX gift_recipients_name_key ON gift_recipients (lower(name));

CREATE TABLE transaction_gift_recipients (
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES gift_recipients(id) ON DELETE CASCADE,
  PRIMARY KEY (transaction_id, recipient_id)
);
CREATE INDEX transaction_gift_recipients_recipient_idx ON transaction_gift_recipients (recipient_id);

CREATE TABLE transaction_blurs (
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (transaction_id, user_id)
);

INSERT INTO gift_recipients (name, color, sort_order) VALUES
  ('Peter', '#B91C1C', 1),
  ('Melissa', '#BE185D', 2),
  ('Lennox', '#15803D', 3),
  ('Tanner', '#1D4ED8', 4),
  ('Stella', '#F9A8D4', 5),
  ('Pets', '#A16207', 6),
  ('Grammy', '#FCD34D', 7),
  ('Papa', '#0F766E', 8),
  ('Tardif Grandparents', '#7C3AED', 9),
  ('Weil Cousin', '#86EFAC', 10),
  ('Tardif Cousin', '#93C5FD', 11)
ON CONFLICT DO NOTHING;
