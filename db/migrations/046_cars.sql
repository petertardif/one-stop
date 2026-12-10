-- 046_cars.sql
-- Household cars for the /auto page: photo cards on top, a per-car details page
-- (/auto/cars/[id]). auto_services rows link by name (auto_services.car = cars.name);
-- renaming a car updates its service rows in the same transaction (API side).
-- Sold cars are archived (archived_at), never deleted. Photo stored inline (bytea,
-- resized client-side to ~1200px JPEG).

CREATE TABLE cars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  year INT,
  make TEXT,
  model TEXT,
  trim TEXT,
  color TEXT,
  vin TEXT,
  license_plate TEXT,
  plate_state TEXT,
  tire_size TEXT,
  tire_pressure TEXT,
  oil_type TEXT,
  oil_capacity TEXT,
  wiper_driver TEXT,
  wiper_passenger TEXT,
  purchase_date DATE,
  purchase_price NUMERIC(14, 2),
  mileage INT,
  insurance_policy TEXT,
  registration_renewal DATE,
  notes TEXT,
  photo BYTEA,
  photo_mime TEXT,
  photo_updated_at TIMESTAMPTZ,
  sort_order INT,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, name)
);

-- Seed one car per distinct name already in the service log.
INSERT INTO cars (user_id, name, make, model, sort_order)
SELECT s.user_id, s.car, split_part(s.car, ' ', 1),
       NULLIF(substr(s.car, length(split_part(s.car, ' ', 1)) + 2), ''),
       ROW_NUMBER() OVER (PARTITION BY s.user_id ORDER BY s.car)
FROM (SELECT DISTINCT user_id, car FROM auto_services) s
ON CONFLICT DO NOTHING;
