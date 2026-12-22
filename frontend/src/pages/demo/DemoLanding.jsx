import { useEffect, useMemo, useState } from 'react'
import './demo.css'
import { resendDemoEmail, submitDemoRequest } from '../../services/demoApi'
import { readAdSource, startAdTracking, trackLead } from '../../utils/adTracking'

const VEHICLES = [
  ['two_wheeler', 'Two wheeler'],
  ['three_wheeler', 'Three wheeler'],
  ['four_wheeler', 'Car'],
  ['commercial', 'Commercial'],
]
const RESEND_SECONDS = 60

export const Brand = ({ suffix }) => (
  <span className="np-brand">
    <img src="/nidhipay-logo.png" alt="" />
    <span>
      Nidhi<b>Pay</b>
      {suffix && <small>{suffix}</small>}
    </span>
  </span>
)

const empty = { name: '', company: '', mobile: '', city: '', email: '', vehicleTypes: [], consent: true, website: '' }

const validate = (form) => {
  const errors = {}
  if (!form.name.trim()) errors.name = 'Enter your name.'
  if (!form.company.trim()) errors.company = 'Enter your finance company name.'
  const digits = form.mobile.replace(/[\s()-]/g, '').replace(/^(\+?91)(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '')
  if (!/^[6-9]\d{9}$/.test(digits)) errors.mobile = 'Enter a valid 10-digit mobile number.'
  if (!form.city.trim()) errors.city = 'Enter your city.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Enter a valid email address.'
  if (!form.consent) errors.consent = 'Please agree so our team can contact you.'
  return errors
}

export function CheckEmail({ email, onChange }) {
  const [wait, setWait] = useState(RESEND_SECONDS)
  const [note, setNote] = useState('')

  useEffect(() => {
    if (wait <= 0) return undefined
    const timer = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const resend = async () => {
    setNote('')
    try {
      await resendDemoEmail(email)
      setNote('Sent again. Please check your inbox and Spam folder.')
    } catch (error) {
      setNote(error.message)
    }
    setWait(RESEND_SECONDS)
  }

  return (
    <div className="np np-center">
      <Brand />
      <div className="np-card">
        <div className="ico">📩</div>
        <h2>Check your email</h2>
        <p>
          We sent a verification link to
          <br />
          <b style={{ color: 'var(--ink)' }}>{email}</b>
          <br />
          Click it to start your free demo.
        </p>
        <p style={{ fontSize: 12.5, marginTop: 18 }}>
          Didn&apos;t get it? Check Spam, or{' '}
          <button type="button" className="linkish" onClick={resend} disabled={wait > 0}>
            {wait > 0 ? `resend in 0:${String(wait).padStart(2, '0')}` : 'resend the email'}
          </button>
        </p>
        {onChange && (
          <p style={{ fontSize: 12.5 }}>
            Wrong email?{' '}
            <button type="button" className="linkish" onClick={onChange}>
              Change it
            </button>
          </p>
        )}
        {note && <div className="np-alert ok">{note}</div>}
      </div>
    </div>
  )
}

export default function DemoLanding() {
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [serverError, setServerError] = useState('')
  const [done, setDone] = useState(null) // { status, email }
  const ad = useMemo(() => readAdSource(), [])

  useEffect(() => {
    document.title = 'NidhiPay — Book a free demo'
    startAdTracking()
  }, [])

  const set = (key) => (event) => {
    const next = { ...form, [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }
    setForm(next)
    if (touched) setErrors(validate(next))
  }

  const toggleVehicle = (key) =>
    setForm((f) => ({
      ...f,
      vehicleTypes: f.vehicleTypes.includes(key) ? f.vehicleTypes.filter((k) => k !== key) : [...f.vehicleTypes, key],
    }))

  const submit = async (event) => {
    event.preventDefault()
    setTouched(true)
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    setServerError('')
    try {
      const result = await submitDemoRequest({ ...form, email: form.email.trim(), source: ad.source, utm: ad.utm })
      if (result.status !== 'already_verified') trackLead()
      setDone(result)
      window.scrollTo(0, 0)
    } catch (error) {
      setServerError(error.message)
    } finally {
      setBusy(false)
    }
  }

  if (done?.status === 'sent') return <CheckEmail email={done.email} onChange={() => setDone(null)} />

  if (done) {
    const already = done.status === 'already_verified'
    return (
      <div className="np np-center">
        <Brand />
        <div className="np-card">
          <div className="ico">{already ? '👋' : '📞'}</div>
          <h2>{already ? 'You already have a demo' : 'Thank you!'}</h2>
          <p>
            {already
              ? `${done.email} is already registered. Your demo login was emailed to you — please check your inbox. Our team will also call you.`
              : 'We could not send the verification email right now. Our team has your details and will call you shortly.'}
          </p>
          <p style={{ marginTop: 14 }}>
            Need help? Call <a href="tel:+917373114666">+91 73731 14666</a>
          </p>
        </div>
      </div>
    )
  }

  const field = (key, label, props = {}) => (
    <>
      <label className="np-label" htmlFor={`np-${key}`}>
        {label} *
      </label>
      <input id={`np-${key}`} className={`np-input${errors[key] ? ' bad' : ''}`} value={form[key]} onChange={set(key)} {...props} />
      {errors[key] && <div className="np-err">{errors[key]}</div>}
    </>
  )

  return (
    <div className="np np-land">
      <section className="np-hero">
        <Brand />
        <h1>
          Run your vehicle finance business <span>from one app.</span>
        </h1>
        <p>Loans, EMIs, collections, penalties and accounts — on web and mobile, in Tamil &amp; English. Try it free for 30 days.</p>
        <div className="np-ta">உங்கள் நிதி நிறுவனம் — இனி தமிழிலும்.</div>
        <div className="np-ticks">
          <div><em>✓</em>Auto EMI schedule, penalties &amp; balances</div>
          <div><em>✓</em>Android app for collectors with Call &amp; WhatsApp</div>
          <div><em>✓</em>Ledger, dashboards &amp; investor accounts</div>
          <div><em>✓</em>Full Tamil &amp; English</div>
        </div>
        <div className="np-trust">
          <span>🔒 Secure cloud</span>
          <span>📱 Web + Android</span>
          <span>Made in Tamil Nadu</span>
        </div>
      </section>

      <section className="np-formside">
        <form className="np-form" onSubmit={submit} noValidate>
          <h2>Book your free demo</h2>
          <div className="sub">30-day free trial · No card needed · Our team will call you</div>

          {field('name', 'Your name', { autoComplete: 'name', maxLength: 120 })}
          {field('company', 'Finance company name', { autoComplete: 'organization', maxLength: 180 })}
          <div className="np-row2">
            <div>{field('mobile', 'Mobile number', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '98765 43210', maxLength: 16 })}</div>
            <div>{field('city', 'City', { autoComplete: 'address-level2', maxLength: 80 })}</div>
          </div>
          {field('email', 'Email', { type: 'email', inputMode: 'email', autoComplete: 'email', maxLength: 254 })}
          {!errors.email && <div className="np-hint">We&apos;ll send a link to this email to start your demo.</div>}

          <span className="np-label">Vehicles you finance</span>
          <div className="np-chips">
            {VEHICLES.map(([key, label]) => (
              <button type="button" key={key} className={`np-chip${form.vehicleTypes.includes(key) ? ' on' : ''}`} onClick={() => toggleVehicle(key)} aria-pressed={form.vehicleTypes.includes(key)}>
                {label}
              </button>
            ))}
          </div>

          {/* Hidden from people; bots that fill it are ignored. */}
          <div className="np-hp" aria-hidden="true">
            <input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
          </div>

          <label className="np-check">
            <input type="checkbox" checked={form.consent} onChange={set('consent')} />
            <span>I agree to be contacted by YazhSey Technologies about NidhiPay by phone, WhatsApp and email.</span>
          </label>
          {errors.consent && <div className="np-err">{errors.consent}</div>}

          {serverError && <div className="np-alert">{serverError}</div>}

          <button className="np-btn block" style={{ marginTop: 18 }} disabled={busy}>
            {busy ? 'Sending…' : 'Get my free demo →'}
          </button>
          <div className="np-hint" style={{ textAlign: 'center', marginTop: 10 }}>
            Available in தமிழ் · English
          </div>
        </form>
      </section>
    </div>
  )
}
