// A UPI, Bank Transfer or Cheque payment must say which payment it was; Cash
// has none. Checked wherever money is collected from or settled with a customer
// (EMI, penalty, midway closure, vehicle sale settlement). Keep the messages in
// step with the web screens and the mobile app.

export const paymentReferenceError = (mode, reference) => {
  if (String(reference ?? "").trim()) return "";
  const m = String(mode ?? "").trim().toLowerCase();
  if (m === "upi") return "Enter the UPI transaction ID.";
  if (m === "bank transfer" || m === "bank") return "Enter the bank transaction ID (UTR).";
  if (m === "cheque") return "Enter the cheque number.";
  return "";
};

// Throws a 400 the API returns as { error }.
export const assertPaymentReference = (mode, reference) => {
  const message = paymentReferenceError(mode, reference);
  if (message) throw Object.assign(new Error(message), { statusCode: 400 });
};
