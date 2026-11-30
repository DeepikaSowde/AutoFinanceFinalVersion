-- 036: "Add" and "Added Date" (also "Added on") in Tamil, for the Guarantor /
-- Referral page. The Add button keeps its own + icon. Same sheet and keys as
-- frontend/src/i18n/motolendTamil.js.

INSERT INTO translations (sheet, english, tamil) VALUES
  ('MotoLend_Missing_Tamil_Translations.docx', 'Add', 'சேர்க்க'),
  ('MotoLend_Missing_Tamil_Translations.docx', '+ Add', '+ சேர்க்க'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Added Date', 'சேர்க்கப்பட்ட தேதி'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Added on', 'சேர்க்கப்பட்ட தேதி')
ON CONFLICT (sheet, english) DO UPDATE SET tamil = EXCLUDED.tamil, updated_at = now();
