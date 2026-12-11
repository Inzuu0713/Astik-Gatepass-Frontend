import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import { InfoSection, RequirementsSection } from "../../../components/admin/DetailsSection";
import { getApplication, stickerQrUrl } from "../../../api";
import { VEHICLE_TYPE_LABEL, capitalize, formatAllowedDays, formatDate, localMobile, makeModel } from "../../../utils";
import "./AdminRecordDetails.css";

function getInitials(name = "") {
  const words = name.replace(/^(Dr|Prof)\.\s*/i, "").trim().split(/\s+/);
  if (!words[0]) return "?";
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
}

// One approved sticker: GET /api/sticker-applications/:id (the admin view includes the applicant's details).
export default function AdminRecordDetails() {
  const { id } = useParams();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getApplication(id)
      .then((app) => !cancelled && setApplication(app))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id]);

  const applicant = application?.applicant;
  const vehicle = application?.vehicle;
  const name = applicant?.fullName ?? "Applicant";
  const isStudent = applicant?.role === "student";
  const approved = application?.status === "approved";

  return (
    <AdminLayout pageClass="record-details-page">
      <Link to="/admin/records" className="back">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
        Back to records
      </Link>

      <header className="person">
        <div className="avatar" aria-hidden="true">{application ? getInitials(name) : ""}</div>
        <div className="person-text">
          <strong>{name}</strong>
          <div className="person-meta">
            {applicant?.role && (
              <span className={`pill ${isStudent ? "student" : "faculty"}`}>{capitalize(applicant.role)}</span>
            )}
            <span>Approved gate pass record</span>
          </div>
        </div>
        {application && (
          <span className="status-pill">{approved ? "Cleared for entry" : capitalize(application.status)}</span>
        )}
      </header>

      {loading && <p className="status-msg" role="status">Loading…</p>}
      {error && <p className="status-msg error" role="alert">{error}</p>}

      {application && (
        <div className="details-layout">
          <div className="col-main">
            <InfoSection
              title="Applicant Information"
              fields={[
                { label: "Name", value: name },
                { label: "ID Number", value: applicant?.schoolId },
                { label: "Email", value: applicant?.email, link: true },
                ...(isStudent
                  ? [
                      { label: "Program", value: applicant?.program },
                      { label: "Year Level", value: applicant?.yearLevel },
                    ]
                  : [
                      { label: "Department", value: applicant?.department },
                      { label: "Position", value: applicant?.position },
                    ]),
                { label: "Contact No.", value: localMobile(applicant?.contactNumber) },
                { label: "License No.", value: applicant?.licenseNumber },
                { label: "Affiliation", value: capitalize(applicant?.role) },
              ]}
            />

            <InfoSection
              title="Vehicle Information"
              fields={[
                { label: "Vehicle Type", value: VEHICLE_TYPE_LABEL[vehicle?.type] ?? vehicle?.type },
                { label: "Brand", value: makeModel(vehicle) },
                { label: "Plate No.", value: vehicle?.plateNumber },
                { label: "Color", value: vehicle?.color },
              ]}
            />
          </div>

          <div className="col-side">
            <RequirementsSection requirements={application.requirements} />

            <section className="block">
              <h2>Sticker details</h2>
              <div className="grid">
                <div className="item">
                  <span className="label">Sticker Number</span>
                  <span className="value">{application.stickerNumber || "—"}</span>
                </div>
                <div className="item">
                  <span className="label">Sticker Validation</span>
                  {application.expiresAt ? (
                    <span className={`pill ${approved ? "ok" : "warn"}`}>Until {formatDate(application.expiresAt)}</span>
                  ) : (
                    <span className="value">—</span>
                  )}
                </div>
                <div className="item">
                  <span className="label">Sticker Restriction</span>
                  <span className="value">{formatAllowedDays(application.allowedDays)}</span>
                </div>
                {approved && (
                  <div className="item">
                    <span className="label">QR code</span>
                    <a className="value value-link" href={stickerQrUrl(application.id)} target="_blank" rel="noopener noreferrer">
                      Open QR to print
                    </a>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
