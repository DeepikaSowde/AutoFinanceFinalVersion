import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Eye, FileCheck, FileText, Plus, RefreshCw, Trash2, Upload } from 'lucide-react'
import { getSessionUser } from '../services/api'
import { deleteDocument, documentLink, fetchDocuments, FIXED_KINDS, uploadDocument } from '../services/documentApi'
import { checkKycFile, KYC_FILE_ACCEPT, KYC_FILE_HINT, KYC_FILE_POLICY } from '../utils/kyc'
import { formatDate } from '../utils/dateUtils'

const allowed = (user, ...permissions) =>
  user?.role === 'admin' ||
  permissions.some((permission) => {
    const [module, action] = permission.split('.')
    return user?.permissions?.[module]?.[action] === true
  })

// A phone or camera photo is often over the 2 MB limit: make it a smaller JPEG.
const shrinkPhoto = (file) =>
  new Promise((resolve) => {
    if (!/^image\/(jpeg|png)$/.test(file.type) || file.size <= KYC_FILE_POLICY.maxBytes) return resolve(file)
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const ratio = Math.min(1, 2000 / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * ratio)
      canvas.height = Math.round(img.height * ratio)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      canvas.toBlob(
        (blob) => resolve(blob ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file),
        'image/jpeg',
        0.8
      )
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(file)
    }
    img.src = url
  })

const button = 'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50'
const plain = `${button} border-slate-200 text-slate-700 hover:bg-slate-50`
const green = `${button} border-emerald-200 bg-emerald-50 text-[#087F5B] hover:bg-emerald-100`
const red = `${button} border-rose-200 text-rose-600 hover:bg-rose-50`

/** The Documents section of Customer Details: View, Upload, Replace, Delete. */
export default function CustomerDocuments({ customerId }) {
  const user = getSessionUser()
  const canView = allowed(user, 'customers.view')
  const canAdd = allowed(user, 'customers.add', 'customers.edit', 'loans.add', 'reloan.add')
  const canChange = allowed(user, 'customers.edit')

  const [data, setData] = useState(null) // { storageReady, documents }
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState(null) // { error, text }
  const [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState(false) // the "other document" name box
  const [title, setTitle] = useState('')
  const input = useRef(null)
  const target = useRef(null) // what the next picked file is for
  const lock = useRef(false)

  const load = useCallback(async () => {
    if (!customerId || !canView) return
    try {
      setData(await fetchDocuments(customerId))
      setLoadError('')
    } catch (error) {
      setLoadError(error.message)
    }
  }, [customerId, canView])

  useEffect(() => {
    setData(null)
    setNotice(null)
    setAdding(false)
    setTitle('')
    load()
  }, [load])

  if (!customerId || !canView) return null

  const run = async (work, done) => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setNotice(null)
    try {
      await work()
      setNotice({ text: done })
      await load()
    } catch (error) {
      setNotice({ error: true, text: error.message })
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const choose = (kind, docTitle = '') => {
    target.current = { kind, title: docTitle }
    input.current.value = ''
    input.current.click()
  }

  const picked = (event) => {
    const file = event.target.files?.[0]
    const wanted = target.current
    if (!file || !wanted) return
    run(async () => {
      const result = await checkKycFile(await shrinkPhoto(file))
      if (result.error) throw new Error(result.error)
      await uploadDocument(customerId, wanted.kind, result.file, wanted.title)
      setAdding(false)
      setTitle('')
    }, 'Document saved.')
  }

  const view = async (doc) => {
    // Opened before the request, or the browser blocks it as a pop-up.
    const tab = window.open('', '_blank')
    if (tab) tab.opener = null
    setNotice(null)
    try {
      const url = await documentLink(customerId, doc.id)
      if (tab) tab.location.href = url
      else window.location.href = url
    } catch (error) {
      tab?.close()
      setNotice({ error: true, text: error.message })
    }
  }

  const remove = (doc, label) => {
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return
    run(() => deleteDocument(customerId, doc.id), 'Document deleted.')
  }

  const ready = Boolean(data?.storageReady)
  const documents = data?.documents || []
  const rows = [
    ...FIXED_KINDS.map(({ kind, label }) => ({ key: kind, kind, label, doc: documents.find((d) => d.kind === kind) })),
    ...documents.filter((d) => d.kind === 'additional').map((d) => ({ key: d.id, kind: 'additional', label: d.title || 'Document', doc: d })),
  ]

  return (
    <div className="border-t border-slate-100 pt-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold text-slate-900">Documents</p>
        {ready && canAdd && !adding && (
          <button type="button" className={plain} disabled={busy} onClick={() => setAdding(true)}>
            <Plus className="h-3.5 w-3.5" /> Add another document
          </button>
        )}
      </div>
      <p className="mt-0.5 text-xs text-slate-500">{KYC_FILE_HINT}</p>

      <input ref={input} type="file" accept={KYC_FILE_ACCEPT} className="hidden" onChange={picked} />

      {loadError && (
        <p className="mt-2 text-sm font-semibold text-rose-600">
          {loadError}{' '}
          <button type="button" className="underline" onClick={load}>Try again</button>
        </p>
      )}
      {data && !ready && <p className="mt-2 text-sm text-amber-700">Document storage is not set up on the server yet.</p>}
      {!data && !loadError && <p className="mt-2 text-sm text-slate-500">Loading documents…</p>}
      {notice && <p className={`mt-2 text-sm font-semibold ${notice.error ? 'text-rose-600' : 'text-[#087F5B]'}`}>{notice.text}</p>}
      {busy && <p className="mt-2 text-sm text-slate-500">Please wait…</p>}

      {adding && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={title}
            maxLength={100}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Document name, e.g. Ration card"
            className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-emerald-500"
          />
          <button type="button" className={green} disabled={busy || !title.trim()} onClick={() => choose('additional', title.trim())}>
            <Upload className="h-3.5 w-3.5" /> Choose file
          </button>
          <button type="button" className={plain} disabled={busy} onClick={() => { setAdding(false); setTitle('') }}>Cancel</button>
        </div>
      )}

      {data && (
        <ul className="mt-3 space-y-3">
          {rows.map(({ key, kind, label, doc }) => (
            <li key={key} className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${doc ? 'bg-emerald-50 text-[#087F5B]' : 'bg-slate-50 text-slate-300'}`}>
                  {doc ? <FileCheck className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{label}</p>
                  <p className="truncate text-xs text-slate-500">
                    {doc ? [doc.fileName, formatDate(doc.uploadedAt), doc.uploadedBy].filter(Boolean).join(' · ') : 'Not uploaded'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {doc && (
                  <button type="button" className={green} disabled={busy || !ready} onClick={() => view(doc)}>
                    <Eye className="h-3.5 w-3.5" /> View
                  </button>
                )}
                {!doc && canAdd && (
                  <button type="button" className={green} disabled={busy || !ready} onClick={() => choose(kind)}>
                    <Upload className="h-3.5 w-3.5" /> Upload
                  </button>
                )}
                {doc && canChange && kind !== 'additional' && (
                  <button type="button" className={plain} disabled={busy || !ready} onClick={() => choose(kind)}>
                    <RefreshCw className="h-3.5 w-3.5" /> Replace
                  </button>
                )}
                {doc && canChange && (
                  <button type="button" className={red} disabled={busy} onClick={() => remove(doc, label)}>
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
