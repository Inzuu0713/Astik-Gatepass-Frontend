import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import { InfoSection, RequirementsSection } from "../../../components/admin/DetailsSection";
import { getApplicant } from "../../../api";
import { capitalize } from "../../../utils";
import "./AdminRecordDetails.css";

function getInitials(name = "") {
  const words = name.replace(/^(Dr|Prof)\.\s*/i, "").trim().split(/\s+/);
  if (!words[0]) return "?";
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
}

export default function AdminRecordDetails() {
  const { id } = useParams();
  const [applicant, setApplicant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    getApplicant(id)
      .then(setApplicant)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const isStudent = String(applicant?.affiliation).toLowerCase() === "student";

  return (
    <AdminLayout pageClass="record-details-page">
      <Link to="/admin/records" className="back">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
        Back to records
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
            <span>Approved gate pass record</span>
          </div>
        </div>
        {applicant && <span className="status-pill">Cleared for entry</span>}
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

            <section className="block">
              <h2>Sticker details</h2>
              <div className="grid">
                <div className="item">
                  <span className="label">Sticker Validation</span>
                  {applicant.stickerValidation ? (
                    <span className="pill ok">{applicant.stickerValidation}</span>
                  ) : (
                    <span className="value">—</span>
                  )}
                </div>
                <div className="item">
                  <span className="label">Sticker Restriction</span>
                  {applicant.stickerRestriction ? (
                    <span className="pill warn">{applicant.stickerRestriction}</span>
                  ) : (
                    <span className="value">—</span>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}