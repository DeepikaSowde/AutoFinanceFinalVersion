// src/routes/customers.js

import { Router } from "express";

import {
  addLoanForCustomer,
  createCustomer,
  deleteCustomer,
  getCustomerById,
  getCustomers,
  updateCustomer,
} from "../services/customerRepository.js";
import { sanitizeCustomerPayload } from "../services/sanitize.js";
import { addDocument, deleteDocument, documentKeys, getDocumentLink, getDocuments, removeFiles } from "../services/documentRepository.js";
import { storageReady } from "../services/fileStorage.js";
import { assertKycUploadContent } from "../services/kyc.js";
import { findCustomersByIdentity } from "../services/existingRecords.js";
import { assertReLoanAllowed } from "../services/reloanPolicy.js";
import { hasPermission } from "../services/permissions.js";
import { requirePermission } from "../middleware/requireAuth.js";
import { asyncHandler } from "../util/asyncHandler.js";

export const customersRouter = Router();

// Customer records carry the loans, so they are read by nearly every
// screen (collections, reminders, vehicles, search) and stay readable to
// any signed-in user.

customersRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json(await getCustomers());
  })
);

// New Loan asks this when a mobile / Aadhaar number is entered: does a
// customer with it already exist? ?mobile=&aadhaar=&exceptCustomerId=
customersRouter.get(
  "/lookup",
  requirePermission("customers.add", "loans.add"),
  asyncHandler(async (req, res) => {
    res.json({
      matches: await findCustomersByIdentity({
        mobile: req.query.mobile,
        aadhaar: req.query.aadhaar,
        exceptCustomerId: req.query.exceptCustomerId ? String(req.query.exceptCustomerId) : null,
      }),
    });
  })
);

customersRouter.get(
  "/:customerId",
  asyncHandler(async (req, res) => {
    const customer = await getCustomerById(req.params.customerId);

    if (!customer) {
      return res.status(404).json({ error: "Customer not found." });
    }

    res.json(customer);
  })
);

// New Loan onboarding creates the customer together with the first loan.
customersRouter.post(
  "/",
  requirePermission("customers.add", "loans.add"),
  asyncHandler(async (req, res) => {
    // A re-loan normally goes to POST /:customerId/loans (another vehicle is
    // added to the same customer). Older clients still send reLoanOfCustomerId
    // here, naming the existing customer so the Re-Loan policy applies.
    await assertReLoanAllowed(req.body?.reLoanOfCustomerId, req.user);
    // KYC files sent with their content are checked before it is stripped.
    assertKycUploadContent(req.body);
    res.status(201).json(await createCustomer(sanitizeCustomerPayload(req.body)));
  })
);

customersRouter.put(
  "/:customerId",
  requirePermission("customers.edit", "loans.edit"),
  asyncHandler(async (req, res) => {
    const customer = await updateCustomer(req.params.customerId, sanitizeCustomerPayload(req.body));

    if (!customer) {
      return res.status(404).json({ error: "Customer not found." });
    }

    res.json(customer);
  })
);

// Onboarding rolls back a customer it just created when funding the loan
// fails; that is the only delete someone with New Loan but no customer
// delete permission may make.
const ONBOARDING_ROLLBACK_WINDOW_MS = 10 * 60 * 1000;

customersRouter.delete(
  "/:customerId",
  requirePermission("customers.delete", "loans.add"),
  asyncHandler(async (req, res) => {
    if (!hasPermission(req.user, "customers", "delete")) {
      const record = await getCustomerById(req.params.customerId);
      const createdAt = Date.parse(record?.customer?.createdAt || "");

      if (!record || !(Date.now() - createdAt < ONBOARDING_ROLLBACK_WINDOW_MS)) {
        return res.status(403).json({ error: "You do not have permission for this action." });
      }
    }

    const files = await documentKeys(req.params.customerId);

    if (!(await deleteCustomer(req.params.customerId))) {
      return res.status(404).json({ error: "Customer not found." });
    }

    await removeFiles(files);
    res.status(204).send();
  })
);

// Additional loan for an existing customer (the re-loan path).
customersRouter.post(
  "/:customerId/loans",
  requirePermission("loans.add", "reloan.add"),
  asyncHandler(async (req, res) => {
    // A further loan for an existing customer is a re-loan (Settings -> Re-Loan).
    await assertReLoanAllowed(req.params.customerId, req.user);
    // The body is the loan; vehicleId, or vehicle + rc for another vehicle, say what it is taken on.
    const { vehicleId, vehicle, rc, ...loan } = sanitizeCustomerPayload(req.body || {});
    const customer = await addLoanForCustomer(req.params.customerId, loan, { vehicleId, vehicle, rc });

    if (!customer) {
      return res.status(404).json({ error: "Customer not found." });
    }

    res.status(201).json(customer);
  })
);

/* ---------- documents (Aadhaar, PAN, licence, voter ID, others) ---------- */

// Unlike the customer record, documents need customers.view.
customersRouter.get(
  "/:customerId/documents",
  requirePermission("customers.view"),
  asyncHandler(async (req, res) => {
    res.json({ storageReady: storageReady(), documents: await getDocuments(req.params.customerId) });
  })
);

// Body: { kind, title?, file: { name, data } }.
customersRouter.post(
  "/:customerId/documents",
  requirePermission("customers.add", "customers.edit", "loans.add", "reloan.add"),
  asyncHandler(async (req, res) => {
    res.status(201).json(await addDocument(req.params.customerId, req.body || {}, req.user));
  })
);

// A link to view the file, valid for 5 minutes.
customersRouter.get(
  "/:customerId/documents/:documentId/link",
  requirePermission("customers.view"),
  asyncHandler(async (req, res) => {
    res.set("Cache-Control", "no-store");
    res.json(await getDocumentLink(req.params.customerId, req.params.documentId));
  })
);

customersRouter.delete(
  "/:customerId/documents/:documentId",
  requirePermission("customers.edit"),
  asyncHandler(async (req, res) => {
    await deleteDocument(req.params.customerId, req.params.documentId);
    res.status(204).send();
  })
);
