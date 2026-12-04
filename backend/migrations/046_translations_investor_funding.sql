-- 046: Tamil for three investor-funding error messages.
-- Same sheet and keys as frontend/src/i18n/motolendTamil.js.

INSERT INTO translations (sheet, english, tamil) VALUES
  ('MotoLend_Missing_Tamil_Translations.docx', 'Loan amount must be greater than zero.', 'கடன் தொகை பூஜ்ஜியத்தை விட அதிகமாக இருக்க வேண்டும்.'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Loan identity is required for funding allocation.', 'நிதி ஒதுக்கீட்டிற்குக் கடன் எண் அவசியம்.'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'This loan already has an investor funding allocation.', 'இந்தக் கடனுக்கு ஏற்கனவே முதலீட்டாளர் நிதி ஒதுக்கப்பட்டுள்ளது.')
ON CONFLICT (sheet, english) DO UPDATE SET tamil = EXCLUDED.tamil, updated_at = now();
