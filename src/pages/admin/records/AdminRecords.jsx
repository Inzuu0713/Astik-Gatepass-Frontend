import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import { listApplications } from "../../../api";
import { capitalize, formatDate } from "../../../utils";
import "./AdminRecords.css";

const AVATARS = ["av-blue", "av-violet", "av-teal", "av-orange"];

function getInitials(name = "") {
  const words = name.replace(/^(Dr|Prof)\.\s*/i, "").trim().split(/\s+/);
  if (!words[0]) return "?";
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
}

export default function AdminRecords() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState(""); // sent 300 ms after typing stops
  const [category, setCategory] = useState("Category");
  const [loadedKey, setLoadedKey] = useState(null); // which request the table shows
  const [error, setError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const requestKey = `${search}|${category}`;
  const loading = loadedKey !== requestKey;

  // Records = approved (valid) stickers: GET /api/sticker-applications?status=approved
  useEffect(() => {
    const controller = new AbortController();
    listApplications(
      {
        status: "approved",
        applicantRole: category === "Category" ? undefined : category.toLowerCase(),
        q: search || undefined,
        limit: 100,
        sort: "reviewedAt",
        order: "desc",
      },
      controller.signal,
    )
      .then((d) => {
        setRows(d.applications);
        setTotal(d.pagination.total);
        setError("");
      })
      .catch((err) => err.name !== "AbortError" && setError(err.message))
      .finally(() => !controller.signal.aborted && setLoadedKey(requestKey));
    return () => controller.abort();
  }, [search, category, requestKey]);

  const isFiltered = Boolean(search) || category !== "Category";

  return (
    <AdminLayout pageClass="page-records">
      <header className="page-head">
        <h1>Records</h1>
        <p>Approved applicants cleared for campus entry</p>
      </header>

      <section className="records-card">
        <div className="toolbar">
          <div className="search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="text"
              placeholder="Search name, plate or sticker…"
              autoComplete="off"
              spellCheck={false}
              maxLength={100}
              aria-label="Search records"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="category-wrap">
            <svg className="icon-left" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            <select
              className="category"
              aria-label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option>Category</option>
              <option>Student</option>
              <option>Faculty</option>
            </select>
            <svg className="icon-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </div>
        </div>

        {error && <p className="status-msg error" role="alert">{error}</p>}

        <div className="table-scroll">
          <div className="table">
            <div className="tr head">
              <span>Applicant</span>
              <span>Type</span>
              <span>Status</span>
              <span className="end">Details</span>
            </div>

            {loading && rows.length === 0 && <p className="status-msg" role="status">Loading…</p>}

            {rows.map((a, i) => {
              const name = a.applicant?.fullName ?? "Unknown";
              return (
              <div className="tr record" key={a.id}>
                <div className="who">
                  <span className={`avatar ${AVATARS[i % AVATARS.length]}`} aria-hidden="true">{getInitials(name)}</span>
                  <span className="name">
                    {name}
                    <small className="record-sub">
                      {a.vehicle?.plateNumber} · Sticker {a.stickerNumber} · until {formatDate(a.expiresAt)}
                    </small>
                  </span>
                </div>
                <div>
                  <span className={`pill ${a.applicant?.role === "faculty" ? "faculty" : "student"}`}>
                    {capitalize(a.applicant?.role)}
                  </span>
                </div>
                <div>
                  <span className="pill cleared">Cleared</span>
                </div>
                <div className="end">
                  <button type="button" className="view" aria-label={`View ${name}`} onClick={() => navigate(`/admin/records/${a.id}`)}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                    View
                  </button>
                </div>
              </div>
              );
            })}

            {!loading && rows.length === 0 && (
              <div className="empty">
                <span className="empty-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 3h8l5 5v13H6z" />
                    <path d="M14 3v5h5M9 13h7M9 17h4" />
                  </svg>
                </span>
                <strong>{isFiltered ? "No matching records" : "No approved applicants yet"}</strong>
                <span>
                  {isFiltered
                    ? "Try a different name or category."
                    : "Approved gate pass applicants will show up here as soon as they are cleared."}
                </span>
              </div>
            )}
          </div>
        </div>

        {!loading && total > 0 && (
          <div className="foot">
            <span>Showing {rows.length} of {total} records</span>
          </div>
        )}
      </section>
    </AdminLayout>
  );
}