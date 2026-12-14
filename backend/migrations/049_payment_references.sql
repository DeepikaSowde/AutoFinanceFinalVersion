-- 049: the UPI transaction ID / bank reference / cheque number of a payment
-- is kept with the chit transaction and the referral commission it was made for.
ALTER TABLE chit_transactions ADD COLUMN IF NOT EXISTS reference TEXT;
ALTER TABLE referral_commissions ADD COLUMN IF NOT EXISTS transaction_ref TEXT;
