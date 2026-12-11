import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getMyApplications } from '../../../api'
import { useAuth } from '../../../context/AuthContext'
import { APPLICATION_STATUS, formatAllowedDays, formatDate, formatLongDateTime, missingDocuments } from '../../../utils'
import './Dashboard.css'

// Reminders worked out from the user's real applications (GET /api/sticker-applications/mine).
function remindersFor(user, applications) {
  const list = []
  if (user && !user.roleVerified) {
    list.push('Your faculty role is waiting for confirmation by an admin. You can apply for a sticker once it is confirmed.')
  }
  const latest = applications[0]
  if (latest?.status === 'pending') {
    const missing = missingDocuments(latest)
    if (missing.length) {
      list.push(`Upload your ${missing.map((d) => d.label).join(', ')} on Application Status. Your application can’t be approved without ${missing.length === 1 ? 'it' : 'them'}.`)
    }
    list.push('Your application is currently under review.')
    list.push('You will be notified via email once it’s reviewed.')
  } else if (latest?.status === 'rejected') {
    list.push('Your last application was not approved. See Application Status for the reason, then apply again.')
  } else if (latest?.status === 'approved') {
    const days = latest.allowedDays?.length ? ` Entry days: ${formatAllowedDays(latest.allowedDays)}.` : ''
    list.push(`Your sticker ${latest.stickerNumber} is valid until ${formatDate(latest.expiresAt)}.${days}`)
  } else if (latest?.status === 'expired') {
    list.push('Your sticker has expired. Apply again to renew it.')
  }
  if (!user?.contactNumber) {
    list.push('Add your mobile number when you apply, so you can also get SMS updates.')
  }
  return list
}

export default function Dashboard() {
  const { user } = useAuth()
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getMyApplications()
      .then(setApplications)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  const stats = [
    { label: 'Active Stickers', value: applications.filter((a) => a.status === 'approved').length },
    { label: 'Pending Applications', value: applications.filter((a) => a.status === 'pending').length },
  ]
  const reminders = loading ? [] : remindersFor(user, applications)
  const activity = applications.slice(0, 5)

  return (
    <>
      <header className="page-header">
        <h1>Dashboard</h1>
        <p>Check your car sticker applications and what to do next.</p>
      </header>

      {error && (
        <p className="dash-error" role="alert">
          {error}
        </p>
      )}

      <div className="dash-grid" aria-busy={loading}>
        {stats.map(({ label, value }) => (
          <section className="dash-card dash-stat" key={label}>
            <h2>{label}</h2>
            <p className="dash-stat-value">{loading ? '–' : value}</p>
          </section>
        ))}

        <section className="dash-card">
          <h2>Quick Actions</h2>
          <div className="dash-actions">
            <Link className="dash-action dash-action-primary" to="/vehicle-registration">
              Apply for Car Sticker
            </Link>
            <Link className="dash-action" to="/application-status">
              View Application Status
            </Link>
          </div>
        </section>

        <section className="dash-card dash-reminders">
          <h2>Important Reminders</h2>
          {reminders.length > 0 ? (
            <ul>
              {reminders.map((reminder) => (
                <li key={reminder}>{reminder}</li>
              ))}
            </ul>
          ) : (
            <p className="dash-empty">{loading ? 'Loading…' : 'No reminders right now.'}</p>
          )}
        </section>

        <section className="dash-card dash-activity">
          <h2>Recent Activity</h2>
          {activity.length > 0 ? (
            <ul>
              {activity.map((a) => (
                <li key={a.id}>
                  <div>
                    <p className="dash-activity-title">Sticker application · {a.vehicle?.plateNumber}</p>
                    <p className="dash-activity-date">Submitted on {formatLongDateTime(a.createdAt)}</p>
                  </div>
                  <span className={`dash-status dash-status-${a.status}`}>{APPLICATION_STATUS[a.status] ?? a.status}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dash-empty">
              {loading ? 'Loading…' : 'No activity yet. Apply for a car sticker to get started.'}
            </p>
          )}
        </section>
      </div>
    </>
  )
}
