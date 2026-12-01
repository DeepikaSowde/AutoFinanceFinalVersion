// src/services/documentRepository.js
//
// A customer's documents: details in customer_documents, files in private
// storage (fileStorage.js). Every query is tenant-scoped. Aadhaar, PAN,
// licence and voter ID keep one current file each (a new one replaces it);
// "additional" documents need a title and can be many.

import { createHash, randomBytes } from "node:crypto";

import { query, withTransaction } from "../db/connection.js";
import { currentTenantId } from "../db/tenantContext.js";
import { kycFileError } from "./kyc.js";
import { fileLink, putFile, removeFile, LINK_SECONDS } from "./fileStorage.js";
import { hasPermission } from "./permissions.js";

export const DOCUMENT_KINDS = ["aadhaar", "pan", "drivingLicence", "voterId", "additional"];
const MAX_ADDITIONAL = 20;
const TYPE_OF = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };

const httpError = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

const mapDocument = (row) => ({
  id: row.id,
  kind: row.kind,
  title: row.title || "",
  fileName: row.file_name,
  fileType: row.file_type,
  fileSize: row.file_size,
  uploadedBy: row.uploaded_by || "",
  uploadedAt: new Date(row.created_at).toISOString(),
});

const customerPk = async (customerId, db = { query }) => {
  const result = await db.query("SELECT pk FROM customers WHERE id = $1 AND tenant_id = $2", [customerId, currentTenantId()]);
  if (!result.rows[0]) throw httpError("Customer not found.", 404);
  return result.rows[0].pk;
};

const documentRow = async (customerId, documentId) => {
  const pk = await customerPk(customerId);
  const result = await query("SELECT * FROM customer_documents WHERE id = $1 AND customer_pk = $2 AND tenant_id = $3", [
    documentId,
    pk,
    currentTenantId(),
  ]);
  if (!result.rows[0]) throw httpError("Document not found.", 404);
  return result.rows[0];
};

export const getDocuments = async (customerId) => {
  const pk = await customerPk(customerId);
  const result = await query("SELECT * FROM customer_documents WHERE customer_pk = $1 AND tenant_id = $2 ORDER BY pk", [pk, currentTenantId()]);
  return result.rows.map(mapDocument);
};

// The file as sent ({ name, data: "data:...;base64,..." }), checked by type,
// size (2 MB) and its first bytes before anything is stored.
const readUpload = (file) => {
  const name = String(file?.name || "").trim().slice(-150);
  const data = typeof file?.data === "string" ? file.data : "";
  if (!name || !data) throw httpError("Choose a file to upload.");
  const bytes = Buffer.from(data.replace(/^data:[^,]*,/, ""), "base64");
  const ext = (name.toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || "";
  const error = kycFileError({ fileName: name, fileSize: bytes.length, fileData: data });
  if (error) throw httpError(error);
  return { name, ext, bytes, type: TYPE_OF[ext] };
};

/**
 * Adds a document, or replaces the current one of that kind. Replacing needs
 * customers.edit (someone who may only add can't overwrite saved KYC).
 * Sending the same file again returns the saved one (double tap, retry).
 */
export const addDocument = async (customerId, { kind, title, file } = {}, user) => {
  if (!DOCUMENT_KINDS.includes(kind)) throw httpError("Choose the document type.");
  const cleanTitle = String(title || "").trim().slice(0, 100);
  if (kind === "additional" && !cleanTitle) throw httpError("Enter the document name.");
  const upload = readUpload(file);
  const sha256 = createHash("sha256").update(upload.bytes).digest("hex");
  const tenantId = currentTenantId();
  const pk = await customerPk(customerId);

  const sameKind = "SELECT * FROM customer_documents WHERE customer_pk = $1 AND tenant_id = $2 AND kind = $3";
  const current = (await query(sameKind, [pk, tenantId, kind])).rows;
  const same = current.find((row) => row.sha256 === sha256 && (kind !== "additional" || row.title === cleanTitle));
  if (same) return mapDocument(same);
  if (kind !== "additional" && current.length && !hasPermission(user, "customers", "edit")) {
    throw httpError("This document is already saved. Replacing it needs permission to edit customers.", 403);
  }
  if (kind === "additional" && current.length >= MAX_ADDITIONAL) throw httpError(`A customer can have at most ${MAX_ADDITIONAL} other documents.`);

  // No names or numbers in the storage key.
  const key = `t${tenantId}/customers/${pk}/${kind}-${randomBytes(16).toString("hex")}.${upload.ext}`;
  await putFile(key, upload.bytes, upload.type);

  let saved;
  let replaced = [];
  try {
    saved = await withTransaction(async (client) => {
      // One upload at a time per customer.
      await client.query("SELECT pk FROM customers WHERE pk = $1 FOR UPDATE", [pk]);
      if (kind !== "additional") {
        replaced = (await client.query(`DELETE FROM customer_documents WHERE customer_pk = $1 AND tenant_id = $2 AND kind = $3 RETURNING file_key`, [pk, tenantId, kind])).rows;
      }
      const inserted = await client.query(
        `INSERT INTO customer_documents
          (id, tenant_id, customer_pk, kind, title, file_name, file_type, file_size, sha256, file_key, uploaded_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING pk`,
        [`TMP-${randomBytes(8).toString("hex")}`, tenantId, pk, kind, cleanTitle, upload.name, upload.type, upload.bytes.length, sha256, key, user?.name || user?.username || ""]
      );
      const rowPk = inserted.rows[0].pk;
      const result = await client.query("UPDATE customer_documents SET id = $1 WHERE pk = $2 RETURNING *", [`DOC-${String(rowPk).padStart(5, "0")}`, rowPk]);
      return result.rows[0];
    });
  } catch (error) {
    await removeFile(key);
    throw error;
  }
  await Promise.all(replaced.map((row) => removeFile(row.file_key)));
  return mapDocument(saved);
};

export const getDocumentLink = async (customerId, documentId) => {
  const row = await documentRow(customerId, documentId);
  return { url: await fileLink(row.file_key, { fileName: row.file_name, fileType: row.file_type }), expiresInSeconds: LINK_SECONDS };
};

export const deleteDocument = async (customerId, documentId) => {
  const row = await documentRow(customerId, documentId);
  await query("DELETE FROM customer_documents WHERE pk = $1", [row.pk]);
  await removeFile(row.file_key);
};

/** The storage keys of a customer's files, so they can be removed after the customer is deleted. */
export const documentKeys = async (customerId) => {
  const result = await query(
    `SELECT d.file_key FROM customer_documents d JOIN customers c ON c.pk = d.customer_pk
     WHERE c.id = $1 AND c.tenant_id = $2`,
    [customerId, currentTenantId()]
  );
  return result.rows.map((row) => row.file_key);
};

export const removeFiles = (keys) => Promise.all(keys.map(removeFile));
