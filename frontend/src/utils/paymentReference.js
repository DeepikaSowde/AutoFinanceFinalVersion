// A UPI, Bank Transfer or Cheque payment must say which payment it was; Cash
// has none. One rule for every screen that collects or records a payment. Keep
// in step with backend/src/services/paymentReference.js.

const kind = (mode) => {
  const m = String(mode ?? '').trim().toLowerCase()
  if (m === 'upi') return 'upi'
  if (m === 'bank transfer' || m === 'bank') return 'bank'
  if (m === 'cheque') return 'cheque'
  return ''
}

export const needsPaymentReference = (mode) => Boolean(kind(mode))

export const paymentReferenceLabel = (mode) =>
  ({ upi: 'UPI Transaction ID', bank: 'Bank Transaction ID / Reference Number', cheque: 'Cheque Number' })[kind(mode)] || ''

export const paymentReferencePlaceholder = (mode) =>
  ({ upi: 'Enter the UPI transaction ID', bank: 'Enter the bank transaction ID (UTR)', cheque: 'Enter the cheque number' })[kind(mode)] || ''

// → '' when fine, otherwise the message to show under the field.
// UPI: letters + digits, 12-35. Bank Transfer: letters + digits, 6-35.
// Cheque: exactly 6 digits. No fixed prefix is required.
const RULES = {
  upi: [/^[A-Za-z0-9]{12,35}$/, 'Enter the UPI transaction ID.', 'UPI transaction ID must be 12 to 35 letters or digits, with no spaces or special characters.'],
  bank: [/^[A-Za-z0-9]{6,35}$/, 'Enter the bank transaction ID (UTR).', 'Bank transaction ID must be 6 to 35 letters or digits, with no spaces or special characters.'],
  cheque: [/^[0-9]{6}$/, 'Enter the cheque number.', 'Cheque number must be exactly 6 digits.'],
}
export const paymentReferenceError = (mode, reference) => {
  const rule = RULES[kind(mode)]
  if (!rule) return ''
  const v = String(reference ?? '').trim()
  if (!v) return rule[1]
  return rule[0].test(v) ? '' : rule[2]
}

// What to send: the trimmed reference for a UPI / Bank / Cheque payment, else ''.
export const paymentReferenceValue = (mode, reference) =>
  needsPaymentReference(mode) ? String(reference ?? '').trim() : ''
