-- 052: when a lead fills the demo form again, the sales dashboard shows it at
-- the top with how many times the form was sent.
ALTER TABLE demo_requests ADD COLUMN IF NOT EXISTS last_submitted_at TIMESTAMPTZ;
ALTER TABLE demo_requests ADD COLUMN IF NOT EXISTS submit_count INTEGER NOT NULL DEFAULT 1;

UPDATE demo_requests SET last_submitted_at = created_at WHERE last_submitted_at IS NULL;

ALTER TABLE demo_requests ALTER COLUMN last_submitted_at SET DEFAULT now();
ALTER TABLE demo_requests ALTER COLUMN last_submitted_at SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_demo_requests_last_submitted ON demo_requests (last_submitted_at DESC);
