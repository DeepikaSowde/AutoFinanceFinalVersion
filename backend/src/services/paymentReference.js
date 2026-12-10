// A UPI or Bank Transfer payment must say which transaction it was; Cash has
// none. Checked where staff collect a payment (EMI and penalty). Keep the
// messages in step with the web Collection screen and the mobile app.

export const paymentReferenceError = (mode, reference) => {
  if (String(reference ?? "").trim()) return "";
  const m = String(mode ?? "").trim().toLowerCase();
  if (m === "upi") return "Enter the UPI transaction ID.";
  if (m === "bank transfer" || m === "bank") return "Enter the bank transaction ID (UTR).";
  return "";
};

// Throws a 400 the API returns as { error }.
export const assertPaymentReference = (mode, reference) => {
  const message = paymentReferenceError(mode, reference);
  if (message) throw Object.assign(new Error(message), { statusCode: 400 });
};
