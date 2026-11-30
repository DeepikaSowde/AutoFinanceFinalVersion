// src/services/registrationInfo.js
//
// Registration and Insurance Details required for a new vehicle (New Loan ->
// Vehicle). Keep in step with frontend/src/utils/registrationInfo.js. The
// Chassis Number has its own rules (chassis.js). NOC and insurance documents
// and Remarks are optional.

import { indiaToday } from "./applicationDate.js";

const text = (value) => String(value ?? "").trim();

const isDate = (s) => {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m || +m[1] < 1950 || +m[1] > 2100) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
};

const chosen = (value, message) => (text(value) ? "" : message);

const dateError = (value, name) => {
  const s = text(value);
  if (!s) return `Please select the ${name}.`;
  return isDate(s) ? "" : `Please enter a valid ${name}.`;
};

const numberError = (value, name) => {
  const s = text(value);
  if (!s) return `Please enter the ${name}.`;
  return /[A-Za-z0-9]/.test(s) && s.length <= 50 ? "" : `Please enter a valid ${name}.`;
};

// The first problem in the API's rc shape, or "" when complete.
export const registrationError = (rc = {}, today = indiaToday()) => {
  const regDate = text(rc.dateOfRegistration);
  // "None" is what an unfilled financier is saved as.
  const financier = text(rc.existingFinancier) === "None" ? "" : rc.existingFinancier;
  return (
    chosen(rc.location, "Please select the RTO / Registration Location.") ||
    dateError(regDate, "Date of Registration") ||
    (regDate > today ? "Date of Registration can't be in the future." : "") ||
    numberError(rc.engineNumber, "Engine Number") ||
    (typeof rc.hypothecation === "boolean" ? "" : "Please choose Yes or No for Hypothecation.") ||
    (rc.hypothecation
      ? chosen(financier, "Please select the Existing Financier.") ||
        chosen(rc.endorsement?.nocStatus, "Please select the NOC Status.")
      : "") ||
    dateError(rc.taxExpiry, "Tax Expiry") ||
    chosen(rc.insurance?.companyName, "Please select the Insurance Company.") ||
    numberError(rc.insurance?.policyNumber, "Policy Number") ||
    dateError(rc.insurance?.expiryDate, "Insurance Expiry") ||
    (typeof rc.endorsement?.enabled === "boolean" ? "" : "Please choose Yes or No for Financier Endorsement.")
  );
};

// Throws a 400 the API returns as { error }.
export const assertRegistrationDetails = (rc) => {
  const message = registrationError(rc);
  if (message) throw Object.assign(new Error(message), { statusCode: 400 });
};
