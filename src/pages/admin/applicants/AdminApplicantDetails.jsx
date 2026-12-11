import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import { InfoSection, RequirementsSection } from "../../../components/admin/DetailsSection";
import ReviewDialog from "../../../components/admin/ReviewDialog";
import { getApplication, verifyUserRole } from "../../../api";
import {
  VEHICLE_TYPE_LABEL,
  capitalize,
  formatAllowedDays,
  formatDate,
  formatLongDateTime,
  localMobile,
  makeModel,
  missingDocuments,
} from "../../../utils";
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
  expired: {
    label: "Expired",
    hint: "This sticker has expired. The owner can apply again.",
  },
};

function getInitials(name = "") {
  const words = name.replace(/^(Dr|Prof)\.\s*/i, "").trim().split(/\s+/);
  if (!words[0]) return "?";
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
}

export default function AdminApplicantDetails() {
  const { id } = useParams();
  // GET /api/sticker-applications/:id: the admin view already includes the applicant's contact
  // number, role details, licence and whether a faculty role is confirmed (one request).
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [review, setReview] = useState(null); // "approve" | "reject"
  const [verifying, setVerifying] = useState(false);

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

  async function confirmRole() {
    setVerifying(true);
    setError("");
    try {
      const user = await verifyUserRole(application.applicant.id);
      setApplication((prev) => ({ ...prev, applicant: { ...prev.applicant, roleVerified: user.roleVerified } }));
    } catch (err) {
      setError(err.message);
    } finally {
      setVerifying(false);
    }
  }

  const status = STATUS[application?.status] || STATUS.pending;
  const decided = application && application.status !== "pending";
  const applicant = application?.applicant;
  const vehicle = application?.vehicle;
  const name = applicant?.fullName ?? "Applicant";
  const isStudent = applicant?.role === "student";
  const needsRoleCheck = applicant && !applicant.roleVerified;
  const missing = missingDocuments(application);
  const pending = application?.status === "pending";

  return (
    <AdminLayout pageClass="page-applicant-details">
      <Link to="/admin/applicants" className="back">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
        Back to applicants
      </Link>

      <header className="person">
        <div className="avatar" aria-hidden="true">{application ? getInitials(name) : ""}</div>
        <div className="person-text">
          <strong>{name}</strong>
          <div className="person-meta">
            {applicant?.role && (
              <span className={`pill ${isStudent ? "student" : "faculty"}`}>{capitalize(applicant.role)}</span>
            )}
            <span>Gate pass applicant</span>
          </div>
        </div>
        {application && <span className={`status-pill ${application.status}`}>{status.label}</span>}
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
                { label: "Submitted", value: formatLongDateTime(application.createdAt) },
              ]}
            />

            <InfoSection
              title="Vehicle Information"
              fields={[
                { label: "Vehicle Type", value: VEHICLE_TYPE_LABEL[vehicle?.type] ?? vehicle?.type },
                { label: "Brand", value: makeModel(vehicle) },
                { label: "Plate No.", value: vehicle?.plateNumber },
                { label: "Color", value: vehicle?.color },
                {
                  label: "Sticker restriction",
                  value: application.status === "approved" ? formatAllowedDays(application.allowedDays) : "",
                },
              ]}
            />
          </div>

          <div className="col-side">
            <RequirementsSection requirements={application.requirements} />

            <section className="decision-card">
              <h2>Review decision</h2>

              {pending && missing.length > 0 && (
                <p className="docs-missing" role="note">
                  Waiting for {missing.length} of 4 documents ({missing.map((d) => d.label).join(", ")}). It can’t be
                  approved until all are uploaded.
                </p>
              )}

              {needsRoleCheck && pending && (
                <div className="role-check">
                  <p>
                    This account signed up as <strong>faculty</strong>, and the role isn’t confirmed yet. Check their
                    faculty ID first; the application can’t be approved until the role is confirmed.
                  </p>
                  <button type="button" className="btn confirm-role" disabled={verifying} onClick={confirmRole}>
                    {verifying ? "Confirming…" : "Confirm faculty role"}
                  </button>
                </div>
              )}

              <p className={`hint ${decided ? application.status : ""}`} role="status">
                {status.hint}
              </p>

              {application.status === "approved" && (
                <p className="decision-detail">
                  Sticker <strong>{application.stickerNumber}</strong>, valid until {formatDate(application.expiresAt)} (entry: {formatAllowedDays(application.allowedDays)}).
                  {application.reviewedBy && ` Approved by ${application.reviewedBy.fullName}.`}
                </p>
              )}
              {application.status === "rejected" && (
                <p className="decision-detail decision-reason">{application.rejectionReason}</p>
              )}

              <div className="decide">
                <button
                  type="button"
                  className="btn approve"
                  disabled={decided || needsRoleCheck || missing.length > 0}
                  onClick={() => setReview("approve")}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  Approve
                </button>
                <button type="button" className="btn reject" disabled={decided} onClick={() => setReview("reject")}>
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

      {review && (
        <ReviewDialog
          mode={review}
          application={application}
          onClose={() => setReview(null)}
          onDone={(updated) => {
            setApplication((prev) => ({ ...prev, ...updated }));
            setReview(null);
          }}
        />
      )}
    </AdminLayout>
  );
}
