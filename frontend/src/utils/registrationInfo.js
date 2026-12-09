// New Loan -> Vehicle -> Registration & Identification and Insurance &
// Compliance: both must be complete before the Loan step. Keep in step with
// backend/src/services/registrationInfo.js.
//
//   Registration  RTO Location, Date of Registration (not in the future),
//                 Engine Number, Hypothecation; when it is Yes also the
//                 Existing Financier and NOC Status. The Chassis Number has
//                 its own rules (utils/chassis.js).
//   Insurance     Tax Expiry, Insurance Company, Policy Number, Insurance
//                 Expiry, Financier Endorsement.
//   Optional      NOC Document, Insurance Document, Remarks.
//
// Each field's value is '' when it is fine, otherwise the message to show.

const text = (value) => String(value ?? '').trim()

const isDate = (s) => {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m || +m[1] < 1950 || +m[1] > 2100) return false
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]
}

const chosen = (value, message) => (text(value) ? '' : message)
const yesNo = (value, message) => (['Yes', 'No'].includes(value) ? '' : message)

const dateError = (value, name) => {
  const s = text(value)
  if (!s) return `Please select the ${name}.`
  return isDate(s) ? '' : `Please enter a valid ${name}.`
}

// Tax and insurance that ran out before today cannot go on a new loan.
const expiryError = (value, label, today) => {
  const s = text(value)
  if (!today || !isDate(s) || s >= today) return ``
  return `${label} has expired (${s.slice(8)}-${s.slice(5, 7)}-${s.slice(0, 4)}). Enter a future expiry date.`
}

// Only the expired-date messages: these show as soon as a date is picked.
export const expiredDates = (vehicle = {}, { today } = {}) => ({
  taxExpiry: expiryError(vehicle.taxExpiry, 'Tax', today),
  insuranceExpiry: expiryError(vehicle.insuranceExpiry, 'Insurance', today),
})

// Engine and policy numbers: any format, with at least one letter or digit.
const numberError = (value, name) => {
  const s = text(value)
  if (!s) return `Please enter the ${name}.`
  return /[A-Za-z0-9]/.test(s) && s.length <= 50 ? '' : `Please enter a valid ${name}.`
}

// `today` = YYYY-MM-DD.
export const validateRegistration = (vehicle = {}, { today } = {}) => {
  const hypothecated = vehicle.hypothecation === 'Yes'
  const regDate = text(vehicle.regDate)
  return {
    rto: chosen(vehicle.rto, 'Please select the RTO / Registration Location.'),
    regDate:
      dateError(regDate, 'Date of Registration') ||
      (today && regDate > today ? "Date of Registration can't be in the future." : ''),
    engineNo: numberError(vehicle.engineNo, 'Engine Number'),
    hypothecation: yesNo(vehicle.hypothecation, 'Please choose Yes or No for Hypothecation.'),
    financier: hypothecated ? chosen(vehicle.financier, 'Please select the Existing Financier.') : '',
    nocStatus: hypothecated ? chosen(vehicle.nocStatus, 'Please select the NOC Status.') : '',
  }
}

// `today` = YYYY-MM-DD. The server does not refuse expired dates (old loans and imports keep working).
export const validateInsurance = (vehicle = {}, { today } = {}) => ({
  taxExpiry: dateError(vehicle.taxExpiry, 'Tax Expiry') || expiredDates(vehicle, { today }).taxExpiry,
  insuranceCompany: chosen(vehicle.insuranceCompany, 'Please select the Insurance Company.'),
  policyNo: numberError(vehicle.policyNo, 'Policy Number'),
  insuranceExpiry: dateError(vehicle.insuranceExpiry, 'Insurance Expiry') || expiredDates(vehicle, { today }).insuranceExpiry,
  financierEndorsement: yesNo(vehicle.financierEndorsement, 'Please choose Yes or No for Financier Endorsement.'),
})
