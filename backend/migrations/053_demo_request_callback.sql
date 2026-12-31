-- 053: leads from the nidhipay.app form ask our team to call. They get no
-- verification email, so the dashboard must not show them as "not verified".
ALTER TABLE demo_requests ADD COLUMN IF NOT EXISTS callback_only BOOLEAN NOT NULL DEFAULT false;
