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
export const paymentReferenceError = (mode, reference) => {
  if (String(reference ?? '').trim()) return ''
  return { upi: 'Enter the UPI transaction ID.', bank: 'Enter the bank transaction ID (UTR).', cheque: 'Enter the cheque number.' }[kind(mode)] || ''
}

// What to send: the trimmed reference for a UPI / Bank / Cheque payment, else ''.
export const paymentReferenceValue = (mode, reference) =>
  needsPaymentReference(mode) ? String(reference ?? '').trim() : ''
