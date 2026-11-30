-- 037: "Referral", "Both" and "Documents" in Tamil: the tabs of the Guarantor /
-- Referral details popup, its Type column and the New Loan relationship badge.
-- Same sheet and keys as frontend/src/i18n/motolendTamil.js.

INSERT INTO translations (sheet, english, tamil) VALUES
  ('MotoLend_Missing_Tamil_Translations.docx', 'Referral', 'பரிந்துரை'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Both', 'இரண்டும்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Documents', 'ஆவணங்கள்')
ON CONFLICT (sheet, english) DO UPDATE SET tamil = EXCLUDED.tamil, updated_at = now();
