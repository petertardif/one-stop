-- 047_wishlists.sql
-- Christmas › Wishlist: household-shared wish lists, one Christmas year each, with an
-- optional owner (a Gift For name). Items are capped at 20 per list (API-enforced).
-- Purchased status is hidden from the list's owner by the API (owner = viewer whose
-- profile first name matches the owner's Gift For name, same rule as the gift blur).

CREATE TABLE wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  owner_recipient_id UUID REFERENCES gift_recipients(id) ON DELETE SET NULL,
  year INT NOT NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX wishlists_year_idx ON wishlists (year);

CREATE TABLE wishlist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wishlist_id UUID NOT NULL REFERENCES wishlists(id) ON DELETE CASCADE,
  description TEXT NOT NULL CHECK (length(trim(description)) > 0),
  price NUMERIC(14, 2) CHECK (price IS NULL OR price >= 0),
  url TEXT,
  purchased BOOLEAN NOT NULL DEFAULT FALSE,
  purchased_by UUID REFERENCES users(id) ON DELETE SET NULL,
  purchased_at TIMESTAMPTZ,
  sort_order INT NOT NULL DEFAULT 0,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX wishlist_items_list_idx ON wishlist_items (wishlist_id, sort_order);
