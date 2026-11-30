-- 032: the "Confirm Collection" button also reads Tamil when it shows the
-- amount, e.g. "Confirm Collection (₹3,946)". The words alone are already
-- translated (017). Same sheet and key as frontend/src/i18n/motolendTamil.js.

INSERT INTO translations (sheet, english, tamil) VALUES
  ('MotoLend_Missing_Tamil_Translations.docx', 'Confirm Collection (₹${amount})', 'வசூலை உறுதிப்படுத்து (₹${amount})')
ON CONFLICT (sheet, english) DO UPDATE SET tamil = EXCLUDED.tamil, updated_at = now();
