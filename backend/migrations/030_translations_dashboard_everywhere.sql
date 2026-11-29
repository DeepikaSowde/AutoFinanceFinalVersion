-- 030: "Dashboard" reads "முகப்புப்பலகை" everywhere in Tamil (as the sidebar
-- does since 024): the two dashboard titles / tabs and the other labels that
-- use the word. These override the "டாஷ்போர்டு" rows of the workbook sheets.
-- Same sheet and keys as frontend/src/i18n/motolendTamil.js.

INSERT INTO translations (sheet, english, tamil) VALUES
  ('MotoLend_Missing_Tamil_Translations.docx', 'Financial Dashboard', 'நிதி முகப்புப்பலகை'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Operational Dashboard', 'செயல்பாட்டு முகப்புப்பலகை'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Dashboard Panel', 'முகப்புப்பலகை'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Return to Dashboard', 'முகப்புப்பலகைக்குத் திரும்பு'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Transaction recorded and synchronized across Ledger, Loan, and Dashboard', 'பரிவர்த்தனை பதிவு செய்யப்பட்டு, கணக்குப் பேரேடு, கடன் மற்றும் முகப்புப்பலகையில் புதுப்பிக்கப்பட்டது')
ON CONFLICT (sheet, english) DO UPDATE SET tamil = EXCLUDED.tamil, updated_at = now();
