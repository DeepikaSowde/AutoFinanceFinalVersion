import { useEffect, useMemo, useState } from 'react'
import './demo.css'
import { resendDemoEmail, submitDemoRequest } from '../../services/demoApi'
import { readAdSource, startAdTracking, trackLead } from '../../utils/adTracking'
import Icon from './icons'

const VEHICLES = [
  ['two_wheeler', 'Two wheeler'],
  ['three_wheeler', 'Three wheeler'],
  ['four_wheeler', 'Car'],
  ['commercial', 'Commercial'],
]
const RESEND_SECONDS = 60

export const Brand = ({ suffix, big }) => (
  <span className={`np-brand${big ? ' big' : ''}`}>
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


  const field = (key, label, icon, props = {}) => (
    <div className="np-f">
      <label className="np-flabel" htmlFor={`np-${key}`}>
        <Icon name={icon} size={17} />
        {label} *
      </label>
      <div className={`np-iwrap${errors[key] ? ' bad' : ''}`}>
        <Icon name={icon} size={17} />
        <input id={`np-${key}`} value={form[key]} onChange={set(key)} {...props} />
      </div>
      {errors[key] && <div className="np-err">{errors[key]}</div>}
    </div>
  )

  return (
    <div className="np np-l2">
      <div className="np-l2-wave a" />
      <div className="np-l2-wave b" />

      <section className="np-l2-hero">
        <Brand big />
        <h1>
          Run your vehicle finance business <span className="hl">from one app.</span>
        </h1>
        <p>Loans, EMIs, collections, penalties and accounts — on web and mobile, in Tamil &amp; English. Try it free for 30 days.</p>
        <div className="np-l2-feats">
          <div><i><Icon name="calendar" size={21} /></i>Auto EMI schedule, penalties &amp; balances</div>
          <div><i><Icon name="phone" size={21} /></i>Android app for collectors with Call &amp; WhatsApp</div>
          <div><i><Icon name="chart" size={21} /></i>Ledger, dashboards &amp; investor accounts</div>
          <div><i><Icon name="globe" size={21} /></i>Full Tamil &amp; English</div>
        </div>
        <div className="np-l2-trust">
          <span><Icon name="shield" size={19} />Secure cloud</span>
          <span><Icon name="android" size={19} />Web + Android</span>
          <span><Icon name="pin" size={19} />Made in Tamil Nadu</span>
        </div>
        <img className="np-l2-bikes" src="/demo/bikes.webp" alt="" />
      </section>

      <section className="np-l2-side">
        <form className="np-l2-card" onSubmit={submit} noValidate>
          <div className="np-l2-head">
            <Icon name="rocket" size={42} stroke={2} />
            <div>
              <h2>
                Book your <span>free demo</span>
              </h2>
              <div>Get started with NidhiPay today</div>
            </div>
          </div>

          <div className="np-l2-body">
            {field('name', 'Your name', 'user', { autoComplete: 'name', maxLength: 120, placeholder: 'Enter your name' })}
            {field('company', 'Finance company name', 'bank', { autoComplete: 'organization', maxLength: 180, placeholder: 'Enter finance company name' })}
            <div className="np-row2">
              {field('mobile', 'Mobile number', 'phone', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: 'Enter mobile number', maxLength: 16 })}
              {field('city', 'City', 'pin', { autoComplete: 'address-level2', maxLength: 80, placeholder: 'Enter city' })}
            </div>
            {field('email', 'Email', 'mail', { type: 'email', inputMode: 'email', autoComplete: 'email', maxLength: 254, placeholder: 'Enter your email' })}
            {!errors.email && <div className="np-hint">We&apos;ll send a link to this email to start your demo.</div>}

            <div className="np-l2-veh">
              <div className="np-flabel"><Icon name="car" size={19} />Vehicles you finance</div>
              <div className="np-l2-chips">
                {VEHICLES.map(([key, label]) => {
                  const on = form.vehicleTypes.includes(key)
                  return (
                    <button type="button" key={key} className={on ? 'on' : ''} onClick={() => toggleVehicle(key)} aria-pressed={on}>
                      {label}
                      {on && ' ✓'}
                    </button>
                  )
                })}
              </div>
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

            <button className="np-l2-go" disabled={busy}>
              {busy ? 'Sending…' : 'Get my free demo →'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
