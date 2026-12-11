import { NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import seal from '../../assets/seal.png'
import './StudentLayout.css'

// Menu per role. Guards only work at the gate and see the live map.
const NAV_ITEMS = {
  member: [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/vehicle-registration', label: 'Apply for Car Sticker' },
    { to: '/application-status', label: 'Application Status' },
    { to: '/campus-parking', label: 'Campus Parking' },
  ],
  guard: [
    { to: '/gate', label: 'Gate' },
    { to: '/campus-parking', label: 'Campus Parking' },
  ],
}

const ROLE_LABEL = { student: 'Student', faculty: 'Faculty', guard: 'Gate guard' }

export default function StudentLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const items = user?.role === 'guard' ? NAV_ITEMS.guard : NAV_ITEMS.member

  async function handleSignOut() {
    await logout().catch(() => {})
    navigate('/login', { replace: true })
  }

  return (
    <div className="student-page">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img className="sidebar-logo" src={seal} alt="" width="56" height="56" />
          <div>
            <p className="sidebar-title">Astik GatePass</p>
            <p className="sidebar-tagline">Secure vehicle access</p>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Main">
          {items.map(({ to, label }) => (
            <NavLink key={to} to={to} className="sidebar-link">
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-user">
          <p className="sidebar-name">{user?.fullName}</p>
          <p className="sidebar-id">
            {user?.schoolId}
            {user && ` · ${ROLE_LABEL[user.role] ?? user.role}`}
          </p>
          <button type="button" className="sidebar-signout" onClick={handleSignOut}>
            Sign Out
          </button>
        </div>
      </aside>

      <main className="student-main">
        <div className="student-content">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
