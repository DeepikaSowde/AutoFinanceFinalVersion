-- 051: the extra answers from the nidhipay.app "Book a free demo" form
-- (preferred date and time, how they manage finance today, business type,
-- how they heard about NidhiPay, their message). Empty for older leads.

ALTER TABLE demo_requests ADD COLUMN IF NOT EXISTS details JSONB NOT NULL DEFAULT '{}';
