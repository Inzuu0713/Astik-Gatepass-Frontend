import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { createVehicle, getMyApplications, getMyVehicles, submitApplication, updateMe, uploadDocument } from '../../../api'
import { useAuth } from '../../../context/AuthContext'
import { DOCUMENTS, DOCUMENT_ACCEPT, checkDocumentFile, localMobile, shortRef } from '../../../utils'
import './VehicleRegistration.css'

const REQUIRED = 'Please complete this field.'

// Same rules as the backend validators (vehicles.schemas.js, common.schemas.js).
const PLATE_PATTERN = /^[A-Za-z0-9 -]{3,15}$/
const DETAIL_PATTERN = /^[A-Za-z0-9 .'&/-]*$/
const DETAIL_MESSAGE = 'Use letters, numbers, spaces and . \' & / - only.'
// backend LICENSE_NUMBER_*: 5–20 letters, numbers or hyphens once spaces are removed.
const LICENSE_PATTERN = /^[A-Za-z0-9-]{5,20}$/

// `account: true` fields come from the signed-in account and are shown read-only:
// the API always takes the vehicle owner from the session, never from the form.
// `api` names the API field each input is sent as (POST /vehicles, or PATCH /users/me for the number).
const FIELDS = [
  { name: 'schoolId', label: 'Student / Faculty ID', account: true },
  { name: 'fullName', label: 'Full name', account: true },
  {
    name: 'vehicleType',
    api: 'type',
    label: 'Vehicle type',
    placeholder: 'Select vehicle type',
    // Values = backend VEHICLE_TYPES
    options: ['Car', 'Motorcycle', 'Tricycle', 'Van', 'Other'],
  },
  {
    name: 'plateNumber',
    api: 'plateNumber',
    label: 'Plate number',
    placeholder: 'e.g. ABC 1234…',
    pattern: PLATE_PATTERN,
    message: 'Use 3 to 15 letters, numbers, spaces or hyphens.',
    autoCapitalize: 'characters',
  },
  { name: 'make', api: 'make', label: 'Vehicle make', placeholder: 'e.g. Toyota…', maxLength: 40, pattern: DETAIL_PATTERN, message: DETAIL_MESSAGE },
  { name: 'model', api: 'model', label: 'Vehicle model', placeholder: 'e.g. Vios…', maxLength: 40, pattern: DETAIL_PATTERN, message: DETAIL_MESSAGE },
  { name: 'color', api: 'color', label: 'Vehicle color', placeholder: 'e.g. White…', maxLength: 30, pattern: DETAIL_PATTERN, message: DETAIL_MESSAGE },
  // Saved on the account (PATCH /users/me): the licence belongs to the driver, not the vehicle.
  {
    name: 'licenseNumber',
    api: 'licenseNumber',
    label: 'Driver’s license number',
    placeholder: 'e.g. N01-23-456789…',
    autoCapitalize: 'characters',
    maxLength: 24,
    pattern: LICENSE_PATTERN,
    message: 'Use 5 to 20 letters, numbers or hyphens.',
  },
  {
    name: 'contactNumber',
    api: 'contactNumber',
    label: 'Contact number',
    placeholder: '09XX XXX XXXX',
    type: 'tel',
    autoComplete: 'tel',
    inputMode: 'tel',
    pattern: /^09\d{2}[ -]?\d{3}[ -]?\d{4}$/,
    message: 'Enter an 11-digit mobile number starting with 09.',
  },
]

// The 4 required documents, uploaded after the application is created
// (PUT /sticker-applications/:id/documents/:type). Input names are prefixed so the
// "schoolId" document can't clash with the "schoolId" account field.
const UPLOADS = DOCUMENTS.map(({ type, label }) => ({ name: `doc-${type}`, type, label }))

// API field name -> form field name, for showing server errors next to the right input.
const FORM_NAME = Object.fromEntries(FIELDS.filter((f) => f.api).map((f) => [f.api, f.name]))

const normalizePlate = (v) => v.trim().toUpperCase().replace(/\s+/g, ' ')
const normalizeLicense = (v) => v.trim().toUpperCase().replace(/\s+/g, '')

function findErrors(values, files) {
  const errors = {}
  for (const { name, pattern, message, account } of FIELDS) {
    if (account) continue
    const value = (values[name] ?? '').trim()
    if (!value) errors[name] = REQUIRED
    else if (pattern && !pattern.test(name === 'licenseNumber' ? normalizeLicense(value) : value)) errors[name] = message
  }
  for (const { name } of UPLOADS) {
    const problem = files[name] ? checkDocumentFile(files[name]) : REQUIRED
    if (problem) errors[name] = problem
  }
  return errors
}

export default function VehicleRegistration() {
  const { user, setUser } = useAuth()
  const [values, setValues] = useState({})
  const [files, setFiles] = useState({})
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [progress, setProgress] = useState('') // e.g. "Uploading documents (2 of 4)…"
  const [submitted, setSubmitted] = useState(null) // { application, failedUploads: [label] }
  const hasErrors = Object.values(errors).some(Boolean) || Boolean(formError)

  // The saved number and licence are shown until the user types different ones.
  const savedNumber = localMobile(user?.contactNumber)
  const savedLicense = user?.licenseNumber ?? ''
  const current = {
    ...values,
    contactNumber: values.contactNumber ?? savedNumber,
    licenseNumber: values.licenseNumber ?? savedLicense,
  }

  // Warn before leaving the page with unsent input (closing the tab, reloading).
  const dirty = !submitted && (Object.values(values).some((v) => String(v ?? '').trim()) || Object.keys(files).length > 0)
  useEffect(() => {
    if (!dirty) return undefined
    const warn = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const accountValue = { schoolId: user?.schoolId ?? '', fullName: user?.fullName ?? '' }

  function handleChange(event) {
    const { name, value } = event.target
    setValues({ ...values, [name]: value })
    setErrors({ ...errors, [name]: undefined })
  }

  function handleFile(event) {
    const { name, files: chosen } = event.target
    const file = chosen[0]
    setFiles({ ...files, [name]: file })
    // Check size and type straight away, so a 10 MB phone photo is caught before submitting.
    setErrors({ ...errors, [name]: file ? checkDocumentFile(file) || undefined : REQUIRED })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    setFormError('')
    const found = findErrors(current, files)
    setErrors(found)

    const [firstInvalid] = Object.keys(found)
    if (firstInvalid) {
      form.elements[firstInvalid].focus()
      return
    }

    setSubmitting(true)
    setProgress('Saving your details…')
    try {
      // 1. Save the mobile number and licence on the account if they changed (one PATCH /api/users/me).
      const profile = {}
      if (current.contactNumber.trim() !== savedNumber) profile.contactNumber = current.contactNumber.trim()
      const license = normalizeLicense(current.licenseNumber)
      if (license !== savedLicense) profile.licenseNumber = license
      if (Object.keys(profile).length) setUser(await updateMe(profile))

      // 2. Register the vehicle (POST /api/vehicles). If this plate is already one of the
      //    user's vehicles (e.g. after a rejected or expired sticker), apply for that one.
      const plate = normalizePlate(values.plateNumber)
      const [mine, myApplications] = await Promise.all([getMyVehicles(), getMyApplications('pending')])
      const vehicle =
        mine.find((v) => v.plateNumber === plate) ??
        (await createVehicle({
          plateNumber: plate,
          type: values.vehicleType,
          make: values.make.trim(),
          model: values.model.trim(),
          color: values.color.trim(),
        }))

      // 3. Apply for the campus sticker (POST /api/sticker-applications). If an earlier attempt
      //    already created a pending application for this vehicle (e.g. an upload failed), reuse it.
      setProgress('Sending your application…')
      const application =
        myApplications.find((a) => a.vehicleId === vehicle.id) ?? (await submitApplication(vehicle.id))

      // 4. Upload the 4 documents, one per request (Vercel allows at most 4.5 MB per request).
      //    A failed upload doesn't undo the application: it can be retried on Application Status.
      const failedUploads = []
      for (const [index, { name, type, label }] of UPLOADS.entries()) {
        setProgress(`Uploading documents (${index + 1} of ${UPLOADS.length})…`)
        try {
          await uploadDocument(application.id, type, files[name])
        } catch (err) {
          failedUploads.push(`${label}: ${err.message}`)
        }
      }
      setSubmitted({ application, failedUploads })
    } catch (err) {
      const byField = Object.fromEntries(
        Object.entries(err.fieldErrors?.() ?? {}).map(([api, msg]) => [FORM_NAME[api] ?? api, msg]),
      )
      setErrors(byField)
      setFormError(err.message)
      const [first] = Object.keys(byField)
      if (first && form.elements[first]) form.elements[first].focus()
    } finally {
      setSubmitting(false)
      setProgress('')
    }
  }

  const errorProps = (name) => ({
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  })

  const errorText = (name) =>
    errors[name] && (
      <p className="vr-error" id={`${name}-error`}>
        {errors[name]}
      </p>
    )

  return (
    <div className="vr-page">
      <header className="page-header">
        <h1>Register your vehicle</h1>
        <p>Complete the required fields to submit your registration.</p>
      </header>

      {submitted ? (
        <section className="vr-card vr-success">
          <span className="vr-success-icon" aria-hidden="true">
            ✓
          </span>
          <h2>Registration submitted</h2>
          <p>Your sticker application for {submitted.application.vehicle?.plateNumber} has been received.</p>
          <div className="vr-reference">
            <span>Reference number</span>
            <strong>{shortRef(submitted.application.id)}</strong>
          </div>
          {submitted.failedUploads.length > 0 ? (
            <div className="vr-alert vr-success-warning" role="alert">
              <span className="vr-alert-icon" aria-hidden="true">
                !
              </span>
              <div>
                <p className="vr-alert-title">Some documents didn’t upload</p>
                <ul className="vr-failed-list">
                  {submitted.failedUploads.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
                <p>Upload them on Application Status. Your application can’t be approved until all 4 are there.</p>
              </div>
            </div>
          ) : (
            <p className="vr-success-note">All 4 documents were uploaded. You will be notified via email once it’s reviewed.</p>
          )}
          <Link className="vr-submit vr-success-link" to="/application-status">
            View application status
          </Link>
        </section>
      ) : (
        <>
          {user && !user.roleVerified && (
            <div className="vr-alert vr-alert-info" role="note">
              <span className="vr-alert-icon" aria-hidden="true">
                i
              </span>
              <div>
                <p className="vr-alert-title">Faculty role not confirmed yet</p>
                <p>An admin must confirm your faculty role before you can apply for a sticker.</p>
              </div>
            </div>
          )}

          {hasErrors && (
            <div className="vr-alert" role="alert">
              <span className="vr-alert-icon" aria-hidden="true">
                !
              </span>
              <div>
                <p className="vr-alert-title">{formError ? 'Your registration was not sent' : 'Please check the form'}</p>
                <p>{formError || 'Some required information is missing or invalid.'}</p>
              </div>
            </div>
          )}

          <form className="vr-card" onSubmit={handleSubmit} noValidate>
            <h2>Vehicle information</h2>
            <p className="vr-note">Fields marked with * are required.</p>

            <div className="vr-grid">
              {FIELDS.map(({ name, label, placeholder, options, type, autoComplete, account, maxLength, inputMode, autoCapitalize }) => (
                <div className={errors[name] ? 'vr-field vr-field-error' : 'vr-field'} key={name}>
                  <label htmlFor={name}>
                    {label}
                    {!account && ' *'}
                  </label>
                  {account ? (
                    <input id={name} name={name} type="text" value={accountValue[name]} readOnly aria-describedby="account-note" />
                  ) : options ? (
                    <select
                      id={name}
                      name={name}
                      required
                      value={values[name] ?? ''}
                      onChange={handleChange}
                      {...errorProps(name)}
                    >
                      <option value="" disabled hidden>
                        {placeholder}
                      </option>
                      {options.map((option) => (
                        <option key={option} value={option.toLowerCase()}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={name}
                      name={name}
                      type={type ?? 'text'}
                      placeholder={placeholder}
                      autoComplete={autoComplete ?? 'off'}
                      inputMode={inputMode}
                      autoCapitalize={autoCapitalize}
                      maxLength={maxLength}
                      spellCheck={false}
                      required
                      value={current[name] ?? ''}
                      onChange={handleChange}
                      {...errorProps(name)}
                    />
                  )}
                  {errorText(name)}
                </div>
              ))}
            </div>
            <p className="vr-note" id="account-note">
              Your ID and name come from your account.
            </p>

            <h2 className="vr-uploads-title">Required documents</h2>
            <p className="vr-note" id="upload-note">
              PDF, JPG or PNG, up to 4&nbsp;MB each. Take clear photos; shrink large phone photos first.
            </p>
            <div className="vr-uploads">
              {UPLOADS.map(({ name, label }) => (
                <div className={errors[name] ? 'vr-field vr-field-error' : 'vr-field'} key={name}>
                  <label htmlFor={name}>{label} *</label>
                  <div className="vr-upload">
                    <input
                      id={name}
                      name={name}
                      type="file"
                      accept={DOCUMENT_ACCEPT}
                      required
                      onChange={handleFile}
                      {...errorProps(name)}
                      aria-describedby={[errors[name] && `${name}-error`, 'upload-note'].filter(Boolean).join(' ')}
                    />
                    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                      <path d="M12 16V4m0 0L7 9m5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
                    </svg>
                    <span>{files[name]?.name ?? 'Choose a file'}</span>
                  </div>
                  {errorText(name)}
                </div>
              ))}
            </div>

            <div className="vr-actions">
              <button type="submit" className="vr-submit" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit registration'}
              </button>
              <p className="vr-progress" role="status" aria-live="polite">
                {progress}
              </p>
              {hasErrors && <p className="vr-footnote">Required fields are marked in red.</p>}
            </div>
          </form>
        </>
      )}
    </div>
  )
}
