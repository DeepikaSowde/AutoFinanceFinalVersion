-- 050: demo leads from the public "Book a free demo" page (ads), and the
-- YazhSey sales team who follow them up. Not tenant data: these belong to
-- the product owner, like super_admins and tenants.

CREATE TABLE sales_users (
  id             SERIAL PRIMARY KEY,
  name           TEXT NOT NULL,
  email          TEXT NOT NULL UNIQUE,
  password_hash  TEXT NOT NULL,
  password_salt  TEXT NOT NULL,
  -- manager: can also add / disable sales users.
  role           TEXT NOT NULL DEFAULT 'sales' CHECK (role IN ('manager', 'sales')),
  is_active      BOOLEAN NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sales_sessions (
  token          TEXT PRIMARY KEY,
  sales_user_id  INTEGER NOT NULL REFERENCES sales_users (id) ON DELETE CASCADE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at     TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_sales_sessions_user ON sales_sessions (sales_user_id);

CREATE TABLE demo_requests (
  id                  SERIAL PRIMARY KEY,
  name                TEXT NOT NULL,
  company             TEXT NOT NULL,
  mobile              TEXT NOT NULL,
  email               TEXT NOT NULL,
  city                TEXT NOT NULL,
  vehicle_types       TEXT[] NOT NULL DEFAULT '{}',
  -- facebook / google / direct / other, plus the raw utm_* values.
  source              TEXT NOT NULL DEFAULT 'direct',
  utm                 JSONB NOT NULL DEFAULT '{}',
  status              TEXT NOT NULL DEFAULT 'new'
                      CHECK (status IN ('new', 'called', 'demo_given', 'follow_up', 'won', 'lost')),
  -- Email verification: only the SHA-256 of the link's token is stored.
  verify_token_hash   TEXT UNIQUE,
  verify_expires_at   TIMESTAMPTZ,
  verify_sent_at      TIMESTAMPTZ,
  verify_send_count   INTEGER NOT NULL DEFAULT 0,
  email_verified_at   TIMESTAMPTZ,
  -- The 30-day demo lender created after verification.
  tenant_id           INTEGER REFERENCES tenants (id) ON DELETE SET NULL,
  demo_username       TEXT,
  demo_created_at     TIMESTAMPTZ,
  demo_error          TEXT,
  assigned_to         INTEGER REFERENCES sales_users (id) ON DELETE SET NULL,
  next_follow_up      TIMESTAMPTZ,
  ip                  TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_demo_requests_email ON demo_requests (lower(email));
CREATE INDEX idx_demo_requests_created ON demo_requests (created_at DESC);
CREATE INDEX idx_demo_requests_status ON demo_requests (status);
CREATE INDEX idx_demo_requests_follow_up ON demo_requests (next_follow_up);

-- History shown on a lead: notes, status changes, verification, demo login.
CREATE TABLE demo_request_events (
  id               SERIAL PRIMARY KEY,
  demo_request_id  INTEGER NOT NULL REFERENCES demo_requests (id) ON DELETE CASCADE,
  sales_user_id    INTEGER REFERENCES sales_users (id) ON DELETE SET NULL,
  kind             TEXT NOT NULL,
  body             TEXT NOT NULL DEFAULT '',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_demo_request_events_request ON demo_request_events (demo_request_id, created_at DESC);
