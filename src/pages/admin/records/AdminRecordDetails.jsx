import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import { InfoSection } from "../../../components/admin/DetailsSection";
import { applicantFields, vehicleFields } from "../../../components/admin/detailsFields";
import { initials } from "../../../components/admin/avatar";
import { getApplication, stickerQrUrl } from "../../../api";
import { APPLICATION_STATUS, capitalize, formatAllowedDays, formatDate, formatLongDateTime } from "../../../utils";
import "./AdminRecordDetails.css";

// One issued sticker: owner, vehicle, sticker rules and the QR code to print.
export default function AdminRecordDetails() {
  const { id } = useParams();
  // { id, application } or { id, error } once GET /sticker-applications/:id answers
  const [result, setResult] = useState(null);
  const [failedQrUrl, setFailedQrUrl] = useState(""); // the QR image that did not load

  useEffect(() => {
    let cancelled = false;
    getApplication(id)
      .then((application) => !cancelled && setResult({ id, application }))
      .catch((err) => !cancelled && setResult({ id, error: err.message }));
    return () => {
      cancelled = true;
    };
  }, [id]);

  const loading = result?.id !== id;
  const app = loading ? null : result.application;
  const error = loading ? "" : result.error;
  const applicant = app?.applicant;
  const name = applicant?.fullName || "Sticker owner";
  const valid = app?.status === "approved";
  const qrUrl = app ? stickerQrUrl(app.id) : "";
  const qrFailed = Boolean(qrUrl) && failedQrUrl === qrUrl;

  return (
    <AdminLayout pageClass="record-details-page">
      <Link to="/admin/records" className="back">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
        Back to records
      </Link>

      <header className="person">
        <div className="avatar" aria-hidden="true">{app ? initials(name) : ""}</div>
        <div className="person-text">
          <h1>{app ? name : "Sticker record"}</h1>
          <div className="person-meta">
            {applicant?.role && <span className={`pill ${applicant.role}`}>{capitalize(applicant.role)}</span>}
            <span>{app?.stickerNumber ? `Sticker ${app.stickerNumber}` : "Campus sticker"}</span>
          </div>
        </div>
        {app && (
          <span className={`status-pill ${app.status}`}>
            {valid ? "Valid sticker" : APPLICATION_STATUS[app.status] ?? app.status}
          </span>
        )}
      </header>

      {loading && <p className="status-msg" role="status">Loading…</p>}
      {error && <p className="status-msg error" role="alert">{error}</p>}

      {app && (
        <div className="details-layout">
          <div className="col-main">
            <InfoSection title="Owner" icon="person" fields={applicantFields(applicant)} />
            <InfoSection title="Vehicle" icon="vehicle" fields={vehicleFields(app.vehicle)} />
          </div>

          <div className="col-side">
            <InfoSection
              title="Sticker"
              icon="shield"
              fields={[
                { label: "Sticker number", value: app.stickerNumber },
                { label: "Allowed days", value: formatAllowedDays(app.allowedDays) },
                { label: "Valid until", value: formatDate(app.expiresAt) },
                { label: "Approved", value: formatLongDateTime(app.reviewedAt) },
                { label: "Approved by", value: app.reviewedBy?.fullName },
              ]}
            />

            <section className="block qr-block" data-icon="qr" aria-labelledby="qr-title">
              <h2 id="qr-title">QR code</h2>
              {valid && !qrFailed ? (
                <>
                  <img
                    className="qr-image"
                    src={qrUrl}
                    alt={`QR code for sticker ${app.stickerNumber}`}
                    width="240"
                    height="240"
                    onError={() => setFailedQrUrl(qrUrl)}
                  />
                  <p className="qr-hint">Guards scan this code at the gate. It holds only the signed sticker number.</p>
                  <a className="qr-open" href={qrUrl} target="_blank" rel="noopener noreferrer">
                    Open QR to print<span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </>
              ) : (
                <p className="qr-hint" role={qrFailed ? "alert" : undefined}>
                  {qrFailed
                    ? "The QR code could not be loaded. Refresh the page to try again."
                    : "A QR code is only available while the sticker is valid."}
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
