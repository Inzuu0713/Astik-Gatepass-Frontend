import { useEffect, useId, useRef, useState } from "react";
import { approveApplication, rejectApplication } from "../../api";
import { WEEK_DAYS } from "../../utils";
import "./ReviewDialog.css";

// Approve or reject a pending sticker application (admin).
//   approve: PATCH /api/sticker-applications/:id/approve { stickerNumber, expiresAt?, allowedDays? }
//   reject:  PATCH /api/sticker-applications/:id/reject  { reason }
// Uses the native <dialog> (focus stays inside, Esc closes). The API re-checks everything.

const STICKER_PATTERN = "[A-Za-z0-9\\-]{1,20}"; // backend STICKER_NUMBER_PATTERN, max 20
const REASON_MIN = 3; // backend REJECTION_REASON_MIN_LENGTH
const REASON_MAX = 500; // backend REJECTION_REASON_MAX_LENGTH
const MAX_VALIDITY_DAYS = 730; // backend STICKER_MAX_VALIDITY_DAYS

// "YYYY-MM-DD" in campus time (Asia/Manila), `addDays` from today.
function campusDay(addDays = 0) {
  const d = new Date(Date.now() + addDays * 86400000);
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
}

export default function ReviewDialog({ mode, application, onClose, onDone }) {
  const dialogRef = useRef(null);
  const formId = useId();
  const [stickerNumber, setStickerNumber] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  // Sticker restriction: the days it may enter. All 7 ticked = every day (sent as no restriction).
  const [days, setDays] = useState(() => WEEK_DAYS.map((d) => d.key));
  const [reason, setReason] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const approving = mode === "approve";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const name = application?.applicant?.fullName ?? "this applicant";
  const plate = application?.vehicle?.plateNumber;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (approving && days.length === 0) {
      setFieldErrors({ allowedDays: "Choose at least one day." });
      return;
    }
    setFieldErrors({});
    setSaving(true);
    try {
      const updated = approving
        ? await approveApplication(application.id, {
            stickerNumber: stickerNumber.trim(),
            ...(expiresAt ? { expiresAt } : {}),
            ...(days.length < WEEK_DAYS.length ? { allowedDays: days } : {}),
          })
        : await rejectApplication(application.id, reason.trim());
      onDone(updated);
    } catch (err) {
      setFieldErrors(err.fieldErrors?.() ?? {});
      setError(err.message);
      setSaving(false);
    }
  }

  const fieldError = (field) =>
    fieldErrors[field] ? (
      <p className="rd-field-error" id={`${formId}-${field}-error`}>{fieldErrors[field]}</p>
    ) : null;
  const describedBy = (field, hint) =>
    [hint && `${formId}-${field}-hint`, fieldErrors[field] && `${formId}-${field}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <dialog
      ref={dialogRef}
      className="rd"
      aria-labelledby={`${formId}-title`}
      onCancel={(e) => {
        if (saving) e.preventDefault();
      }}
      onClose={onClose}
    >
      <form className="rd-form" onSubmit={handleSubmit}>
        <h2 id={`${formId}-title`} className="rd-title">
          {approving ? "Approve Application" : "Reject Application"}
        </h2>
        <p className="rd-subtitle">
          {name}
          {plate && <> · <span className="rd-plate">{plate}</span></>}
        </p>

        {approving ? (
          <>
            <div className="rd-field">
              <label htmlFor={`${formId}-sticker`}>Sticker number</label>
              <input
                id={`${formId}-sticker`}
                name="stickerNumber"
                required
                autoFocus
                autoComplete="off"
                spellCheck={false}
                autoCapitalize="characters"
                maxLength={20}
                pattern={STICKER_PATTERN}
                placeholder="e.g. 2026-0001…"
                value={stickerNumber}
                onChange={(e) => setStickerNumber(e.target.value)}
                aria-invalid={Boolean(fieldErrors.stickerNumber)}
                aria-describedby={describedBy("stickerNumber", true)}
              />
              <p className="rd-hint" id={`${formId}-stickerNumber-hint`}>
                The number printed on the physical sticker. Letters, numbers and hyphens.
              </p>
              {fieldError("stickerNumber")}
            </div>

            <div className="rd-field">
              <label htmlFor={`${formId}-expires`}>
                Valid until <span className="rd-optional">(optional)</span>
              </label>
              <input
                id={`${formId}-expires`}
                name="expiresAt"
                type="date"
                min={campusDay(0)}
                max={campusDay(MAX_VALIDITY_DAYS - 1)}
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                aria-invalid={Boolean(fieldErrors.expiresAt)}
                aria-describedby={describedBy("expiresAt", true)}
              />
              <p className="rd-hint" id={`${formId}-expiresAt-hint`}>
                Leave empty for 2 years from today. Ends at the end of that day.
              </p>
              {fieldError("expiresAt")}
            </div>

            <fieldset className="rd-field rd-days" aria-describedby={describedBy("allowedDays", true)}>
              <legend>Allowed entry days</legend>
              <div className="rd-day-list">
                {WEEK_DAYS.map(({ key, short, label }) => (
                  <label key={key} className="rd-day">
                    <input
                      type="checkbox"
                      name="allowedDays"
                      value={key}
                      checked={days.includes(key)}
                      onChange={(e) => {
                        setFieldErrors((f) => ({ ...f, allowedDays: undefined }));
                        setDays((prev) =>
                          e.target.checked
                            ? WEEK_DAYS.map((d) => d.key).filter((k) => k === key || prev.includes(k))
                            : prev.filter((k) => k !== key),
                        );
                      }}
                    />
                    <span aria-hidden="true">{short}</span>
                    <span className="sr-only">{label}</span>
                  </label>
                ))}
              </div>
              <p className="rd-hint" id={`${formId}-allowedDays-hint`}>
                The gate refuses entry on unticked days (Philippine time). Exits are always allowed.
              </p>
              {fieldError("allowedDays")}
            </fieldset>
          </>
        ) : (
          <div className="rd-field">
            <label htmlFor={`${formId}-reason`}>Reason</label>
            <textarea
              id={`${formId}-reason`}
              name="reason"
              required
              autoFocus
              rows={4}
              minLength={REASON_MIN}
              maxLength={REASON_MAX}
              placeholder="e.g. The OR/CR is unreadable. Please apply again…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-invalid={Boolean(fieldErrors.reason)}
              aria-describedby={describedBy("reason", true)}
            />
            <p className="rd-hint" id={`${formId}-reason-hint`}>
              The applicant sees this. {reason.length} / {REASON_MAX} characters.
            </p>
            {fieldError("reason")}
          </div>
        )}

        {error && (
          <p className="rd-error" role="alert">
            {error}
          </p>
        )}

        <div className="rd-actions">
          <button type="button" className="rd-btn rd-btn-cancel" disabled={saving} onClick={() => dialogRef.current?.close()}>
            Cancel
          </button>
          <button type="submit" className={`rd-btn ${approving ? "rd-btn-approve" : "rd-btn-reject"}`} disabled={saving}>
            {saving ? (approving ? "Approving…" : "Rejecting…") : approving ? "Approve" : "Reject"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
