import { DOCUMENTS, formatBytes } from "../../utils";

const NONE = "—";

// A titled card of label/value pairs. `icon` picks the heading icon in the page CSS
// (person, vehicle, sticker, qr). A field with `href` becomes a link (e.g. mailto:).
export function InfoSection({ title, icon, fields, children }) {
  return (
    <section className="block" data-icon={icon}>
      <h2>{title}</h2>
      <dl className="grid">
        {fields.map((f) => (
          <div className="item" key={f.label}>
            <dt className="label">{f.label}</dt>
            <dd className="value">
              {f.value && f.href ? (
                <a className="value-link" href={f.href}>{f.value}</a>
              ) : (
                f.value || NONE
              )}
            </dd>
          </div>
        ))}
      </dl>
      {children}
    </section>
  );
}

// The 4 required documents of an application (`application.requirements`).
// The API always sends files as downloads, so each one is a plain download link.
export function RequirementsSection({ requirements }) {
  return (
    <section className="block requirements" data-icon="paperclip">
      <h2>Requirements</h2>
      <ul className="grid">
        {DOCUMENTS.map(({ type, label }) => {
          const doc = requirements?.[type];
          return (
            <li className="item" key={type}>
              <span className="req-title">{label}</span>
              {doc ? (
                <>
                  <span className="req-size">{formatBytes(doc.sizeBytes)}</span>
                  <a className="req-link" href={doc.url} download>
                    Download<span className="sr-only"> {label}</span>
                  </a>
                </>
              ) : (
                <span className="req-missing">Missing</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
