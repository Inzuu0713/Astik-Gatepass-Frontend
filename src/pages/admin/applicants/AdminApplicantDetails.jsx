import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import { InfoSection, RequirementsSection } from "../../../components/admin/DetailsSection";
import { getApplicant, updateApplicantStatus } from "../../../api";
import { capitalize } from "../../../utils";
import "./AdminApplicantDetails.css";

const STATUS = {
  pending: {
    label: "Pending review",
    hint: "Check the information and uploaded requirements before deciding.",
  },
  approved: {
    label: "Approved",
    hint: "This applicant is cleared for campus entry and now appears in Records.",
  },
  rejected: {
    label: "Rejected",
    hint: "This application was rejected.",
  },
};

function getInitials(name = "") {
  const words = name.replace(/^(Dr|Prof)\.\s*/i, "").trim().split(/\s+/);
  if (!words[0]) return "?";
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
}

export default function AdminApplicantDetails() {
  const { id } = useParams();
  const [applicant, setApplicant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLoading(true);
    getApplicant(id)
      .then(setApplicant)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  async function decide(status) {
    setSaving(true);
    setError("");
    try {
      const updated = await updateApplicantStatus(id, status);
      setApplicant((prev) => ({ ...prev, ...updated }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const decided = applicant && applicant.status !== "pending";
  const status = STATUS[applicant?.status] || STATUS.pending;
  const isStudent = String(applicant?.affiliation).toLowerCase() === "student";

  return (
    <AdminLayout pageClass="page-applicant-details">
      <Link to="/admin/applicants" className="back">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
        Back to applicants
      </Link>

      <header className="person">
        <div className="avatar">{applicant ? getInitials(applicant.name) : ""}</div>
        <div className="person-text">
          <strong>{applicant ? applicant.name : "Applicant"}</strong>
          <div className="person-meta">
            {applicant?.affiliation && (
              <span className={`pill ${isStudent ? "student" : "faculty"}`}>
                {capitalize(applicant.affiliation)}
              </span>
            )}
            <span>Gate pass applicant</span>
          </div>
        </div>
        {applicant && (
          <span className={`status-pill ${applicant.status || "pending"}`}>{status.label}</span>
        )}
      </header>

      {loading && <p className="status-msg">Loading…</p>}
      {error && <p className="status-msg error">{error}</p>}

      {applicant && (
        <div className="details-layout">
          <div className="col-main">
            <InfoSection
              title="Applicant Information"
              fields={[
                { label: "Name", value: applicant.name },
                { label: "ID Number", value: applicant.idNumber },
                { label: "Email", value: applicant.email, link: true },
                { label: "Course", value: applicant.course },
                { label: "Contact No.", value: applicant.contact },
                { label: "Affiliation", value: applicant.affiliation },
              ]}
            />

            <InfoSection
              title="Vehicle Information"
              fields={[
                { label: "Vehicle Type", value: applicant.vehicleType },
                { label: "Brand", value: applicant.brand },
                { label: "Plate No.", value: applicant.plateNo },
                { label: "Sticker restriction", value: applicant.stickerRestriction },
              ]}
            />
          </div>

          <div className="col-side">
            <RequirementsSection requirements={applicant.requirements} />

            <section className="decision-card">
              <h2>Review decision</h2>
              <p className={`hint ${decided ? applicant.status : ""}`} role="status">
                {status.hint}
              </p>
              <div className="decide">
                <button
                  type="button"
                  className="btn approve"
                  disabled={decided || saving}
                  onClick={() => decide("approved")}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  Approve
                </button>
                <button
                  type="button"
                  className="btn reject"
                  disabled={decided || saving}
                  onClick={() => decide("rejected")}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                  Reject
                </button>
              </div>
            </section>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}