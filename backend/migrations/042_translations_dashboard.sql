-- 042: the Dashboard wording that was still English in Tamil. Same sheet and
-- keys as frontend/src/i18n/motolendTamil.js.

INSERT INTO translations (sheet, english, tamil) VALUES
  ('MotoLend_Missing_Tamil_Translations.docx', 'First loan for a customer', 'ஒரு வாடிக்கையாளருக்கான முதல் கடன்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Additional loans for existing customers', 'ஏற்கனவே உள்ள வாடிக்கையாளர்களுக்கான கூடுதல் கடன்கள்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'No scheduled collections available.', 'திட்டமிடப்பட்ட வசூல்கள் எதுவும் இல்லை.'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'No loan data available.', 'கடன் விவரங்கள் எதுவும் இல்லை.'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${n} loans', '${n} கடன்கள்'),
  ('MotoLend_Missing_Tamil_Translations.docx', '1 loans', '1 கடன்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Late Penalty', 'தாமத அபராதம்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Shortfall Recovery', 'பற்றாக்குறைத் தொகை வசூல்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Customer Profit Payment', 'வாடிக்கையாளருக்கு லாபத் தொகை வழங்கல்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Apply', 'பயன்படுத்து'),
  ('MotoLend_Missing_Tamil_Translations.docx', '« Older years...', '« முந்தைய ஆண்டுகள்...'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Su', 'ஞா'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Mo', 'தி'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Tu', 'செ'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'We', 'பு'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Th', 'வி'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Fr', 'வெ'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Sa', 'ச'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Showing all time', 'அனைத்துக் காலமும் காட்டப்படுகிறது'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Select end date...', 'முடிவுத் தேதியைத் தேர்ந்தெடுக்கவும்...')
ON CONFLICT (sheet, english) DO UPDATE SET tamil = EXCLUDED.tamil, updated_at = now();
