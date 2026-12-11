import { DOCUMENTS, formatBytes } from "../../utils";

const NONE = "—";

export function InfoSection({ title, fields }) {
  return (
    <section className="block">
      <h2>{title}</h2>
      <div className="grid">
        {fields.map((f) => (
          <div className="item" key={f.label}>
            <span className="label">{f.label}</span>
            <span className={`value${f.link ? " value-link" : ""}`}>{f.value || NONE}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

// application.requirements (backend): { driversLicense: { url, mimeType, sizeBytes, uploadedAt } | null, … }
// The API always sends documents as a download (never shown inside the page), so there is one link.
export function RequirementsSection({ requirements = {} }) {
  return (
    <section className="block">
      <h2>Uploaded Requirements</h2>
      <div className="grid">
        {DOCUMENTS.map(({ type, label }) => {
          const doc = requirements?.[type];
          return (
            <div className="item" key={type}>
              <span className="req-title">{label}</span>
              {doc ? (
                <a className="req-link" href={doc.url} download>
                  Download<span className="sr-only"> {label}</span>
                  {doc.sizeBytes ? ` (${formatBytes(doc.sizeBytes)})` : ""}
                </a>
              ) : (
                <span className="req-missing">Not uploaded yet</span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
