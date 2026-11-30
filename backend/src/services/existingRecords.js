// src/services/existingRecords.js
//
// Finding customers and vehicles that already exist, so New Loan can say so
// instead of silently creating duplicates or attaching a loan to the wrong
// person. All lookups stay within the signed-in tenant.
//
//   customer identity  = same mobile number, or same Aadhaar number
//   vehicle identity   = same registration number (spaces/hyphens ignored)

import { query } from "../db/connection.js";
import { currentTenantId } from "../db/tenantContext.js";
import { compactRegNo } from "./vehicleInfo.js";

const ENDED = "('Closed', 'Foreclosed', 'Midway Closed')";

// A customer's saved mobile number: its last 10 digits, so one saved with
// "+91" or spaces still matches.
const SAVED_MOBILE = "right(regexp_replace(COALESCE(c.personal->>'mobileNumber', ''), '\\D', '', 'g'), 10)";

// Customers with this mobile or Aadhaar (digits only compared). Mobile
// matches come first.
export const findCustomersByIdentity = async ({ mobile = "", aadhaar = "", exceptCustomerId = null, db = { query } } = {}) => {
  const mobileDigits = String(mobile || "").replace(/\D/g, "");
  const aadhaarDigits = String(aadhaar || "").replace(/\D/g, "");
  if (mobileDigits.length !== 10 && aadhaarDigits.length !== 12) return [];

  const result = await db.query(
    `SELECT c.id, c.personal->>'name' AS name,
            ${SAVED_MOBILE} AS mobile,
            regexp_replace(COALESCE(c.kyc->>'aadhaarNumber', ''), '\\D', '', 'g') AS aadhaar,
            (SELECT COUNT(*)::int FROM loans l WHERE l.customer_pk = c.pk AND l.status NOT IN ${ENDED}) AS active_loans
       FROM customers c
      WHERE c.tenant_id = $1
        AND ($4::text IS NULL OR c.id <> $4)
        AND (
          ($2 <> '' AND ${SAVED_MOBILE} = $2)
          OR ($3 <> '' AND regexp_replace(COALESCE(c.kyc->>'aadhaarNumber', ''), '\\D', '', 'g') = $3)
        )
      ORDER BY ($2 <> '' AND ${SAVED_MOBILE} = $2) DESC, c.pk`,
    [currentTenantId(), mobileDigits.length === 10 ? mobileDigits : "", aadhaarDigits.length === 12 ? aadhaarDigits : "", exceptCustomerId]
  );

  return result.rows.map((row) => ({
    customerId: row.id,
    name: row.name || "",
    matchedBy: mobileDigits.length === 10 && row.mobile === mobileDigits ? "mobile" : "aadhaar",
    activeLoans: row.active_loans,
  }));
};

export const existingCustomerMessage = (found) =>
  `An existing customer, ${found.name || "unnamed"} (${found.customerId}), already has this ${
    found.matchedBy === "mobile" ? "mobile number" : "Aadhaar number"
  }. Start a Re-Loan for them, or confirm this is a different customer.`;

// One mobile number belongs to one customer. Throws a 409 when another
// customer already has it; confirming "a different customer" does not
// override this. Give `db` the transaction that saves the number: a lock on
// the number then stops two saves at the same moment from both passing.
export const assertMobileNotRegistered = async (mobile, { db, exceptCustomerId = null } = {}) => {
  const digits = String(mobile || "").replace(/\D/g, "");
  if (digits.length !== 10) return;
  if (db) await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`${currentTenantId()}:mobile:${digits}`]);

  const [found] = await findCustomersByIdentity({ mobile: digits, exceptCustomerId, ...(db ? { db } : {}) });
  if (!found) return;

  const action = exceptCustomerId
    ? "Enter a different mobile number."
    : "Start a Re-Loan for them, or enter a different mobile number.";
  throw Object.assign(
    new Error(`This mobile number is already registered to ${found.name || "unnamed"} (${found.customerId}). ${action}`),
    { statusCode: 409, code: "EXISTING_CUSTOMER", existing: found }
  );
};

// Every vehicle of this tenant with this registration number, newest first,
// with its customer and whether it is still live (not sold, loan not ended).
export const findVehiclesByRegNo = async (regNo) => {
  const compact = compactRegNo(regNo);
  if (!compact) return [];
  const result = await query(
    `SELECT v.id AS vehicle_id, v.status, v.vehicle_type, v.subcategory, v.brand, v.model, v.variant, v.colour,
            v.manufacturing_year, v.fuel_type, v.vehicle_value, v.ownership_type,
            rc.registration_number, rc.chassis_number, rc.engine_number,
            rc.location, rc.date_of_registration, rc.hypothecation, rc.existing_financier,
            rc.tax_expiry, rc.insurance, rc.endorsement,
            c.id AS customer_id, c.personal->>'name' AS customer_name,
            (v.status <> 'SOLD' AND (
               NOT EXISTS (SELECT 1 FROM loans l WHERE l.vehicle_pk = v.pk)
               OR EXISTS (SELECT 1 FROM loans l WHERE l.vehicle_pk = v.pk AND l.status NOT IN ${ENDED})
            )) AS live
       FROM rc_details rc
       JOIN vehicles v ON v.pk = rc.vehicle_pk
       JOIN customers c ON c.pk = v.customer_pk
      WHERE c.tenant_id = $1
        AND UPPER(regexp_replace(rc.registration_number, '[\\s.-]', '', 'g')) = $2
      ORDER BY v.pk DESC`,
    [currentTenantId(), compact]
  );
  return result.rows.map((row) => ({
    vehicleId: row.vehicle_id,
    customerId: row.customer_id,
    customerName: row.customer_name || "",
    status: row.status,
    live: row.live,
    registrationNumber: row.registration_number,
    details: {
      type: row.vehicle_type || "",
      subcategory: row.subcategory || "",
      brand: row.brand || "",
      model: row.model || "",
      variant: row.variant || "",
      colour: row.colour || "",
      year: row.manufacturing_year || "",
      fuelType: row.fuel_type || "",
      amount: row.vehicle_value ? String(Number(row.vehicle_value)) : "",
      ownershipType: row.ownership_type || "",
      chassisNo: row.chassis_number || "",
      engineNo: row.engine_number || "",
      // Registration and Insurance Details, so a Re-Loan on a saved vehicle
      // does not have to type them again.
      rto: row.location || "",
      regDate: String(row.date_of_registration || "").slice(0, 10),
      financier: row.existing_financier && row.existing_financier !== "None" ? row.existing_financier : "",
      nocStatus: row.endorsement?.nocStatus || "",
      taxExpiry: String(row.tax_expiry || "").slice(0, 10),
      insuranceCompany: row.insurance?.companyName || "",
      policyNo: row.insurance?.policyNumber || "",
      insuranceExpiry: String(row.insurance?.expiryDate || "").slice(0, 10),
    },
  }));
};
