-- 033: "Overdue" reads "காலக்கெடு கடந்தது" in Tamil, on its own and with a count
-- ("1 Overdue", "3+ Overdue"). Longer phrases (Overdue Amount, Overdue
-- Collection, ...) keep their own wording. Same sheet and keys as
-- frontend/src/i18n/motolendTamil.js.

INSERT INTO translations (sheet, english, tamil) VALUES
  ('MotoLend_Missing_Tamil_Translations.docx', 'Overdue', 'காலக்கெடு கடந்தது'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'OVERDUE', 'காலக்கெடு கடந்தது'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'overdue', 'காலக்கெடு கடந்தது'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${n} Overdue', '${n} காலக்கெடு கடந்தது'),
  ('MotoLend_Missing_Tamil_Translations.docx', '3+ Overdue', '3+ காலக்கெடு கடந்தது'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Overdue (${n})', 'காலக்கெடு கடந்தது (${n})'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Overdue Loans', 'காலக்கெடு கடந்தது')
ON CONFLICT (sheet, english) DO UPDATE SET tamil = EXCLUDED.tamil, updated_at = now();
