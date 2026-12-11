import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { register } from '../../api.js'
import BrandPanel from '../../components/auth/BrandPanel.jsx'
import PasswordField from '../../components/auth/PasswordField.jsx'
import dotActive from '../../assets/dot-active.svg'
import dotInactive from '../../assets/dot-inactive.svg'
import './Auth.css'

const ROLES = {
  student: {
    path: '/register',
    name: 'Student',
    idLabel: 'Student ID number',
    idPlaceholder: 'e.g. 2023-01234',
    selects: [
      {
        name: 'program',
        label: 'Program',
        placeholder: 'Select program',
        options: ['BSIT'],
      },
      {
        name: 'yearLevel',
        label: 'Year level',
        placeholder: 'Select year',
        options: ['1st Year', '2nd Year', '3rd Year', '4th Year'],
      },
    ],
  },
  faculty: {
    path: '/register/faculty',
    name: 'Faculty',
    note: 'Faculty accounts are verified by the HR Office before activation.',
    idLabel: 'Employee ID number',
    idPlaceholder: 'e.g. FAC-2019-045',
    selects: [
      {
        name: 'department',
        label: 'Department',
        placeholder: 'Select department',
        options: ['College of Computer Studies'],
      },
      {
        name: 'position',
        label: 'Position',
        placeholder: 'Select position',
        options: ['Instructor', 'Assistant Professor', 'Associate Professor', 'Professor'],
      },
    ],
  },
}

// Form field name -> API field name.
const apiName = (name) => (name === 'idNumber' ? 'schoolId' : name)

export default function Register({ role }) {
  const details = ROLES[role]
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    idNumber: '',
    email: '',
    program: '',
    yearLevel: '',
    department: '',
    position: '',
    password: '',
    confirmPassword: '',
  })
  const navigate = useNavigate()
  const [agreed, setAgreed] = useState(false)
  const [message, setMessage] = useState('')
  // Errors from the API, by field name (API names: schoolId is shown in the idNumber field).
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
    setFieldErrors({ ...fieldErrors, [apiName(event.target.name)]: undefined })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage('')

    if (form.password !== form.confirmPassword) {
      setFieldErrors({ confirmPassword: 'Passwords do not match.' })
      return
    }

    // POST /api/auth/register. Only this role's details are sent (the API refuses the other role's).
    const roleDetails = Object.fromEntries(details.selects.map(({ name }) => [name, form[name]]))
    setSubmitting(true)
    try {
      const { message: done } = await register({
        role,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        schoolId: form.idNumber.trim(),
        ...roleDetails,
        password: form.password,
        confirmPassword: form.confirmPassword,
      })
      navigate('/login', { replace: true, state: { notice: done } })
    } catch (err) {
      setFieldErrors(err.fieldErrors?.() ?? {})
      setMessage(err.message)
      setSubmitting(false)
    }
  }

  // Shows the API's message for one field, linked to its input for screen readers.
  const errorFor = (name) => {
    const text = fieldErrors[apiName(name)]
    return text ? (
      <p className="field-error" id={`${name}-error`}>
        {text}
      </p>
    ) : null
  }
  const describe = (name) =>
    fieldErrors[apiName(name)]
      ? { 'aria-invalid': true, 'aria-describedby': `${name}-error` }
      : {}

  return (
    <div className="auth-page">
      <BrandPanel text="Create your account to start requesting gate passes — it only takes a minute." />

      <main className="form-panel form-panel-compact">
        <form className="auth-form auth-form-compact" onSubmit={handleSubmit}>
          <header className="form-header">
            <h1>Create your account</h1>
            <p>Choose your role, then fill in your details.</p>
          </header>

          <div className="field">
            <p className="field-label">I am registering as</p>
            <div className="role-toggle">
              {Object.entries(ROLES).map(([key, { path, name }]) =>
                key === role ? (
                  <span key={key} className="role-option role-option-active" aria-current="true">
                    <img src={dotActive} alt="" width="8" height="8" />
                    {name}
                  </span>
                ) : (
                  <Link key={key} className="role-option" to={path}>
                    <img src={dotInactive} alt="" width="8" height="8" />
                    {name}
                  </Link>
                ),
              )}
            </div>
          </div>

          {details.note && <p className="form-note">{details.note}</p>}

          <div className="field-row">
            <div className="field">
              <label htmlFor="firstName">First name</label>
              <div className="input-box">
                <input
                  id="firstName"
                  name="firstName"
                  placeholder="e.g. Juan"
                  autoComplete="given-name"
                  required
                  value={form.firstName}
                  onChange={handleChange}
                  {...describe('firstName')}
                />
              </div>
              {errorFor('firstName')}
            </div>
            <div className="field">
              <label htmlFor="lastName">Last name</label>
              <div className="input-box">
                <input
                  id="lastName"
                  name="lastName"
                  placeholder="e.g. Dela Cruz"
                  autoComplete="family-name"
                  required
                  value={form.lastName}
                  onChange={handleChange}
                  {...describe('lastName')}
                />
              </div>
              {errorFor('lastName')}
            </div>
          </div>

          <div className="field">
            <label htmlFor="idNumber">{details.idLabel}</label>
            <div className="input-box">
              <input
                id="idNumber"
                name="idNumber"
                placeholder={details.idPlaceholder}
                required
                value={form.idNumber}
                onChange={handleChange}
                {...describe('idNumber')}
              />
            </div>
            {errorFor('idNumber')}
          </div>

          <div className="field">
            <label htmlFor="email">ADNU email address</label>
            <div className="input-box">
              <input
                id="email"
                name="email"
                type="email"
                placeholder="name@adnu.edu.ph"
                autoComplete="username"
                pattern=".+@(.+\.)?adnu\.edu\.ph"
                title="Use your ADNU email address, such as name@adnu.edu.ph"
                required
                value={form.email}
                onChange={handleChange}
                {...describe('email')}
              />
            </div>
            {errorFor('email')}
          </div>

          <div className="field-row">
            {details.selects.map(({ name, label, placeholder, options }) => (
              <div className="field" key={name}>
                <label htmlFor={name}>{label}</label>
                <div className="input-box select-box">
                  <select
                    id={name}
                    name={name}
                    required
                    value={form[name]}
                    onChange={handleChange}
                    {...describe(name)}
                  >
                    <option value="" disabled hidden>
                      {placeholder}
                    </option>
                    {options.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </div>
                {errorFor(name)}
              </div>
            ))}
          </div>

          <div className="field-row">
            <PasswordField
              label="Password"
              name="password"
              placeholder="Create password"
              autoComplete="new-password"
              pattern="(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}"
              title="Use at least 8 characters with a mix of letters, numbers and symbols"
              value={form.password}
              onChange={handleChange}
              {...describe('password')}
            />
            <PasswordField
              label="Confirm password"
              name="confirmPassword"
              placeholder="Re-enter password"
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={handleChange}
              {...describe('confirmPassword')}
            />
          </div>
          {errorFor('password')}
          {errorFor('confirmPassword')}

          <p className="form-hint">
            Use at least 8 characters with a mix of letters, numbers &amp; symbols.
          </p>

          <label className="check">
            <input
              type="checkbox"
              required
              checked={agreed}
              onChange={(event) => setAgreed(event.target.checked)}
            />
            <span>
              I agree to the{' '}
              <a className="link" href="/terms" target="_blank" rel="noreferrer">
                Terms of Use
              </a>{' '}
              and{' '}
              <a className="link" href="/privacy" target="_blank" rel="noreferrer">
                Privacy Policy
              </a>
              .
            </span>
          </label>

          {message && (
            <p className="form-message form-message-error" role="alert">
              {message}
            </p>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Creating account…' : `Create ${details.name.toLowerCase()} account`}
          </button>

          <p className="register">
            Already have an account?{' '}
            <Link className="link" to="/login">
              Sign in
            </Link>
          </p>
        </form>
      </main>
    </div>
  )
}
