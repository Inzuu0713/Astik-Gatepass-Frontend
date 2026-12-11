import { useEffect, useState } from "react";
import { Link } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import { useAuth } from "../../../context/AuthContext";
import { getDashboardStats, listActivities } from "../../../api";
import { formatDateTime } from "../../../utils";
import "./AdminDashboard.css";

const Svg = ({ children }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const ClockIcon = () => <Svg><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>;
const CheckIcon = () => <Svg><circle cx="12" cy="12" r="9" /><path d="M8 12.5l3 3 5-6" /></Svg>;
const UsersIcon = () => <Svg><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><path d="M16 4.5a3.5 3.5 0 010 7M18.5 14.3c1.9.8 3 2.7 3 5.7" /></Svg>;
const PulseIcon = () => <Svg><path d="M3 12h4l2-6 4 12 2-6h6" /></Svg>;
const UserIcon = () => <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></Svg>;

// Activity types (GET /api/admin/activities) -> badge label and colour class.
const ACTIVITY = {
  user_registered: { label: "Signed up", tone: "info" },
  vehicle_registered: { label: "Vehicle", tone: "info" },
  sticker_submitted: { label: "Applied", tone: "pending" },
  sticker_approved: { label: "Approved", tone: "approved" },
  sticker_rejected: { label: "Rejected", tone: "rejected" },
};

// One line of text per activity. Names and plates are shown as text (React escapes them).
function describe(a) {
  const who = a.applicant?.fullName ?? a.actor?.fullName ?? "Someone";
  const plate = a.plateNumber ? ` · ${a.plateNumber}` : "";
  switch (a.type) {
    case "user_registered": return `${a.actor?.fullName} created an account`;
    case "vehicle_registered": return `${a.actor?.fullName} registered a vehicle${plate}`;
    case "sticker_submitted": return `${a.actor?.fullName} applied for a sticker${plate}`;
    case "sticker_approved": return `${who}${plate}${a.stickerNumber ? ` · sticker ${a.stickerNumber}` : ""}`;
    case "sticker_rejected": return `${who}${plate}`;
    default: return who;
  }
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([getDashboardStats(), listActivities({ limit: 10 })])
      .then(([s, a]) => {
        setStats(s);
        setActivity(a.activities);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const apps = stats?.stickerApplications;
  const show = (v) => (stats ? v : "–");

  return (
    <AdminLayout pageClass="page-dashboard">
      <header className="topbar">
        <div>
          <h1>Dashboard</h1>
          <p className="subtitle">Overview of gate pass applications</p>
        </div>

        <div className="profile">
          <div className="profile-text">
            <strong>{user?.fullName || "Administrator"}</strong>
            <span>Administrator</span>
          </div>
          <div className="avatar"><UserIcon /></div>
        </div>
      </header>

      {error && <p className="status-msg error" role="alert">{error}</p>}

      <section className="stats">
        <div className="stat">
          <div className="stat-head">
            <span>Pending</span>
            <div className="stat-icon pending"><ClockIcon /></div>
          </div>
          <p className="stat-value">{show(apps?.byStatus.pending)}</p>
          <p className="stat-note">Awaiting review</p>
        </div>

        <div className="stat">
          <div className="stat-head">
            <span>Approved</span>
            <div className="stat-icon approved"><CheckIcon /></div>
          </div>
          <p className="stat-value">{show(apps?.validStickers)}</p>
          <p className="stat-note">
            {stats && apps.expiringSoon > 0
              ? `Valid stickers · ${apps.expiringSoon} expiring soon`
              : "Valid stickers, cleared for entry"}
          </p>
        </div>

        <div className="stat stat-total">
          <div className="stat-head">
            <span>Total Applications</span>
            <div className="stat-icon total"><UsersIcon /></div>
          </div>
          <p className="stat-value">{show(apps?.total)}</p>
          <p className="stat-note">
            {stats && stats.users.awaitingRoleVerification > 0
              ? `${stats.users.awaitingRoleVerification} faculty role(s) to confirm`
              : "All sticker applications"}
          </p>
        </div>
      </section>

      <section className="activity">
        <div className="activity-head">
          <h3>Recent Activity</h3>
          <Link to="/admin/applicants" className="view-all">View all</Link>
        </div>

        {!loading && activity.length === 0 ? (
          <div className="activity-empty">
            <div className="empty-icon"><PulseIcon /></div>
            <strong>No activity yet</strong>
            <span>New applications and approvals will show up here as they happen.</span>
          </div>
        ) : (
          <ul className="activity-list" aria-busy={loading}>
            {activity.map((a) => {
              const kind = ACTIVITY[a.type] ?? { label: a.type, tone: "info" };
              return (
                <li className="activity-item" key={a.id}>
                  <span className="activity-text">
                    <span className={`badge ${kind.tone}`}>{kind.label}</span>
                    {describe(a)}
                  </span>
                  <span className="activity-time">{formatDateTime(a.occurredAt)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </AdminLayout>
  );
}
