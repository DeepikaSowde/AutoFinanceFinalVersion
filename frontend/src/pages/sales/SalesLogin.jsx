import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import '../demo/demo.css'
import { getSalesToken, salesLogin } from '../../services/demoApi'
import { Brand } from '../demo/DemoLanding'

export default function SalesLogin() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.title = 'NidhiPay Sales — Sign in'
  }, [])

  if (getSalesToken()) return <Navigate to="/sales" replace />

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await salesLogin(email.trim(), password)
      navigate('/sales', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="np np-login">
      <form className="box" onSubmit={submit}>
        <Brand suffix="Sales" />
        <div style={{ fontSize: 20, fontWeight: 700, marginTop: 20 }}>Sign in</div>
        <div style={{ fontSize: 13, color: 'var(--mut)' }}>Demo leads for the YazhSey sales team</div>
        <label className="np-label" htmlFor="s-email">Email</label>
        <input id="s-email" className="np-input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <label className="np-label" htmlFor="s-pw">Password</label>
        <input id="s-pw" className="np-input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <div className="np-alert">{error}</div>}
        <button className="np-btn block" style={{ marginTop: 18 }} disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  )
}
