import { Fragment, useCallback, useEffect, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom'
import '../demo/demo.css'
import {
  addSalesUser,
  claimLead,
  downloadLeadsCsv,
  getLead,
  getLeads,
  getSalesToken,
  getSalesUser,
  getSummary,
  getTeam,
  getTeamStats,
  resendForLead,
  resetSalesUserPassword,
  retryDemo,
  SALES_SIGNED_OUT,
  salesLogout,
  updateLead,
  updateSalesUser,
} from '../../services/demoApi'
import Icon from '../demo/icons'

// A tiny chart of the last (or next) 7 days. kind: area | bars | line
function Spark({ data = [], kind = 'area', color = '#2fbf71', title }) {
  const w = 92
  const h = 40
  const max = Math.max(1, ...data)
  const step = data.length > 1 ? w / (data.length - 1) : w
  const y = (n) => h - 4 - (n / max) * (h - 10)
  if (kind === 'bars') {
    const bw = w / data.length
    return (
      <svg className="np-spark" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={title}>
        <title>{title}</title>
        {data.map((n, i) => (
          <rect key={i} x={i * bw + bw * 0.18} y={y(n)} width={bw * 0.64} height={Math.max(2, h - 4 - y(n))} rx="2" fill={color} opacity={0.35 + (0.65 * (i + 1)) / data.length} />
        ))}
      </svg>
    )
  }
  const pts = data.map((n, i) => `${(i * step).toFixed(1)},${y(n).toFixed(1)}`).join(' ')
  return (
    <svg className="np-spark" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={title}>
      <title>{title}</title>
      {kind === 'area' && <polygon points={`0,${h} ${pts} ${w},${h}`} fill={color} opacity="0.22" />}
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export const STATUSES = [
  ['new', 'New'],
  ['called', 'Called'],
  ['demo_given', 'Demo given'],
  ['follow_up', 'Follow-up'],
  ['won', 'Won'],
  ['lost', 'Lost'],
]
const STATUS_LABEL = Object.fromEntries(STATUSES)
const SOURCE_LABEL = { facebook: 'Facebook', google: 'Google', direct: 'Direct', other: 'Other' }
const VEHICLE_LABEL = { two_wheeler: 'Two wheeler', three_wheeler: 'Three wheeler', four_wheeler: 'Car', commercial: 'Commercial' }

// Extra answers from the nidhipay.app form (older leads have none).
const DETAIL_ROWS = [
  ['businessType', 'Business type'],
  ['currentManagement', 'Manages now with'],
  ['hearAbout', 'Heard about us'],
  ['message', 'Message'],
]
const fmtPreferredDate = (ymd) =>
  ymd ? new Date(`${ymd}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : ''

const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')

const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
const fmtTime = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
const fmtDateTime = (iso) => `${fmtDate(iso)}, ${fmtTime(iso)}`
const startOfToday = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

const followUpText = (lead) => {
  if (!lead.nextFollowUp || ['won', 'lost'].includes(lead.status)) return { text: '—' }
  const at = new Date(lead.nextFollowUp)
  const today = startOfToday()
  const tomorrow = new Date(today.getTime() + 86400000)
  if (at < today) return { text: `Overdue · ${fmtDate(lead.nextFollowUp)}`, due: true }
  if (at < tomorrow) return { text: `Today ${fmtTime(lead.nextFollowUp)}`, due: true }
  return { text: fmtDate(lead.nextFollowUp) }
}

// <input type="datetime-local"> works in local time without a zone.
const toLocalInput = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const phoneHref = (mobile) => `tel:+91${mobile}`
const waHref = (lead) =>
  `https://wa.me/91${lead.mobile}?text=${encodeURIComponent(`Hello ${lead.name}, this is from NidhiPay (YazhSey Technologies) about your free demo.`)}`

const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" fill="#006052" aria-hidden="true">
    <path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 013 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z" />
  </svg>
)
const WaIcon = () => (
  <svg viewBox="0 0 24 24" fill="#16a34a" aria-hidden="true">
    <path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.7-.1 1.3z" />
  </svg>
)

/* ---------------- lead drawer ---------------- */

function LeadDrawer({ id, me, team, onClose, onSaved }) {
  const manager = me.role === 'manager'
  const [lead, setLead] = useState(null)
  const [draft, setDraft] = useState({ status: 'new', assignedTo: '', nextFollowUp: '', note: '' })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState({ text: '', ok: true })

  const load = useCallback(async () => {
    try {
      const data = await getLead(id)
      setLead(data)
      setDraft({ status: data.status, assignedTo: data.assignedTo?.id ?? '', nextFollowUp: toLocalInput(data.nextFollowUp), note: '' })
    } catch (error) {
      setMessage({ text: error.message, ok: false })
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const run = async (action, okText) => {
    setBusy(true)
    setMessage({ text: '', ok: true })
    try {
      const data = await action()
      setLead(data)
      setDraft({ status: data.status, assignedTo: data.assignedTo?.id ?? '', nextFollowUp: toLocalInput(data.nextFollowUp), note: '' })
      setMessage({ text: okText, ok: true })
      onSaved()
    } catch (error) {
      setMessage({ text: error.message, ok: false })
    } finally {
      setBusy(false)
    }
  }

  // A salesperson who calls / WhatsApps / emails a new lead takes it.
  const pickUpOnContact = () => {
    if (manager || !lead || lead.assignedTo) return
    claimLead(id)
      .then((data) => {
        setLead(data)
        setDraft((d) => ({ ...d, assignedTo: data.assignedTo?.id ?? '' }))
        setMessage({ text: 'This lead is now yours.', ok: true })
        onSaved()
      })
      .catch((error) => setMessage({ text: error.message, ok: false }))
  }

  const save = () =>
    run(
      () =>
        updateLead(id, {
          status: draft.status,
          assignedTo: draft.assignedTo === '' ? null : Number(draft.assignedTo),
          nextFollowUp: draft.nextFollowUp ? new Date(draft.nextFollowUp).toISOString() : null,
          note: draft.note.trim(),
        }),
      'Saved.'
    )

  return (
    <>
      <div className="np-dim" onClick={onClose} />
      <aside className="np-drawer" role="dialog" aria-label="Lead details">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: 'var(--mut)' }}>
            {lead?.code} {lead && <span className={`np-src src-${lead.source}`}>{SOURCE_LABEL[lead.source]}</span>}
          </span>
          <button type="button" className="np-x" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {!lead ? (
          message.text ? <div className="np-alert">{message.text}</div> : <div className="np-spin" style={{ marginTop: 40 }} />
        ) : (
          <>
            <h2>{lead.name}</h2>
            <div style={{ fontSize: 13, color: 'var(--mut)' }}>
              {lead.company} · {lead.city}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <a className="np-btn sm" href={phoneHref(lead.mobile)} onClick={pickUpOnContact}>📞 Call</a>
              <a className="np-btn sm wa" href={waHref(lead)} target="_blank" rel="noreferrer" onClick={pickUpOnContact}>WhatsApp</a>
              <a className="np-btn sm o" href={`mailto:${lead.email}`} onClick={pickUpOnContact}>✉ Email</a>
            </div>
            {!manager && !lead.assignedTo && (
              <div className="np-pickup">New lead. It becomes yours when you call, WhatsApp, email or save it.</div>
            )}

            <div className="np-kv">
              <span>Mobile</span>
              <b>+91 {lead.mobile.replace(/(\d{5})(\d{5})/, '$1 $2')}</b>
              <span>Email</span>
              <b>
                {lead.email} {lead.emailVerified ? '✅' : lead.callbackOnly ? null : <span style={{ color: 'var(--or)', fontWeight: 600 }}>(not verified)</span>}
              </b>
              <span>Finances</span>
              <b>{lead.vehicleTypes.length ? lead.vehicleTypes.map((v) => VEHICLE_LABEL[v] || v).join(', ') : '—'}</b>
              {(lead.details?.preferredDate || lead.details?.preferredTime) && (
                <>
                  <span>Preferred demo</span>
                  <b>{[fmtPreferredDate(lead.details.preferredDate), lead.details.preferredTime].filter(Boolean).join(', ')}</b>
                </>
              )}
              {DETAIL_ROWS.map(([key, label]) =>
                lead.details?.[key] ? (
                  <Fragment key={key}>
                    <span>{label}</span>
                    <b style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{lead.details[key]}</b>
                  </Fragment>
                ) : null
              )}
              <span>Demo login</span>
              <b>
                {lead.demo.created
                  ? `${lead.demo.username} · ends ${new Date(lead.demo.validUntil).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`
                  : lead.emailVerified
                    ? 'Not created'
                    : lead.callbackOnly
                      ? 'Not given yet'
                      : 'After email is verified'}
              </b>
              {lead.utm.utm_campaign && (
                <>
                  <span>Campaign</span>
                  <b>{lead.utm.utm_campaign}</b>
                </>
              )}
              <span>Signed up</span>
              <b>{fmtDateTime(lead.createdAt)}</b>
            </div>

            {lead.emailVerified && !lead.demo.created && (
              <div className="np-warn">
                The demo login could not be created{lead.demo.error ? `: ${lead.demo.error}` : '.'}{' '}
                <button type="button" className="np-btn sm" style={{ marginTop: 6 }} disabled={busy} onClick={() => run(() => retryDemo(id), 'Demo login created and emailed.')}>
                  Try again
                </button>
              </div>
            )}
            {!lead.emailVerified && !lead.callbackOnly && (
              <div className="np-warn">
                The client has not clicked the email link yet.{' '}
                <button type="button" className="np-btn sm o" style={{ marginTop: 6 }} disabled={busy} onClick={() => run(() => resendForLead(id), 'Verification email sent again.')}>
                  Send the link again
                </button>
              </div>
            )}

            <span className="np-label">Status</span>
            <div className="np-pills">
              {STATUSES.map(([key, label]) => (
                <button type="button" key={key} className={`np-st st-${key}${draft.status === key ? ' sel' : ''}`} onClick={() => setDraft((d) => ({ ...d, status: key }))}>
                  {label}
                </button>
              ))}
            </div>
            <div className="np-row2">
              <div>
                <label className="np-label" htmlFor="d-assign">Assigned to</label>
                <select id="d-assign" className="np-input" style={{ padding: '8px 10px' }} value={draft.assignedTo} onChange={(e) => setDraft((d) => ({ ...d, assignedTo: e.target.value }))}>
                  <option value="">— Not assigned</option>
                  {team
                    .filter((u) => u.isActive || u.id === lead.assignedTo?.id)
                    // Only a manager can give a lead to someone else.
                    .filter((u) => manager || u.id === me.id)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="np-label" htmlFor="d-follow">Next follow-up</label>
                <input id="d-follow" type="datetime-local" className="np-input" style={{ padding: '7px 10px' }} value={draft.nextFollowUp} onChange={(e) => setDraft((d) => ({ ...d, nextFollowUp: e.target.value }))} />
              </div>
            </div>
            <label className="np-label" htmlFor="d-note">Add note</label>
            <textarea id="d-note" className="np-textarea" placeholder="e.g. Called, interested, call back Monday 4 PM" value={draft.note} onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))} maxLength={2000} />
            <button type="button" className="np-btn sm" style={{ marginTop: 10 }} disabled={busy} onClick={save}>
              {busy ? 'Saving…' : 'Save'}
            </button>
            {message.text && <div className={`np-alert${message.ok ? ' ok' : ''}`}>{message.text}</div>}

            <span className="np-label" style={{ marginTop: 18 }}>History</span>
            <div className="np-tl">
              {lead.events.map((event) => (
                <div key={event.id}>
                  {event.by && <b>{event.by.name}: </b>}
                  {event.body}
                  <small>{fmtDateTime(event.createdAt)}</small>
                </div>
              ))}
            </div>
          </>
        )}
      </aside>
    </>
  )
}

/* ---------------- leads list ---------------- */

const PAGE_SIZE = 25

function LeadsPage({ mode, me, team, reloadCounts }) {
  const manager = me.role === 'manager'
  const [params, setParams] = useSearchParams()
  const openId = params.get('lead')
  // ?assigned=<id> comes from a tap on the Team progress table.
  const [filters, setFilters] = useState(() => ({
    search: '',
    status: '',
    source: '',
    assigned: params.get('assigned') || '',
    verified: '',
    period: mode === 'due' || params.get('assigned') ? '' : '30days',
  }))
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0 })
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  // Search waits for typing to pause.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((f) => ({ ...f, search }))
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const query = { ...filters, ...(mode === 'due' ? { due: 'today' } : {}), page, pageSize: PAGE_SIZE }
  const queryKey = JSON.stringify(query)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [list, sum] = await Promise.all([getLeads(JSON.parse(queryKey)), getSummary()])
      setData(list)
      setSummary(sum)
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [queryKey])

  useEffect(() => {
    load()
  }, [load])

  const setFilter = (key) => (event) => {
    setFilters((f) => ({ ...f, [key]: event.target.value }))
    setPage(1)
  }

  const open = (id) => setParams((p) => {
    const next = new URLSearchParams(p)
    next.set('lead', id)
    return next
  })
  const close = useCallback(
    () =>
      setParams((p) => {
        const next = new URLSearchParams(p)
        next.delete('lead')
        return next
      }),
    [setParams]
  )
  const onSaved = useCallback(() => {
    load()
    reloadCounts()
  }, [load, reloadCounts])

  // Call / WhatsApp from the list also picks up a new lead for a salesperson.
  const pickUp = (lead) => {
    if (manager || lead.assignedTo) return
    claimLead(lead.id).then(onSaved).catch((err) => setError(err.message))
  }

  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE))
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—')

  return (
    <>
      <div className="np-head">
        <div>
          <h1>{mode === 'due' ? 'Follow-ups due' : 'Demo Leads'}</h1>
          <p>
            {mode === 'due' ? 'Due today or overdue, earliest first' : 'Leads from Facebook, Google & direct visits'}
            {!manager && ' · your leads + new leads to pick up'}
          </p>
        </div>
        <button type="button" className="np-glassbtn" onClick={() => downloadLeadsCsv({ ...filters, ...(mode === 'due' ? { due: 'today' } : {}) }).catch((e) => setError(e.message))}>
          <Icon name="download" size={18} /> Export Excel
        </button>
      </div>

      {summary && mode !== 'due' && (
        <div className="np-cards">
          <div className="np-c">
            <span className="ci mint"><Icon name="userPlus" size={22} /></span>
            <div className="cv">
              <small>New today</small>
              <b>{summary.newToday}</b>
              <em>↑ {summary.newYesterday} yesterday</em>
            </div>
            <Spark data={summary.trends?.newLeads} kind="area" color="#2fbf71" title="New leads, last 7 days" />
          </div>
          <div className="np-c">
            <span className="ci mint"><Icon name="check" size={22} stroke={2.6} /></span>
            <div className="cv">
              <small>Verified (this month)</small>
              <b>{summary.verifiedMonth}</b>
              <em>↑ {summary.signupsMonth} sign-ups</em>
            </div>
            <Spark data={summary.trends?.verified} kind="bars" color="#2fbf71" title="Verified, last 7 days" />
          </div>
          <div className="np-c">
            <span className="ci orange"><Icon name="gift" size={22} /></span>
            <div className="cv">
              <small>Demo given (this month)</small>
              <b>{summary.demoGivenMonth}</b>
              <em>↑ {pct(summary.demoGivenMonth, summary.verifiedMonth)} of verified</em>
            </div>
            <Spark data={summary.trends?.demoGiven} kind="line" color="#f59e0b" title="Demos given, last 7 days" />
          </div>
          <div className="np-c">
            <span className="ci dark"><Icon name="refresh" size={22} /></span>
            <div className="cv">
              <small>Follow-ups due</small>
              <b>{summary.followUpsDue}</b>
              <em className={summary.followUpsDue ? 'due' : ''}>Today or overdue</em>
            </div>
            <Spark data={summary.trends?.followUps} kind="bars" color="#f59e0b" title="Follow-ups, next 7 days" />
          </div>
          <div className="np-c">
            <span className="ci dark"><Icon name="trophy" size={22} /></span>
            <div className="cv">
              <small>Won (this month)</small>
              <b>{summary.wonMonth}</b>
              <em>{pct(summary.wonMonth, summary.verifiedMonth)} conversion</em>
            </div>
            <Spark data={summary.trends?.won} kind="line" color="#15803d" title="Won, last 7 days" />
          </div>
        </div>
      )}

      <div className="np-filters">
        <label className="np-search grow">
          <Icon name="search" size={18} />
          <input placeholder="Search name, company, mobile, email, city…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <select className="np-input" value={filters.status} onChange={setFilter('status')} aria-label="Status">
          <option value="">Status: All</option>
          {STATUSES.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <select className="np-input" value={filters.verified} onChange={setFilter('verified')} aria-label="Email">
          <option value="">Email: All</option>
          <option value="yes">Verified</option>
          <option value="no">Not verified</option>
        </select>
        <select className="np-input" value={filters.source} onChange={setFilter('source')} aria-label="Source">
          <option value="">Source: All</option>
          {Object.entries(SOURCE_LABEL).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <select className="np-input" value={filters.assigned} onChange={setFilter('assigned')} aria-label="Assigned">
          <option value="">{manager ? 'Assigned: All' : 'Mine + new'}</option>
          <option value="me">{manager ? 'Assigned to me' : 'Only mine'}</option>
          <option value="none">{manager ? 'Not assigned' : 'New, not picked up'}</option>
          {(manager ? team : []).map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        {mode !== 'due' && (
          <select className="np-input" value={filters.period} onChange={setFilter('period')} aria-label="Period">
            <option value="today">Today</option>
            <option value="week">Last 7 days</option>
            <option value="30days">Last 30 days</option>
            <option value="month">This month</option>
            <option value="">All time</option>
          </select>
        )}
      </div>

      {error && <div className="np-alert">{error}</div>}

      <div className="np-tbl np-leadtbl">
        <div className="np-tbl-head">
          <h3><Icon name="users" size={22} />{mode === 'due' ? 'Follow-ups' : 'Leads'}</h3>
          <span className="np-count"><Icon name="users" size={15} />{data.total} lead{data.total === 1 ? '' : 's'}</span>
        </div>
        <table>
          <thead>
            <tr>
              <th>Lead</th>
              <th>Mobile / City</th>
              <th>Source</th>
              <th>Date</th>
              <th>Status</th>
              <th>Assigned</th>
              <th>Next follow-up</th>
              <th aria-label="Contact" />
            </tr>
          </thead>
          <tbody>
            {data.items.map((lead) => {
              const due = followUpText(lead)
              return (
                <tr key={lead.id} onClick={() => open(lead.id)}>
                  <td className="c-who">
                    <div className="np-who">
                      <span className="np-av lg">{(lead.name || '?').trim().charAt(0).toUpperCase()}</span>
                      <div>
                        <div className="n">{lead.name}</div>
                        <div className="s">{lead.company}</div>
                      </div>
                    </div>
                  </td>
                  <td className="c-mob">
                    <div className="np-ico-line"><Icon name="phone" size={14} />{lead.mobile.replace(/(\d{5})(\d{5})/, '$1 $2')}</div>
                    <div className="np-ico-line s"><Icon name="pin" size={14} />{lead.city}</div>
                  </td>
                  <td className="c-src">
                    <span className={`np-src src-${lead.source}`}>{SOURCE_LABEL[lead.source]}</span>
                  </td>
                  <td className="c-date">
                    <div className="np-ico-line"><Icon name="calendar" size={14} />{fmtDate(lead.lastSubmittedAt)}</div>
                    <div className="s np-indent">{fmtTime(lead.lastSubmittedAt)}</div>
                    {lead.submitCount > 1 && <span className="np-newtag">Filled {lead.submitCount} times</span>}
                  </td>
                  <td className="c-st">
                    {lead.emailVerified || lead.callbackOnly ? (
                      <span className={`np-st dot st-${lead.status}`}>{STATUS_LABEL[lead.status]}</span>
                    ) : (
                      <span className="np-st st-pend">Email not verified</span>
                    )}
                  </td>
                  <td className={`c-asg${lead.assignedTo || !manager ? '' : ' none'}`}>
                    {lead.assignedTo ? (
                      <>
                        <span className="np-av sm">{initials(lead.assignedTo.name)}</span>
                        {lead.assignedTo.name.split(' ')[0]}
                      </>
                    ) : manager ? (
                      <span className="s">—</span>
                    ) : (
                      <span className="np-newtag">New · pick up</span>
                    )}
                  </td>
                  <td className={`c-fu${due.text === '—' ? ' none' : ''}`}>{due.due ? <span className="np-duepill">{due.text}</span> : due.text}</td>
                  <td className="c-act" onClick={(e) => e.stopPropagation()}>
                    <div className="np-acts">
                      <a className="np-ic" href={phoneHref(lead.mobile)} title="Call" onClick={() => pickUp(lead)}>
                        <PhoneIcon />
                      </a>
                      <a className="np-ic" href={waHref(lead)} target="_blank" rel="noreferrer" title="WhatsApp" onClick={() => pickUp(lead)}>
                        <WaIcon />
                      </a>
                      <button type="button" className="np-more" title="Open details" aria-label="Open details" onClick={() => open(lead.id)}>
                        <Icon name="dots" size={20} stroke={3} />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!loading && !data.items.length && <div className="np-empty">{mode === 'due' ? 'No follow-ups due. 🎉' : 'No leads match these filters.'}</div>}

        <div className="np-pager">
          <span className="np-count">
            <Icon name="list" size={15} />
            {data.total
              ? `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, data.total)} of ${data.total} lead${data.total === 1 ? '' : 's'}`
              : 'No leads'}
          </span>
          <span className="np-pgbtns">
            {pages > 1 && <small>Page {page} of {pages}</small>}
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page">
              <Icon name="left" size={18} stroke={2.4} />
            </button>
            <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page">
              <Icon name="right" size={18} stroke={2.4} />
            </button>
          </span>
        </div>
      </div>

      {openId && <LeadDrawer key={openId} id={openId} me={me} team={team} onClose={close} onSaved={onSaved} />}
    </>
  )
}

/* ---------------- sales team ---------------- */

// Manager only: each person's leads by stage. Tap a row to see their leads.
function TeamProgress() {
  const navigate = useNavigate()
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getTeamStats().then(setStats).catch((err) => setError(err.message))
  }, [])

  if (error) return <div className="np-alert">{error}</div>
  if (!stats) return <div className="np-spin" style={{ margin: '24px auto' }} />

  const rate = (s) => (s.leads ? `${Math.round((s.won / s.leads) * 100)}%` : '—')
  const cols = [
    ['leads', 'Leads'],
    ['called', 'Called'],
    ['demoGiven', 'Demo given'],
    ['followUp', 'Follow-up'],
    ['won', 'Won'],
    ['lost', 'Lost'],
    ['due', 'Due today'],
    ['wonMonth', 'Won this month'],
  ]

  return (
    <div className="np-tbl np-prog">
      <div className="np-tbl-head">
        <h3><Icon name="trophy" size={21} />Team progress</h3>
        <span className="np-count" title="New leads nobody has picked up yet">
          <Icon name="clock" size={15} />
          {stats.unassigned.leads} new waiting
        </span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Salesperson</th>
            {cols.map(([key, label]) => (
              <th key={key} className="num">{label}</th>
            ))}
            <th className="num">Win rate</th>
          </tr>
        </thead>
        <tbody>
          {stats.people.map((p) => (
            <tr key={p.id} onClick={() => navigate(`/sales?assigned=${p.id}`)} title={`See ${p.name}'s leads`} className={p.isActive ? '' : 'off'}>
              <td className="c-who">
                <span className="np-av sm">{initials(p.name)}</span>
                <span className="n">{p.name}</span>
                {!p.isActive && <span className="s"> (disabled)</span>}
              </td>
              {cols.map(([key, label]) => (
                <td key={key} data-l={label} className={`num k-${key}${key === 'due' && p.due ? ' hot' : ''}`}>
                  {p[key]}
                </td>
              ))}
              <td data-l="Win rate" className="num k-rate">{rate(p)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="np-prog-note">Counts are each person's leads by their stage today. Tap a person to see their leads.</p>
    </div>
  )
}

function TeamPage({ me, team, reloadTeam }) {
  const [form, setForm] = useState({ name: '', email: '', role: 'sales' })
  const [shown, setShown] = useState(null) // { title, user, password }
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const manager = me.role === 'manager'

  const act = async (action) => {
    setBusy(true)
    setError('')
    try {
      const result = await action()
      await reloadTeam()
      return result
    } catch (err) {
      setError(err.message)
      return null
    } finally {
      setBusy(false)
    }
  }

  const add = async (event) => {
    event.preventDefault()
    const result = await act(() => addSalesUser(form))
    if (result) {
      setShown({ title: 'Salesperson added', user: result.user, password: result.temporaryPassword })
      setForm({ name: '', email: '', role: 'sales' })
    }
  }

  return (
    <>
      <div className="np-head">
        <div>
          <h1>Sales team</h1>
          <p>{manager ? 'See each person\'s progress, add salespeople and manage their sign-in' : 'Everyone in the sales team'}</p>
        </div>
      </div>

      {manager && <TeamProgress />}
      {manager && <h3 className="np-subhead">Team members</h3>}

      {manager && (
        <form className="np-filters np-teamform" onSubmit={add} style={{ alignItems: 'center' }}>
          <input className="np-input grow" placeholder="Name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
          <input className="np-input grow" type="email" placeholder="Email (their sign-in)" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required />
          <select className="np-input" value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))} aria-label="Role">
            <option value="sales">Salesperson</option>
            <option value="manager">Manager</option>
          </select>
          <button className="np-btn sm" disabled={busy}>+ Add</button>
        </form>
      )}
      {error && <div className="np-alert">{error}</div>}

      <div className="np-team np-tbl">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              {manager && <th />}
            </tr>
          </thead>
          <tbody>
            {team.map((u) => (
              <tr key={u.id} style={{ cursor: 'default' }}>
                <td className="c-who">
                  <span className="np-av sm">{initials(u.name)}</span>
                  <span className="n">{u.name}</span>
                  {u.id === me.id && <span className="s"> (you)</span>}
                </td>
                <td className="c-mail">{u.email}</td>
                <td className="c-role">{u.role === 'manager' ? 'Manager' : 'Salesperson'}</td>
                <td className="c-st">{u.isActive ? <span className="np-st st-won">Active</span> : <span className="np-st st-lost">Disabled</span>}</td>
                {manager && (
                  <td className="c-act">
                    <div className="np-acts">
                      <button
                        type="button"
                        className="np-btn o sm"
                        disabled={busy}
                        onClick={async () => {
                          const result = await act(() => resetSalesUserPassword(u.id))
                          if (result) setShown({ title: 'New password', user: result.user, password: result.temporaryPassword })
                        }}
                      >
                        Reset password
                      </button>
                      {u.id !== me.id && (
                        <button type="button" className="np-btn o sm" disabled={busy} onClick={() => act(() => updateSalesUser(u.id, { isActive: !u.isActive }))}>
                          {u.isActive ? 'Disable' : 'Enable'}
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {shown && (
        <div className="np-modal">
          <div className="box">
            <h3 style={{ margin: 0, fontSize: 18 }}>{shown.title}</h3>
            <p style={{ fontSize: 13.5, color: 'var(--mut)', margin: '8px 0 0' }}>
              Share this with <b>{shown.user.name}</b> ({shown.user.email}). It is shown only once.
            </p>
            <div className="np-pw">{shown.password}</div>
            <p style={{ fontSize: 12.5, color: 'var(--mut)', margin: '10px 0 0' }}>Sign-in page: {window.location.origin}/sales/login</p>
            <button type="button" className="np-btn block" style={{ marginTop: 16 }} onClick={() => setShown(null)}>
              Done
            </button>
          </div>
        </div>
      )}
    </>
  )
}

/* ---------------- shell ---------------- */

export default function SalesApp() {
  const navigate = useNavigate()
  const [signedIn, setSignedIn] = useState(() => Boolean(getSalesToken()))
  const me = getSalesUser()
  const [team, setTeam] = useState([])
  const [dueCount, setDueCount] = useState(0)

  useEffect(() => {
    document.title = 'NidhiPay Sales — Demo Leads'
    const onOut = () => setSignedIn(false)
    window.addEventListener(SALES_SIGNED_OUT, onOut)
    return () => window.removeEventListener(SALES_SIGNED_OUT, onOut)
  }, [])

  const reloadTeam = useCallback(() => getTeam().then(setTeam).catch(() => {}), [])
  const reloadCounts = useCallback(() => getSummary().then((s) => setDueCount(s.followUpsDue)).catch(() => {}), [])

  useEffect(() => {
    if (!signedIn) return
    reloadTeam()
    reloadCounts()
  }, [signedIn, reloadTeam, reloadCounts])

  if (!signedIn || !me) return <Navigate to="/sales/login" replace />

  const signOut = () => {
    salesLogout()
    navigate('/sales/login', { replace: true })
  }

  return (
    <div className="np np-app">
      <aside className="np-side">
        <div className="np-sbrand">
          <img src="/nidhipay-logo.png" alt="" />
          <div>
            NidhiPay
            <span>Sales</span>
          </div>
        </div>
        <nav className="np-nav">
          <NavLink to="/sales" end className={({ isActive }) => (isActive ? 'on' : '')}>
            <Icon name="bars" size={19} stroke={2.6} /> Leads
          </NavLink>
          <NavLink to="/sales/follow-ups" className={({ isActive }) => (isActive ? 'on' : '')}>
            <Icon name="calendar" size={19} /> Follow-ups {dueCount > 0 && <b>{dueCount}</b>}
          </NavLink>
          <NavLink to="/sales/team" className={({ isActive }) => (isActive ? 'on' : '')}>
            <Icon name="users" size={19} /> Sales team
          </NavLink>
        </nav>
        <div className="np-me">
          <span className="np-av">{(me.name || '?').trim().charAt(0).toUpperCase()}</span>
          <div>
            {me.name}
            <button type="button" onClick={signOut}>
              Sign out <Icon name="logout" size={14} />
            </button>
          </div>
        </div>
      </aside>
      <main className="np-main">
        <Routes>
          <Route index element={<LeadsPage key="all" mode="all" me={me} team={team} reloadCounts={reloadCounts} />} />
          <Route path="follow-ups" element={<LeadsPage key="due" mode="due" me={me} team={team} reloadCounts={reloadCounts} />} />
          <Route path="team" element={<TeamPage me={me} team={team} reloadTeam={reloadTeam} />} />
          <Route path="*" element={<Navigate to="/sales" replace />} />
        </Routes>
      </main>
    </div>
  )
}
