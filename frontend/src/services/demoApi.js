// API for the public demo page and the YazhSey sales dashboard. Kept apart
// from api.js: no lender session is sent, and a sales sign-out never signs a
// lender out (or the other way round).

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api'
const SALES_TOKEN_KEY = 'np_sales_token'
const SALES_USER_KEY = 'np_sales_user'
export const SALES_SIGNED_OUT = 'np-sales:signed-out'

export class DemoApiError extends Error {
  constructor(message, status, code) {
    super(message)
    this.status = status
    this.code = code
  }
}

const read = (key) => {
  try {
    return sessionStorage.getItem(key) || ''
  } catch {
    return ''
  }
}

export const getSalesToken = () => read(SALES_TOKEN_KEY)
export const getSalesUser = () => {
  try {
    return JSON.parse(read(SALES_USER_KEY) || 'null')
  } catch {
    return null
  }
}
const saveSales = (token, user) => {
  try {
    sessionStorage.setItem(SALES_TOKEN_KEY, token)
    sessionStorage.setItem(SALES_USER_KEY, JSON.stringify(user))
  } catch {
    // private mode: stays signed out
  }
}
export const clearSales = () => {
  try {
    sessionStorage.removeItem(SALES_TOKEN_KEY)
    sessionStorage.removeItem(SALES_USER_KEY)
  } catch {
    // nothing to clear
  }
}

const send = async (path, { method = 'GET', body, auth = false, raw = false } = {}) => {
  const token = auth ? getSalesToken() : ''
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new DemoApiError('Cannot reach the server. Check your internet and try again.', 0)
  }
  if (raw && response.ok) return response
  if (response.status === 204) return null
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    if (auth && response.status === 401) {
      clearSales()
      window.dispatchEvent(new Event(SALES_SIGNED_OUT))
    }
    throw new DemoApiError(data?.error || `Request failed (${response.status})`, response.status, data?.code)
  }
  return data
}

/* public demo page */
export const submitDemoRequest = (form) => send('/public/demo/requests', { method: 'POST', body: form })
export const resendDemoEmail = (email) => send('/public/demo/resend', { method: 'POST', body: { email } })
export const verifyDemoEmail = (token) => send('/public/demo/verify', { method: 'POST', body: { token } })

/* sales dashboard */
export const salesLogin = async (email, password) => {
  const { token, user } = await send('/sales/auth/login', { method: 'POST', body: { email, password } })
  saveSales(token, user)
  return user
}
export const salesLogout = () => {
  send('/sales/auth/logout', { method: 'POST', auth: true }).catch(() => {})
  clearSales()
}

const qs = (params) => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params || {})) if (value !== '' && value !== undefined && value !== null) search.set(key, value)
  const text = search.toString()
  return text ? `?${text}` : ''
}

export const getSummary = () => send('/sales/summary', { auth: true })
export const getLeads = (filters) => send(`/sales/leads${qs(filters)}`, { auth: true })
export const getLead = (id) => send(`/sales/leads/${id}`, { auth: true })
export const updateLead = (id, changes) => send(`/sales/leads/${id}`, { method: 'PATCH', body: changes, auth: true })
export const retryDemo = (id) => send(`/sales/leads/${id}/create-demo`, { method: 'POST', body: {}, auth: true })
export const resendForLead = (id) => send(`/sales/leads/${id}/resend-verification`, { method: 'POST', body: {}, auth: true })
export const claimLead = (id) => send(`/sales/leads/${id}/claim`, { method: 'POST', body: {}, auth: true })
export const getTeam = () => send('/sales/team', { auth: true })
export const getTeamStats = () => send('/sales/team/stats', { auth: true })
export const addSalesUser = (input) => send('/sales/team', { method: 'POST', body: input, auth: true })
export const updateSalesUser = (id, changes) => send(`/sales/team/${id}`, { method: 'PATCH', body: changes, auth: true })
export const resetSalesUserPassword = (id) => send(`/sales/team/${id}/reset-password`, { method: 'POST', body: {}, auth: true })

export const downloadLeadsCsv = async (filters) => {
  const response = await send(`/sales/leads/export${qs(filters)}`, { auth: true, raw: true })
  const blob = await response.blob()
  const name = /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') || '')?.[1] || 'demo-leads.csv'
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
