import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getMyApplications, stickerQrUrl, uploadDocument } from '../../../api'
import {
  APPLICATION_STATUS,
  DOCUMENTS,
  DOCUMENT_ACCEPT,
  VEHICLE_TYPE_LABEL,
  checkDocumentFile,
  formatAllowedDays,
  formatBytes,
  formatDate,
  formatLongDateTime,
  makeModel,
  shortRef,
} from '../../../utils'
import './ApplicationStatus.css'

const STEPS = [
  { title: 'Submitted', text: 'Your application was received.' },
  { title: 'Under review', text: 'The security office is checking your application.' },
  { title: 'Approved', text: 'Your application has been approved.' },
  { title: 'Sticker released', text: 'Claim your sticker at the security office.' },
]

// Which step is "current" for each API status. Approved = waiting to claim the sticker.
const CURRENT_STEP = { pending: 1, approved: 3, rejected: 1, expired: 4 }

// The 4 documents (GET /sticker-applications/mine -> requirements). While the application is
// pending, a missing or wrong file can be uploaded or replaced here (PUT .../documents/:type).
function Requirements({ application, onUploaded }) {
  const [busy, setBusy] = useState('') // the type being uploaded
  const [errors, setErrors] = useState({})
  const [announce, setAnnounce] = useState('') // read out by screen readers after an upload
  const editable = application.status === 'pending'

  async function handleFile(type, event) {
    const input = event.target
    const file = input.files[0]
    input.value = '' // so choosing the same file again still fires onChange
    if (!file) return
    const problem = checkDocumentFile(file)
    setErrors((e) => ({ ...e, [type]: problem }))
    if (problem) return
    setBusy(type)
    try {
      const document = await uploadDocument(application.id, type, file)
      onUploaded(type, document)
      setAnnounce(`${DOCUMENTS.find((d) => d.type === type)?.label} uploaded.`)
    } catch (err) {
      setErrors((e) => ({ ...e, [type]: err.message }))
    } finally {
      setBusy('')
    }
  }

  return (
    <section className="as-card">
      <h2>Requirements</h2>
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>
      {editable && (
        <p className="as-req-note" id="as-req-note">
          All 4 are needed before approval. PDF, JPG or PNG, up to 4&nbsp;MB each.
        </p>
      )}
      <ul className="as-requirements">
        {DOCUMENTS.map(({ type, label }) => {
          const doc = application.requirements?.[type]
          const inputId = `as-file-${type}`
          return (
            <li key={type}>
              <div className="as-req-row">
                <span>{label}</span>
                {doc ? (
                  <span className="as-req as-req-ok">Uploaded</span>
                ) : (
                  <span className="as-req as-req-missing">Missing</span>
                )}
              </div>
              {(doc || editable) && (
                <div className="as-req-actions">
                  {doc && (
                    <a className="as-req-link" href={doc.url} download>
                      Download<span className="sr-only"> {label}</span>
                      {doc.sizeBytes ? ` (${formatBytes(doc.sizeBytes)})` : ''}
                    </a>
                  )}
                  {editable && (
                    <>
                      <input
                        id={inputId}
                        className="sr-only"
                        type="file"
                        accept={DOCUMENT_ACCEPT}
                        disabled={Boolean(busy)}
                        onChange={(event) => handleFile(type, event)}
                        aria-describedby={[errors[type] && `${inputId}-error`, 'as-req-note'].filter(Boolean).join(' ')}
                      />
                      {/* The label after the input, so the input's keyboard focus can be shown on it (CSS). */}
                      <label className="as-req-upload" htmlFor={inputId} aria-disabled={Boolean(busy) || undefined}>
                        {busy === type ? 'Uploading…' : doc ? 'Replace' : 'Upload'}
                        <span className="sr-only"> {label}</span>
                      </label>
                    </>
                  )}
                </div>
              )}
              {errors[type] && (
                <p className="as-req-error" id={`${inputId}-error`} role="alert">
                  {errors[type]}
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function stepState(index, current) {
  if (index < current) return 'done'
  if (index === current) return 'current'
  return 'upcoming'
}

const NEXT_TEXT = {
  pending:
    'The security office is reviewing your application. You will be notified via email once it’s reviewed. Bring your school ID when you claim your sticker.',
  approved: 'Your sticker is ready. Claim it at the security office and bring your school ID.',
  rejected: 'Fix the problem described above, then apply again for the same vehicle.',
  expired: 'This sticker has expired. Apply again to renew it.',
}

function Header() {
  return (
    <header className="page-header">
      <h1>Application Status</h1>
      <p>Track the progress of your car sticker application.</p>
    </header>
  )
}

export default function ApplicationStatus() {
  const [applications, setApplications] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getMyApplications()
      .then(setApplications)
      .catch((err) => setError(err.message))
  }, [])

  if (error) {
    return (
      <>
        <Header />
        <section className="as-card as-empty" role="alert">
          <h2>Couldn’t load your application</h2>
          <p>{error}</p>
        </section>
      </>
    )
  }

  if (!applications) {
    return (
      <>
        <Header />
        <p className="as-loading" role="status">
          Loading…
        </p>
      </>
    )
  }

  // Newest first (the API sorts them).
  const application = applications[0]
  if (!application) {
    return (
      <>
        <Header />
        <section className="as-card as-empty">
          <h2>No application yet</h2>
          <p>Apply for a car sticker to see its status here.</p>
          <Link className="as-button" to="/vehicle-registration">
            Apply for Car Sticker
          </Link>
        </section>
      </>
    )
  }

  const { id, status, createdAt, vehicle, stickerNumber, expiresAt, rejectionReason, allowedDays } = application

  // Show a fresh upload without reloading the page.
  function handleUploaded(type, document) {
    setApplications((list) =>
      list.map((a) => (a.id === id ? { ...a, requirements: { ...a.requirements, [type]: document } } : a)),
    )
  }
  const currentStep = CURRENT_STEP[status] ?? 1
  const details = [
    { label: 'Vehicle type', value: VEHICLE_TYPE_LABEL[vehicle?.type] ?? vehicle?.type },
    { label: 'Plate number', value: vehicle?.plateNumber },
    { label: 'Make and model', value: makeModel(vehicle) },
    { label: 'Color', value: vehicle?.color || '—' },
    { label: 'Sticker restriction', value: status === 'approved' ? formatAllowedDays(allowedDays) : '—' },
    { label: 'Sticker number', value: stickerNumber ? <span translate="no">{stickerNumber}</span> : '—' },
    { label: 'Sticker validity', value: expiresAt ? `Until ${formatDate(expiresAt)}` : '—' },
  ]

  return (
    <>
      <Header />

      <div className="as-stack">
        <section className="as-card as-summary">
          <div>
            <p className="as-label">Reference number</p>
            <p className="as-reference">{shortRef(id)}</p>
            <p className="as-date">Submitted on {formatLongDateTime(createdAt)}</p>
          </div>
          <span className={`as-status as-status-${status}`}>{APPLICATION_STATUS[status] ?? status}</span>
        </section>

        {status === 'rejected' && (
          <section className="as-card as-reason" aria-labelledby="as-reason-title">
            <h2 id="as-reason-title">Why it wasn’t approved</h2>
            {/* Shown as text, never as HTML (backend docs). React escapes it. */}
            <p className="as-reason-text">{rejectionReason}</p>
            <Link className="as-button" to="/vehicle-registration">
              Apply again
            </Link>
          </section>
        )}

        <section className="as-card">
          <h2>Progress</h2>
          <ol className="as-steps">
            {STEPS.map(({ title, text }, index) => {
              const state = stepState(index, currentStep)
              const failed = status === 'rejected' && index === 1
              return (
                <li
                  key={title}
                  className={`as-step as-step-${failed ? 'failed' : state}`}
                  aria-current={state === 'current' ? 'step' : undefined}
                >
                  <span className="as-step-marker" aria-hidden="true">
                    {failed ? '!' : state === 'done' ? '✓' : index + 1}
                  </span>
                  <div>
                    <p className="as-step-title">{failed ? 'Not approved' : title}</p>
                    <p className="as-step-text">{failed ? 'See the reason above.' : text}</p>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        <div className="as-grid">
          <section className="as-card">
            <h2>Vehicle details</h2>
            <dl className="as-details">
              {details.map(({ label, value }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {status === 'approved' ? (
            <section className="as-card as-qr">
              <h2>Sticker QR code</h2>
              <p>The guard scans this at the gate. It is also printed on your sticker.</p>
              <img src={stickerQrUrl(id)} alt={`QR code for sticker ${stickerNumber}`} width="200" height="200" loading="lazy" />
            </section>
          ) : (
            <Requirements application={application} onUploaded={handleUploaded} />
          )}
        </div>

        <section className="as-card as-next">
          <h2>What happens next</h2>
          <p>{NEXT_TEXT[status]}</p>
        </section>
      </div>
    </>
  )
}
