// A UPI, Bank Transfer or Cheque payment must say which payment it was; Cash
// has none. Checked wherever money is collected from or settled with a customer
// (EMI, penalty, midway closure, vehicle sale settlement). Keep the messages in
// step with the web screens and the mobile app.

// UPI: letters + digits, 12-35. Bank Transfer: letters + digits, 6-35.
// Cheque: exactly 6 digits. No fixed prefix is required.
export const paymentReferenceError = (mode, reference) => {
  const m = String(mode ?? "").trim().toLowerCase();
  const v = String(reference ?? "").trim();
  if (m === "upi") {
    if (!v) return "Enter the UPI transaction ID.";
    return /^[A-Za-z0-9]{12,35}$/.test(v) ? "" : "UPI transaction ID must be 12 to 35 letters or digits, with no spaces or special characters.";
  }
  if (m === "bank transfer" || m === "bank") {
    if (!v) return "Enter the bank transaction ID (UTR).";
    return /^[A-Za-z0-9]{6,35}$/.test(v) ? "" : "Bank transaction ID must be 6 to 35 letters or digits, with no spaces or special characters.";
  }
  if (m === "cheque") {
    if (!v) return "Enter the cheque number.";
    return /^[0-9]{6}$/.test(v) ? "" : "Cheque number must be exactly 6 digits.";
  }
  return "";
};

// Throws a 400 the API returns as { error }.
export const assertPaymentReference = (mode, reference) => {
  const message = paymentReferenceError(mode, reference);
  if (message) throw Object.assign(new Error(message), { statusCode: 400 });
};
