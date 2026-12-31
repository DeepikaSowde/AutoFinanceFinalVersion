import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import '../demo/demo.css'
import { getSalesToken, salesLogin } from '../../services/demoApi'
import Icon from '../demo/icons'

export default function SalesLogin() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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
    <div className="np np-neo">
      <span className="blob a" />
      <span className="blob b" />
      <span className="blob c" />
      <span className="blob d" />
      <div className="dots" aria-hidden="true">
        {Array.from({ length: 16 }, (_, i) => <i key={i} />)}
      </div>

      <form className="np-neo-card" onSubmit={submit}>
        <img className="logo" src="/nidhipay-logo.png" alt="" />
        <div className="name">
          NidhiPay<span>Sales</span>
        </div>
        <h1>Sign in</h1>
        <div className="rule">Demo leads for the YazhSey sales team</div>

        <label className="np-neo-in">
          <Icon name="users" size={22} />
          <input type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Username or Email" aria-label="Username or Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="np-neo-in">
          <Icon name="lock" size={22} />
          <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Password" aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button type="button" className="eye" onClick={() => setShowPassword((s) => !s)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
            <Icon name={showPassword ? 'eye' : 'eyeOff'} size={22} />
          </button>
        </label>

        {error && <div className="np-alert">{error}</div>}

        <button className="np-neo-go" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign In'}
          {!busy && <i><Icon name="arrow" size={20} stroke={2.4} /></i>}
        </button>
      </form>
    </div>
  )
}
