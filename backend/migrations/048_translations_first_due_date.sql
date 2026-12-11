-- 048: Tamil for the First Due Date error message.
-- Same sheet and key as frontend/src/i18n/motolendTamil.js.

INSERT INTO translations (sheet, english, tamil) VALUES
  ('MotoLend_Missing_Tamil_Translations.docx', 'First Due Date cannot be earlier than Loan Date.', 'முதல் தவணைத் தேதி கடன் தேதிக்கு முன்னதாக இருக்கக்கூடாது.')
ON CONFLICT (sheet, english) DO UPDATE SET tamil = EXCLUDED.tamil, updated_at = now();
