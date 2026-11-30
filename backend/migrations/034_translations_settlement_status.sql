-- 034: vehicle settlement labels in Tamil: "Partially Collected" and the
-- customer payment shown as "Paid". "Paid [settlement]" is used only where
-- the Vehicle screens mark that context, so "Paid" elsewhere (instalments,
-- expenses, commissions) keeps its wording. Same sheet and keys as
-- frontend/src/i18n/motolendTamil.js.

INSERT INTO translations (sheet, english, tamil) VALUES
  ('MotoLend_Missing_Tamil_Translations.docx', 'Partially Collected', 'பகுதி வசூல்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Partially Collected: ₹${amount}', 'பகுதி வசூல்: ₹${amount}'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Paid: ₹${amount}', 'வசூலிக்கப்பட்டது: ₹${amount}'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Paid [settlement]', 'வசூலிக்கப்பட்டது')
ON CONFLICT (sheet, english) DO UPDATE SET tamil = EXCLUDED.tamil, updated_at = now();
