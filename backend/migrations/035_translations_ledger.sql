-- 035: the Ledger in Tamil: the transaction type badges, and the description
-- lines ("Name – Vehicle Sale", "Loan ID: … · Loan Amount: …") built from the
-- Tamil already used for those phrases. Same sheet and keys as
-- frontend/src/i18n/motolendTamil.js.

INSERT INTO translations (sheet, english, tamil) VALUES
  ('MotoLend_Missing_Tamil_Translations.docx', 'SOLD', 'விற்பனை'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'COLLECTION', 'வசூல்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'INCOME', 'வரவு'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'LOAN', 'கடன்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'EXPENSE', 'செலவு'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'INVESTOR', 'முதலீட்டாளர்'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Vehicle Sale', '${name} – வாகன விற்பனை'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – EMI Collection', '${name} – தவணை வசூல்'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Document Charge', '${name} – ஆவணக் கட்டணம்'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Investor Withdrawal', '${name} – முதலீட்டாளர் பணம் எடுத்தல்'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Opening Balance', '${name} – தொடக்க இருப்பு'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Referral Commission', '${name} – பரிந்துரைக் கமிஷன்'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Vehicle Expense', '${name} – வாகனச் செலவு'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Chit Investment', '${name} – சீட்டு முதலீடு'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Other Income', '${name} – பிற வரவு'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Investor Capital', '${name} – முதலீட்டாளர் மூலதனம்'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Service Income', '${name} – சேவை வரவு'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Commission', '${name} – கமிஷன்'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Rent', '${name} – வாடகை'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Salary', '${name} – சம்பளம்'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Electricity', '${name} – மின்சாரக் கட்டணம்'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Fuel', '${name} – எரிபொருள்'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Maintenance', '${name} – பராமரிப்புச் செலவு'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Office Expense', '${name} – அலுவலகச் செலவு'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${name} – Travel', '${name} – பயணச் செலவு'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Loan ID: ${id} · Loan Amount: ₹${amount}', 'கடன் எண்: ${id} · கடன் தொகை: ₹${amount}'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Loan ID: ${id} · Collection Amount: ₹${amount}', 'கடன் எண்: ${id} · வசூலிக்கப்பட்ட தொகை: ₹${amount}'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Loan ID: ${id} · ${rest}', 'கடன் எண்: ${id} · ${rest}'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${reg} · Loan ID: ${id} · Sold for ₹${price}', '${reg} · கடன் எண்: ${id} · Sold for ₹${price}'),
  ('MotoLend_Missing_Tamil_Translations.docx', '${reg} · Loan ID: ${id} · Sold for ₹${price} less ₹${costs} costs', '${reg} · கடன் எண்: ${id} · Sold for ₹${price} less ₹${costs} costs'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Showing ${from} to ${to} of ${total} results', 'காட்டப்படுகின்றன ${from} – ${to} மொத்தத்தில் ${total} முடிவுகள்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Showing 0 results', 'காட்டப்படுகின்றன 0 முடிவுகள்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Page', 'பக்கம்'),
  ('MotoLend_Missing_Tamil_Translations.docx', 'Income [ledger]', 'வரவு')
ON CONFLICT (sheet, english) DO UPDATE SET tamil = EXCLUDED.tamil, updated_at = now();
