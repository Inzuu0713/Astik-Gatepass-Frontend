import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import ReviewDialog from "../../../components/admin/ReviewDialog";
import { useAuth } from "../../../context/AuthContext";
import { getApplicationCounts, listApplications } from "../../../api";
import { APPLICATION_STATUS, capitalize, missingDocuments, splitDateTime } from "../../../utils";
import "./AdminApplicants.css";

// Filter tab -> applicantRole sent to GET /api/sticker-applications
const FILTERS = [
  { label: "All", role: undefined },
  { label: "Student", role: "student" },
  { label: "Faculty", role: "faculty" },
];
const AVATAR_TONES = ["blue", "purple", "green", "orange"];
const PAGE_SIZE = 20;
// Same characters the API accepts in ?q= (backend SEARCH_TEXT_PATTERN)
const SEARCH_ALLOWED = /^[\p{L}\p{N} @.'_-]*$/u;

const Svg = ({ children, size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const SearchIcon = () => <Svg size={17}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></Svg>;
const CheckIcon = () => <Svg><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>;
const XIcon = () => <Svg><path d="M6 6l12 12M18 6L6 18" /></Svg>;
const EyeIcon = () => <Svg><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></Svg>;
const UserIcon = () => <Svg size={20}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></Svg>;

function initials(name = "") {
  const parts = name
    .replace(/\b(dr|prof|engr|atty|mr|mrs|ms)\.?\s/gi, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function toneFor(name = "") {
  let sum = 0;
  for (const ch of name) sum += ch.charCodeAt(0);
  return AVATAR_TONES[sum % AVATAR_TONES.length];
}

// Total for one filter, read from the list's pagination (limit=1 keeps the reply tiny).
const countFor = (query) => listApplications({ ...query, limit: 1 }).then((d) => d.pagination.total);

export default function AdminApplicants() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [applications, setApplications] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [counts, setCounts] = useState({});
  // Filter, search and page live in the URL (?type=faculty&q=reyes&page=2): deep-linkable, and Back works.
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.find((f) => f.role === params.get("type"))?.label ?? "All";
  const search = params.get("q") ?? ""; // the query actually sent
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const [query, setQuery] = useState(search); // what is typed; sent 300 ms after typing stops
  const update = useCallback(
    (changes) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(changes)) {
            if (v === undefined || v === "" || (k === "page" && v === 1)) next.delete(k);
            else next.set(k, String(v));
          }
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );
  const setFilter = (label) => update({ type: FILTERS.find((f) => f.label === label)?.role, page: 1 });
  const setPage = (fn) => update({ page: fn(page) });
  const [loadedKey, setLoadedKey] = useState(null); // which request the table shows
  const [error, setError] = useState("");
  const [review, setReview] = useState(null); // { mode: 'approve' | 'reject', application }
  const [reloadKey, setReloadKey] = useState(0);

  const role = FILTERS.find((f) => f.label === filter)?.role;
  const requestKey = `${role}|${search}|${page}|${reloadKey}`;
  const loading = loadedKey !== requestKey;
  const searchInvalid = !SEARCH_ALLOWED.test(query);

  useEffect(() => {
    const t = setTimeout(() => {
      const q = query.trim();
      if (SEARCH_ALLOWED.test(query) && q !== search) update({ q, page: 1 });
    }, 300);
    return () => clearTimeout(t);
  }, [query, search, update]);

  // The current page of applications.
  useEffect(() => {
    const controller = new AbortController();
    listApplications(
      { applicantRole: role, q: search || undefined, page, limit: PAGE_SIZE, sort: "createdAt", order: "desc" },
      controller.signal,
    )
      .then((d) => {
        setApplications(d.applications);
        setPagination(d.pagination);
        setError("");
      })
      .catch((err) => err.name !== "AbortError" && setError(err.message))
      .finally(() => !controller.signal.aborted && setLoadedKey(requestKey));
    return () => controller.abort();
  }, [role, search, page, requestKey]);

  // Counts for the filter tabs and the "awaiting review" note.
  const loadCounts = useCallback(() => {
    // Status counts come from one request; the per-role totals still need a (1-row) list request each.
    Promise.all([getApplicationCounts(), countFor({ applicantRole: "student" }), countFor({ applicantRole: "faculty" })])
      .then(([byStatus, Student, Faculty]) => setCounts({ All: byStatus.total, Student, Faculty, pending: byStatus.pending }))
      .catch(() => {});
  }, []);
  useEffect(loadCounts, [loadCounts, reloadKey]);

  function handleReviewed(updated) {
    setApplications((list) => list.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)));
    setReview(null);
    loadCounts();
  }

  return (
    <AdminLayout pageClass="page-applicants">
      <header className="topbar">
        <div>
          <h1>Applicants</h1>
          <p className="subtitle">Review and manage gate pass applications</p>
        </div>

        <div className="profile">
          <div className="profile-text">
            <strong>{user?.fullName || "Administrator"}</strong>
            <span>Administrator</span>
          </div>
          <div className="avatar"><UserIcon /></div>
        </div>
      </header>

      {error && (
        <p className="status-msg error" role="alert">
          {error}{" "}
          <button type="button" className="retry-link" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>
        </p>
      )}

      <section className="table-card">
        <div className="toolbar">
          <div className="search">
            <SearchIcon />
            <input
              type="search"
              name="q"
              placeholder="Search name, ID, plate or sticker…"
              aria-label="Search applicants"
              autoComplete="off"
              spellCheck={false}
              maxLength={100}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-invalid={searchInvalid}
              aria-describedby={searchInvalid ? "search-hint" : undefined}
            />
            {searchInvalid && (
              <p id="search-hint" className="search-hint">Use letters, numbers, spaces and @ . ' _ - only.</p>
            )}
          </div>

          <div className="filters" role="group" aria-label="Filter by type">
            {FILTERS.map(({ label }) => (
              <button
                key={label}
                type="button"
                aria-pressed={filter === label}
                className={`filter ${filter === label ? "active" : ""}`}
                onClick={() => setFilter(label)}
              >
                {label}
                <span className="count">{counts[label] ?? "–"}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="table-scroll">
          <div className="row head">
            <div>APPLICANT</div>
            <div>SUBMITTED</div>
            <div>TYPE</div>
            <div>STATUS</div>
            <div className="right">ACTIONS</div>
          </div>

          {loading && applications.length === 0 && <p className="status-msg" role="status">Loading…</p>}
          {!loading && applications.length === 0 && (
            <p className="empty">{search || role ? "No applicants match this search." : "No applicants yet."}</p>
          )}

          {applications.map((a) => {
            const name = a.applicant?.fullName ?? "Unknown applicant";
            const locked = a.status !== "pending";
            // Approval needs all 4 documents and, for faculty, a confirmed role (the API refuses otherwise).
            const missing = missingDocuments(a).length;
            const approveBlock = locked
              ? ""
              : missing
                ? `${missing} of 4 documents missing`
                : a.applicant && !a.applicant.roleVerified
                  ? "Faculty role not confirmed yet"
                  : "";
            const { date, time } = splitDateTime(a.createdAt);
            const type = capitalize(a.applicant?.role);
            return (
              <div className="row body" key={a.id}>
                <div className="person">
                  <span className={`initials ${toneFor(name)}`} aria-hidden="true">{initials(name)}</span>
                  <span className="person-name">
                    {name}
                    <small className="person-plate">{a.vehicle?.plateNumber}</small>
                  </span>
                </div>

                <div className="submitted">
                  <span>{date}</span>
                  <small>{time}</small>
                </div>

                <div><span className={`pill type-${type.toLowerCase()}`}>{type}</span></div>
                <div>
                  <span className={`pill status-${a.status}`}>{APPLICATION_STATUS[a.status] ?? a.status}</span>
                  {approveBlock && <small className="row-note">{approveBlock}</small>}
                </div>

                <div className="actions">
                  <button type="button" className="btn approve" disabled={locked || Boolean(approveBlock)} title={approveBlock || undefined} aria-label={approveBlock ? `Approve ${name} (unavailable: ${approveBlock})` : `Approve ${name}`} onClick={() => setReview({ mode: "approve", application: a })}>
                    <CheckIcon />Approve
                  </button>
                  <button type="button" className="btn reject" disabled={locked} aria-label={`Reject ${name}`} onClick={() => setReview({ mode: "reject", application: a })}>
                    <XIcon />Reject
                  </button>
                  <button type="button" className="btn view" aria-label={`View ${name}`} onClick={() => navigate(`/admin/applicants/${a.id}`)}>
                    <EyeIcon />View
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <footer className="table-foot">
          <span>
            {pagination
              ? `Showing ${applications.length} of ${pagination.total} applicants`
              : "Showing 0 applicants"}
          </span>
          {pagination && pagination.totalPages > 1 && (
            <span className="pager">
              <button type="button" className="btn view" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>Previous</button>
              <span>Page {pagination.page} of {pagination.totalPages}</span>
              <button type="button" className="btn view" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((p) => p + 1)}>Next</button>
            </span>
          )}
          <span className="awaiting"><i aria-hidden="true" />{counts.pending ?? "–"} awaiting review</span>
        </footer>
      </section>

      {review && (
        <ReviewDialog
          mode={review.mode}
          application={review.application}
          onClose={() => setReview(null)}
          onDone={handleReviewed}
        />
      )}
    </AdminLayout>
  );
}
