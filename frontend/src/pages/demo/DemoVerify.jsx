import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import './demo.css'
import { resendDemoEmail, verifyDemoEmail } from '../../services/demoApi'
import { startAdTracking, trackVerified } from '../../utils/adTracking'
import { Brand } from './DemoLanding'

const APP_URL = import.meta.env.VITE_LENDER_APP_URL || 'https://auto-finance-final-version.vercel.app'

export default function DemoVerify() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [state, setState] = useState({ phase: 'loading' })
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
  const ran = useRef(false)

  useEffect(() => {
    document.title = 'NidhiPay — Verify your email'
    startAdTracking()
    // Strict mode runs effects twice in development; verify only once.
    if (ran.current) return
    ran.current = true
    if (!token) {
      setState({ phase: 'error', message: 'This link is not complete. Please open the link from your email again.' })
      return
    }
    verifyDemoEmail(token)
      .then((result) => {
        if (result.status === 'verified') trackVerified()
        setState({ phase: result.status, demoCreated: result.demoCreated, email: result.email })
      })
      .catch((error) => setState({ phase: 'error', message: error.message, expired: error.code === 'LINK_EXPIRED' }))
  }, [token])

  const resend = async (event) => {
    event.preventDefault()
    setNote('')
    try {
      await resendDemoEmail(email.trim())
      setNote('If that email asked for a demo, a new link is on its way. Check your inbox and Spam folder.')
    } catch (error) {
      setNote(error.message)
    }
  }

  let body
  if (state.phase === 'loading') {
    body = (
      <>
        <div className="np-spin" />
        <h2>Verifying your email…</h2>
        <p>Setting up your demo. This takes a few seconds.</p>
      </>
    )
  } else if (state.phase === 'verified' || state.phase === 'already_verified') {
    const ready = state.phase === 'already_verified' || state.demoCreated
    body = (
      <>
        <div className="ico">🎉</div>
        <h2>{ready ? 'Your demo is ready!' : 'Email verified!'}</h2>
        <p>
          {ready
            ? 'We have created your 30-day NidhiPay demo with sample loans and customers. Your login details are sent to your email.'
            : 'Thank you. Our team is setting up your demo and will send your login details shortly.'}
        </p>
        {ready && (
          <a className="np-btn block" style={{ marginTop: 20 }} href={APP_URL}>
            Open NidhiPay →
          </a>
        )}
        <p style={{ fontSize: 13, marginTop: 14 }}>📞 Our team will call you within 1 working day to show you around.</p>
      </>
    )
  } else {
    body = (
      <>
        <div className="ico">{state.expired ? '⏰' : '⚠️'}</div>
        <h2>{state.expired ? 'This link has expired' : 'We could not verify this link'}</h2>
        <p>{state.message}</p>
        <form onSubmit={resend} style={{ marginTop: 16, textAlign: 'left' }}>
          <label className="np-label" htmlFor="np-resend">
            Your email — we&apos;ll send a new link
          </label>
          <input id="np-resend" className="np-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <button className="np-btn block" style={{ marginTop: 12 }}>
            Send a new link
          </button>
        </form>
        {note && <div className="np-alert ok">{note}</div>}
      </>
    )
  }

  return (
    <div className="np np-center">
      <Brand />
      <div className="np-card">{body}</div>
    </div>
  )
}
