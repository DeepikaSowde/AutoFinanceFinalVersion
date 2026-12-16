// Customer documents (Aadhaar, PAN, driving licence, voter ID, others), kept in
// private storage by the server. Same routes as the mobile app.
// View = customers.view; replace / delete = customers.edit.
import { apiDelete, apiGet, apiPost } from './api'

export const FIXED_KINDS = [
  { kind: 'aadhaar', label: 'Aadhaar card', field: 'aadhaarFile' },
  { kind: 'pan', label: 'PAN card', field: 'panFile' },
  { kind: 'drivingLicence', label: 'Driving licence', field: 'dlFile' },
  { kind: 'voterId', label: 'Voter ID', field: 'voterFile' },
]

const base = (customerId) => `/customers/${encodeURIComponent(customerId)}/documents`

export const fetchDocuments = (customerId) => apiGet(base(customerId))

export const uploadDocument = (customerId, kind, file, title = '') =>
  apiPost(base(customerId), { kind, title, file: { name: file.name, data: file.data } })

export const documentLink = async (customerId, documentId) =>
  (await apiGet(`${base(customerId)}/${encodeURIComponent(documentId)}/link`)).url

export const deleteDocument = (customerId, documentId) => apiDelete(`${base(customerId)}/${encodeURIComponent(documentId)}`)

/**
 * Saves the files picked in the New Loan form to the new loan's customer.
 * A file restored from a draft has no content, so it is skipped.
 * Returns one message per file that could not be saved.
 */
export const uploadFormDocuments = async (customerId, customer = {}) => {
  const picked = [
    ...FIXED_KINDS.map(({ kind, label, field }) => ({ kind, label, file: customer[field], title: '' })),
    ...(Array.isArray(customer.additionalDocs) ? customer.additionalDocs : []).map((doc) => ({
      kind: 'additional',
      label: String(doc.title || '').trim() || 'Document',
      title: String(doc.title || '').trim() || 'Document',
      file: doc.file,
    })),
  ].filter((item) => item.file?.data)

  const failed = []
  for (const item of picked) {
    try {
      await uploadDocument(customerId, item.kind, item.file, item.title)
    } catch (error) {
      failed.push(`${item.label}: ${error.message}`)
    }
  }
  return failed
}
