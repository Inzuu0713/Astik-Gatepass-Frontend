import { useEffect, useState } from "react";
import { Link } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import { useAuth } from "../../../context/AuthContext";
import { getDashboardStats, listActivities } from "../../../api";
import { formatDateTime } from "../../../utils";
import "./AdminDashboard.css";

const ACTIVITY_LIMIT = 10;

const Svg = ({ children }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const ClockIcon = () => <Svg><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>;
const CheckIcon = () => <Svg><circle cx="12" cy="12" r="9" /><path d="M8 12.5l3 3 5-6" /></Svg>;
const HourglassIcon = () => <Svg><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" /></Svg>;
const UserCheckIcon = () => <Svg><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6 1.6 0 3 .5 4.1 1.3" /><path d="M15 18l2 2 4-4.5" /></Svg>;
const ParkingIcon = () => <Svg><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><path d="M10 16V8h3a2.5 2.5 0 010 5h-3" /></Svg>;
const PulseIcon = () => <Svg><path d="M3 12h4l2-6 4 12 2-6h6" /></Svg>;
const UserIcon = () => <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></Svg>;

// Activity types from GET /admin/activities -> badge label (always words, not only colour).
const ACTIVITY_BADGE = {
  user_registered: "Signed up",
  vehicle_registered: "Vehicle",
  sticker_submitted: "Applied",
  sticker_approved: "Approved",
  sticker_rejected: "Rejected",
};

// One plain-text line per activity. React escapes it, so names can't inject HTML.
function activityText(a) {
  const who = a.actor?.fullName || "Someone";
  const applicant = a.applicant?.fullName || "an applicant";
  const plate = a.plateNumber ? ` (${a.plateNumber})` : "";
  const sticker = a.stickerNumber ? ` ${a.stickerNumber}` : "";
  switch (a.type) {
    case "user_registered":
      return `${who} created a ${a.actor?.role || "new"} account`;
    case "vehicle_registered":
      return `${who} registered vehicle ${a.plateNumber || ""}`.trim();
    case "sticker_submitted":
      return `${who} applied for a campus sticker${plate}`;
    case "sticker_approved":
      return `${who} approved sticker${sticker} for ${applicant}${plate}`;
    case "sticker_rejected":
      return `${who} rejected the application of ${applicant}${plate}`;
    default:
      return who;
  }
}

const count = (n) => (typeof n === "number" ? n.toLocaleString("en-PH") : "—");

export default function AdminDashboard() {
  const { user } = useAuth();
  // { stats } or { error } once GET /admin/dashboard answers
  const [statsResult, setStatsResult] = useState(null);
  // { activities } or { error } once GET /admin/activities answers
  const [feed, setFeed] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    getDashboardStats()
      .then((stats) => !controller.signal.aborted && setStatsResult({ stats }))
      .catch((err) => !controller.signal.aborted && setStatsResult({ error: err.message }));
    listActivities({ page: 1, limit: ACTIVITY_LIMIT }, controller.signal)
      .then(({ activities }) => setFeed({ activities }))
      .catch((err) => {
        if (err.name !== "AbortError") setFeed({ error: err.message });
      });
    return () => controller.abort();
  }, []);

  const stats = statsResult?.stats;
  const apps = stats?.stickerApplications;
  const parking = stats?.parking;
  const activities = feed?.activities ?? [];

  const cards = [
    {
      key: "pending", label: "Pending applications", tone: "pending", Icon: ClockIcon,
      value: apps?.byStatus?.pending, note: "Waiting for your review", to: "/admin/applicants",
    },
    {
      key: "valid", label: "Valid stickers", tone: "approved", Icon: CheckIcon,
      value: apps?.validStickers, note: "Approved and not expired", to: "/admin/records",
    },
    {
      key: "expiring", label: "Expiring soon", tone: "expiring", Icon: HourglassIcon,
      value: apps?.expiringSoon,
      note: `Within ${stats?.settings?.expiringWithinDays ?? 30} days`,
    },
    {
      key: "roles", label: "Faculty to confirm", tone: "roles", Icon: UserCheckIcon,
      value: stats?.users?.awaitingRoleVerification, note: "Check faculty IDs (HR Office)",
      to: "/admin/applicants?type=faculty",
    },
    {
      key: "parking", label: "Parked now", tone: "total", Icon: ParkingIcon, highlight: true,
      value: parking?.currentlyParked,
      note: parking ? `${count(parking.availableSlots)} of ${count(parking.totalCapacity)} slots free` : "Slots free: —",
      to: "/admin/parking",
    },
  ];

  return (
    <AdminLayout pageClass="page-dashboard">
      <header className="topbar">
        <div>
          <h1>Dashboard</h1>
          <p className="subtitle">Overview of sticker applications and campus parking</p>
        </div>

        <div className="profile">
          <div className="profile-text">
            <strong>{user?.fullName || "Administrator"}</strong>
            <span>Administrator</span>
          </div>
          <div className="avatar"><UserIcon /></div>
        </div>
      </header>

      {!statsResult && <p className="status-msg" role="status">Loading the numbers…</p>}
      {statsResult?.error && <p className="status-msg error" role="alert">{statsResult.error}</p>}

      <section className="stats" aria-label="Summary">
        {cards.map(({ key, label, tone, Icon, value, note, to, highlight }) => {
          const body = (
            <>
              <div className="stat-head">
                <span>{label}</span>
                <div className={`stat-icon ${tone}`}><Icon /></div>
              </div>
              <p className="stat-value">{count(value)}</p>
              <p className="stat-note">{note}</p>
            </>
          );
          const className = `stat${highlight ? " stat-total" : ""}`;
          return to ? (
            <Link key={key} to={to} className={`${className} stat-link`}>{body}</Link>
          ) : (
            <div key={key} className={className}>{body}</div>
          );
        })}
      </section>

      <section className="activity" aria-labelledby="activity-title">
        <div className="activity-head">
          <h2 id="activity-title">Recent Activity</h2>
          <Link to="/admin/applicants" className="view-all">View applicants</Link>
        </div>

        {!feed && <p className="status-msg" role="status">Loading recent activity…</p>}
        {feed?.error && <p className="status-msg error" role="alert">{feed.error}</p>}

        {feed?.activities && activities.length === 0 && (
          <div className="activity-empty">
            <div className="empty-icon"><PulseIcon /></div>
            <strong>No activity yet</strong>
            <span>Sign-ups, new vehicles, applications and decisions will show up here.</span>
          </div>
        )}

        {activities.length > 0 && (
          <ul className="activity-list">
            {activities.map((a) => (
              <li className="activity-item" key={a.id}>
                <span className="activity-text">
                  <span className={`badge ${a.type}`}>{ACTIVITY_BADGE[a.type] || "Update"}</span>
                  {activityText(a)}
                </span>
                <time className="activity-time" dateTime={a.occurredAt}>{formatDateTime(a.occurredAt)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminLayout>
  );
}
