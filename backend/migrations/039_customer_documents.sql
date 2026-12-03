-- 039: customer documents (Aadhaar, PAN, driving licence, voter ID, others).
--
-- The file itself is kept in private object storage (STORAGE_*); only its
-- key and details are kept here. Never the file bytes, never a link.

CREATE TABLE IF NOT EXISTS customer_documents (
  pk           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id           TEXT UNIQUE NOT NULL,
  tenant_id    INTEGER NOT NULL REFERENCES tenants (id),
  customer_pk  INTEGER NOT NULL REFERENCES customers (pk) ON DELETE CASCADE,
  kind         TEXT NOT NULL CHECK (kind IN ('aadhaar', 'pan', 'drivingLicence', 'voterId', 'additional')),
  title        TEXT NOT NULL DEFAULT '',
  file_name    TEXT NOT NULL,
  file_type    TEXT NOT NULL,
  file_size    INTEGER NOT NULL,
  sha256       TEXT NOT NULL,
  file_key     TEXT NOT NULL,
  uploaded_by  TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS customer_documents_customer_idx ON customer_documents (customer_pk);

-- One current Aadhaar / PAN / licence / voter ID per customer; any number of others.
CREATE UNIQUE INDEX IF NOT EXISTS customer_documents_one_per_kind
  ON customer_documents (customer_pk, kind) WHERE kind <> 'additional';
