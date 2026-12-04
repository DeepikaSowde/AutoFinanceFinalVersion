-- 045: one Tamil term for Midway Closure on every screen.
-- Same sheet and keys as frontend/src/i18n/motolendTamil.js.

INSERT INTO translations (sheet, english, tamil) VALUES
  ('MotoLend_Missing_Tamil_Translations.docx', 'Midway Closure', 'இடைக்காலக் கடன் முடித்தல்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Midway Closed', 'இடைக்கால முடித்தல்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Settled (Midway Closed)', 'தீர்க்கப்பட்டது (இடைக்கால முடித்தல்)'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Loan is midway closed.', 'இந்தக் கடனுக்கு இடைக்காலக் கடன் முடித்தல் செய்யப்பட்டுள்ளது.'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'This loan is already midway closed', 'இந்தக் கடனுக்கு ஏற்கனவே இடைக்காலக் கடன் முடித்தல் செய்யப்பட்டுள்ளது'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Editing is disabled for midway-closed loans', 'இடைக்காலக் கடன் முடித்தல் செய்யப்பட்ட கடன்களைத் திருத்த முடியாது'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Associated loan has been closed or midway closed.', 'தொடர்புடைய கடன் முடிக்கப்பட்டுள்ளது அல்லது இடைக்காலக் கடன் முடித்தல் செய்யப்பட்டுள்ளது.'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Settled via Midway Closure (₹0 balance)', 'இடைக்காலக் கடன் முடித்தல் மூலம் தீர்க்கப்பட்டது (நிலுவை ₹0)'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'This loan is settled via Midway Closure. Genuine prior payments are preserved and future cancelled instalments are marked Midway Closed with ₹0 balance.', 'இந்தக் கடன் இடைக்காலக் கடன் முடித்தல் மூலம் தீர்க்கப்பட்டது. ஏற்கனவே செலுத்திய தொகைகள் அப்படியே இருக்கும்; ரத்தான வருங்காலத் தவணைகள் ₹0 நிலுவையுடன் ''இடைக்கால முடித்தல்'' எனக் குறிக்கப்படும்.'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Unable to complete Midway Closure. Please review the details and try again.', 'இடைக்காலக் கடன் முடித்தலை நிறைவு செய்ய முடியவில்லை. விவரங்களைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Midway closure has been executed for', 'இடைக்காலக் கடன் முடித்தல் செய்யப்பட்ட வாடிக்கையாளர்:'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Midway Loan Closure Settlement', 'இடைக்காலக் கடன் முடித்தல் தீர்வு'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Vehicle Inactive (Loan Midway Closed)', 'வாகனம் செயலற்றது (இடைக்காலக் கடன் முடித்தல்)'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Associated loan settled via midway closure', 'தொடர்புடைய கடன் இடைக்காலக் கடன் முடித்தல் மூலம் தீர்க்கப்பட்டது')
ON CONFLICT (sheet, english) DO UPDATE SET tamil = EXCLUDED.tamil, updated_at = now();
