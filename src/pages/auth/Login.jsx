import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import BrandPanel from '../../components/auth/BrandPanel.jsx'
import PasswordField from '../../components/auth/PasswordField.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { homeFor } from '../../utils.js'
import './Auth.css'

// Sign-in for students, faculty and gate guards (POST /api/auth/login). Admins use /admin/login.
export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // TODO(backend gap #11): "Remember me" isn't supported by the API yet; the login cookie
  // always ends when the browser closes. Kept in the UI until the backend adds it.
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // Message passed from the sign-up page ("Account created...").
  const notice = location.state?.notice

  if (user) return <Navigate to={homeFor(user.role)} replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const me = await login(email, password, 'member')
      navigate(homeFor(me.role), { replace: true })
    } catch (err) {
      setError(err.message)
      setPassword('')
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <BrandPanel text="Your digital pass to a safer, faster campus. Sign in to request and manage your gate passes." />

      <main className="form-panel">
        <form className="auth-form" onSubmit={handleSubmit}>
          <header className="form-header">
            <h1>Welcome back</h1>
            <p>Sign in with your ADNU account to manage your gate passes.</p>
          </header>

          {notice && !error && (
            <p className="form-message form-message-ok" role="status">
              {notice}
            </p>
          )}
          {error && (
            <p className="form-message form-message-error" role="alert">
              {error}
            </p>
          )}

          <div className="field">
            <label htmlFor="email">Email address</label>
            <div className="input-box">
              <input
                id="email"
                type="email"
                placeholder="name@adnu.edu.ph"
                autoComplete="username"
                autoFocus
                required
                spellCheck={false}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
          </div>

          <PasswordField
            label="Password"
            name="password"
            placeholder="Enter your password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          <div className="form-options">
            <label className="check">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
              />
              Remember me
            </label>
            {/* TODO(backend gap #5): no password-reset endpoint yet. */}
            <Link className="link" to="/forgot-password">
              Forgot password?
            </Link>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>

          <div className="divider">or</div>

          <Link className="btn btn-secondary" to="/admin/login">
            Sign in as Administrator
          </Link>

          <p className="register">
            Don't have an account?{' '}
            <Link className="link" to="/register">
              Create an account
            </Link>
          </p>
        </form>
      </main>
    </div>
  )
}
