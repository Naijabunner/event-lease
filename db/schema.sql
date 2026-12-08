-- Event check-in schema (Neon / Postgres). Safe to run more than once.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS staff (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  code          TEXT NOT NULL UNIQUE,
  guest_limit   INT  NOT NULL DEFAULT 2 CHECK (guest_limit >= 0),
  guest_counter INT  NOT NULL DEFAULT 0,   -- only ever goes up: guest codes are never reissued
  checked_in    BOOLEAN NOT NULL DEFAULT FALSE,
  checked_in_at TIMESTAMPTZ,
  checked_in_by TEXT,
  -- Hyphens are reserved for guest suffixes (OAT-01), so staff codes cannot contain them.
  CONSTRAINT staff_code_format CHECK (code ~ '^[A-Z0-9]+$')
);

CREATE TABLE IF NOT EXISTS guests (
  id            SERIAL PRIMARY KEY,
  staff_id      INT  NOT NULL REFERENCES staff(id),
  code          TEXT NOT NULL UNIQUE,      -- final safety net against duplicate codes
  name          TEXT NOT NULL,
  phone         TEXT,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','removed')),
  checked_in    BOOLEAN NOT NULL DEFAULT FALSE,
  checked_in_at TIMESTAMPTZ,
  checked_in_by TEXT,
  created_by    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id          SERIAL PRIMARY KEY,
  action      TEXT NOT NULL,
  target_code TEXT,
  operator    TEXT NOT NULL,
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Single-row table for event-wide settings controlled by admins.
CREATE TABLE IF NOT EXISTS settings (
  id                   INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  default_guest_limit  INT NOT NULL DEFAULT 2 CHECK (default_guest_limit >= 0),
  guest_changes_locked BOOLEAN NOT NULL DEFAULT FALSE  -- when true, only admins can add/remove guests
);
INSERT INTO settings (id) VALUES (1) ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS staff_name_trgm  ON staff  USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS staff_code_trgm  ON staff  USING gin (code gin_trgm_ops);
CREATE INDEX IF NOT EXISTS guests_name_trgm ON guests USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS guests_code_trgm ON guests USING gin (code gin_trgm_ops);
CREATE INDEX IF NOT EXISTS guests_staff_idx ON guests (staff_id);
CREATE INDEX IF NOT EXISTS audit_created_idx ON audit_log (created_at DESC);

-- ---------------------------------------------------------------------------
-- v2: self-service tickets + children (additive; safe on existing databases)
-- ---------------------------------------------------------------------------
-- Private ticket link per staff member (/t/<token>). 128 random bits from gen_random_uuid().
-- A volatile default gives every existing row its own value when the column is added.
ALTER TABLE staff ADD COLUMN IF NOT EXISTS access_token TEXT NOT NULL UNIQUE
  DEFAULT replace(gen_random_uuid()::text, '-', '');
-- Children get their own never-reused series: OAT-C01, OAT-C02, … (no cap).
ALTER TABLE staff ADD COLUMN IF NOT EXISTS child_counter INT NOT NULL DEFAULT 0;

ALTER TABLE guests ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'guest'
  CHECK (kind IN ('guest', 'child'));
-- Children must be under 16 (age required for children; enforced in the API).
ALTER TABLE guests ADD COLUMN IF NOT EXISTS age INT CHECK (age BETWEEN 0 AND 15);
-- Shareable ticket link per guest/child (/ticket/<token>).
ALTER TABLE guests ADD COLUMN IF NOT EXISTS access_token TEXT NOT NULL UNIQUE
  DEFAULT replace(gen_random_uuid()::text, '-', '');

-- v3: departments are no longer used.
ALTER TABLE staff DROP COLUMN IF EXISTS department;
