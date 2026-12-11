import { useCallback, useEffect, useId, useRef, useState } from "react";
import { getParkingMap, recordEntry, recordExit, scanVehicle } from "../../api";
import { VEHICLE_TYPE_LABEL, capitalize, formatDate, formatDateTime, formatDuration, makeModel } from "../../utils";
import QrCamera from "./QrCamera";
import "./GatePage.css";

// Gate screen for guards (and admins).
//   1. Scan the sticker QR (or type the plate) -> POST /api/parking/scan   (nothing saved yet)
//   2. Check the plate, type, make, model and colour against the real car
//   3. Record it -> POST /api/parking/entry (with the chosen area) or POST /api/parking/exit
// The API re-checks every rule on step 3; the scan is only advice.

const GATE_KEY = "astik_gate_code"; // which gate this device is at (not sensitive)
const PLATE_PATTERN = /^[A-Za-z0-9 -]{3,15}$/; // backend PLATE_NUMBER_PATTERN
// Camera scanning needs the browser's BarcodeDetector (Chrome/Edge/Android) and a secure page.
const cameraScanSupported = "BarcodeDetector" in window && Boolean(navigator.mediaDevices?.getUserMedia);
// Focus the input on desktops (USB QR scanners type into it); not on phones, where it pops up the keyboard.
const finePointer = window.matchMedia?.("(pointer: fine)").matches ?? false;

export default function GatePage() {
  const formId = useId();
  const inputRef = useRef(null);
  const [gates, setGates] = useState([]);
  const [gateCode, setGateCode] = useState(() => localStorage.getItem(GATE_KEY) || "");
  const [mode, setMode] = useState("qr"); // "qr" | "plate"
  const [value, setValue] = useState("");
  const [camera, setCamera] = useState(false);
  const [scan, setScan] = useState(null); // POST /parking/scan reply
  const [subject, setSubject] = useState(null); // the identifier the scan used, re-sent on entry/exit
  const [areaId, setAreaId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(""); // last success message

  useEffect(() => {
    getParkingMap()
      .then((d) => setGates(d.gates))
      .catch(() => setGates([]));
  }, []);

  useEffect(() => {
    if (gateCode) localStorage.setItem(GATE_KEY, gateCode);
  }, [gateCode]);

  const reset = useCallback((message = "") => {
    setScan(null);
    setSubject(null);
    setAreaId("");
    setValue("");
    setError("");
    setDone(message);
    setTimeout(() => inputRef.current?.focus(), 0);
  }, []);

  const runScan = useCallback(
    async (body) => {
      setBusy(true);
      setError("");
      setDone("");
      try {
        const result = await scanVehicle({ ...body, ...(gateCode ? { gateCode } : {}) });
        setScan(result);
        setSubject(body);
        setAreaId(result.suggestedArea?.id ?? "");
      } catch (err) {
        setScan(null);
        setError(err.message);
      } finally {
        setBusy(false);
      }
    },
    [gateCode],
  );

  function handleCheck(event) {
    event.preventDefault();
    const text = value.trim();
    if (!text) {
      setError(mode === "qr" ? "Scan the sticker QR code first." : "Type the plate number.");
      inputRef.current?.focus();
      return;
    }
    if (mode === "plate" && !PLATE_PATTERN.test(text)) {
      setError("Use 3 to 15 letters, numbers, spaces or hyphens for the plate.");
      inputRef.current?.focus();
      return;
    }
    runScan(mode === "qr" ? { qrCode: text } : { plateNumber: text });
  }

  const onCameraResult = useCallback(
    (text) => {
      setCamera(false);
      setMode("qr");
      setValue(text);
      runScan({ qrCode: text });
    },
    [runScan],
  );

  async function handleRecord() {
    setBusy(true);
    setError("");
    try {
      const gate = gateCode ? { gateCode } : {};
      if (scan.action === "enter") {
        const record = await recordEntry({ ...subject, parkingAreaId: areaId, ...gate });
        reset(`Entry recorded: ${record.vehicle?.plateNumber} → ${record.parkingArea?.name}.`);
      } else {
        const record = await recordExit({ ...subject, ...gate });
        reset(`Exit recorded: ${record.vehicle?.plateNumber} (parked ${formatDuration(record.durationMinutes)}).`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const v = scan?.vehicle;
  const areas = scan?.areas ?? [];

  return (
    <div className="gp">
      <header className="gp-header">
        <h1>Gate</h1>
        <p>Scan the sticker, check the car, then record its entry or exit.</p>
      </header>

      <section className="gp-card" aria-labelledby={`${formId}-gate`}>
        <h2 id={`${formId}-gate`} className="gp-card-title">Your gate</h2>
        <div className="gp-segment" role="radiogroup" aria-labelledby={`${formId}-gate`}>
          {(gates.length ? gates : [{ code: "1", name: "Gate 1" }, { code: "2", name: "Gate 2" }, { code: "3", name: "Gate 3" }]).map((g) => (
            <label key={g.code} className={`gp-segment-item${gateCode === g.code ? " is-on" : ""}`}>
              <input type="radio" name="gate" value={g.code} checked={gateCode === g.code} onChange={() => setGateCode(g.code)} />
              <span className="gp-segment-name">{g.name}</span>
              {g.street && <span className="gp-segment-sub">{g.street}</span>}
            </label>
          ))}
        </div>
        {!gateCode && <p className="gp-hint">Pick your gate so the suggested section is the nearest one.</p>}
      </section>

      <section className="gp-card" aria-labelledby={`${formId}-car`}>
        <h2 id={`${formId}-car`} className="gp-card-title">Car</h2>

        <form onSubmit={handleCheck} noValidate>
          <div className="gp-tabs" role="radiogroup" aria-label="Identify the car by">
            {[
              ["qr", "Sticker QR"],
              ["plate", "Plate number"],
            ].map(([key, label]) => (
              <label key={key} className={`gp-tab${mode === key ? " is-on" : ""}`}>
                <input
                  type="radio"
                  name="mode"
                  value={key}
                  checked={mode === key}
                  onChange={() => {
                    setMode(key);
                    setValue("");
                    setError("");
                  }}
                />
                {label}
              </label>
            ))}
          </div>

          <label className="gp-label" htmlFor={`${formId}-value`}>
            {mode === "qr" ? "Sticker QR code" : "Plate number"}
          </label>
          <div className="gp-input-row">
            <input
              ref={inputRef}
              id={`${formId}-value`}
              className="gp-input"
              name={mode === "qr" ? "qrCode" : "plateNumber"}
              autoFocus={finePointer}
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="characters"
              maxLength={mode === "qr" ? 100 : 15}
              placeholder={mode === "qr" ? "Scan with the QR scanner…" : "e.g. ABC 1234…"}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-describedby={`${formId}-value-hint`}
            />
            <button type="submit" className="gp-btn gp-btn-primary" disabled={busy}>
              {busy && !scan ? "Checking…" : "Check Car"}
            </button>
          </div>
          <p className="gp-hint" id={`${formId}-value-hint`}>
            {mode === "qr"
              ? "Click the box, then scan: a USB scanner types the code and presses Enter. Typed sticker numbers aren’t accepted."
              : "Read the plate on the real car. Use this when the QR code is damaged."}
          </p>

          {cameraScanSupported && !camera && (
            <button type="button" className="gp-btn gp-btn-ghost" onClick={() => setCamera(true)}>
              Scan With Camera
            </button>
          )}
        </form>

        {camera && <QrCamera onResult={onCameraResult} onClose={() => setCamera(false)} />}
      </section>

      <div aria-live="polite">
        {done && <p className="gp-alert gp-alert-ok" role="status">{done}</p>}
        {error && <p className="gp-alert gp-alert-error" role="alert">{error}</p>}
      </div>

      {scan && (
        <section className={`gp-card gp-result gp-result-${scan.action}`} aria-labelledby={`${formId}-result`}>
          <p className={`gp-verdict gp-verdict-${scan.action}`} id={`${formId}-result`}>
            {scan.action === "enter" && "May enter"}
            {scan.action === "exit" && "Parked inside: record its exit"}
            {scan.action === "refuse" && "Do not let in"}
          </p>
          {scan.action === "refuse" && <p className="gp-reason">{scan.reason}</p>}

          {v && (
            <>
              <p className="gp-check-note">Check these against the real car:</p>
              <dl className="gp-facts">
                <div className="gp-fact-plate"><dt>Plate</dt><dd translate="no">{v.plateNumber}</dd></div>
                <div><dt>Type</dt><dd>{VEHICLE_TYPE_LABEL[v.type] ?? v.type}</dd></div>
                <div><dt>Make and model</dt><dd>{makeModel(v)}</dd></div>
                <div><dt>Color</dt><dd>{v.color || "—"}</dd></div>
                {scan.owner && (
                  <div><dt>Owner</dt><dd>{scan.owner.fullName} · {capitalize(scan.owner.role)} · {scan.owner.schoolId}</dd></div>
                )}
                {scan.sticker && (
                  <div><dt>Sticker</dt><dd><span translate="no">{scan.sticker.stickerNumber}</span> · valid until {formatDate(scan.sticker.expiresAt)}</dd></div>
                )}
              </dl>
            </>
          )}

          {scan.action === "exit" && scan.record && (
            <p className="gp-record">
              In {scan.record.parkingArea?.name} since {formatDateTime(scan.record.enteredAt)} ({formatDuration(scan.record.durationMinutes)}).
            </p>
          )}

          {scan.action === "enter" && (
            <fieldset className="gp-areas">
              <legend>Park in</legend>
              {areas.length === 0 && <p className="gp-hint">No parking area is open for this owner.</p>}
              {areas.map((a, i) => {
                const full = a.available <= 0;
                return (
                  <label key={a.id} className={`gp-area${areaId === a.id ? " is-on" : ""}${full ? " is-full" : ""}`}>
                    <input type="radio" name="area" value={a.id} checked={areaId === a.id} disabled={full} onChange={() => setAreaId(a.id)} />
                    <span className="gp-area-text">
                      <span className="gp-area-name">
                        {a.name}
                        {a.section && <span className="gp-area-section"> · Section {a.section.code}</span>}
                        {i === 0 && scan.suggestedArea?.id === a.id && <span className="gp-badge">Suggested</span>}
                      </span>
                      <span className="gp-area-meta">
                        {full ? "Full" : `${a.available} of ${a.capacity} free`}
                        {a.distanceFromGateMeters != null && ` · ${a.distanceFromGateMeters} m from the gate`}
                      </span>
                    </span>
                  </label>
                );
              })}
            </fieldset>
          )}

          {scan.action === "refuse" && areas.length > 0 && (
            <p className="gp-hint">Every section this owner may use is full right now.</p>
          )}

          <div className="gp-actions">
            {scan.action !== "refuse" && (
              <button
                type="button"
                className="gp-btn gp-btn-primary"
                disabled={busy || (scan.action === "enter" && !areaId)}
                onClick={handleRecord}
              >
                {busy ? "Saving…" : scan.action === "enter" ? "Record Entry" : "Record Exit"}
              </button>
            )}
            <button type="button" className="gp-btn gp-btn-ghost" disabled={busy} onClick={() => reset()}>
              {scan.action === "refuse" ? "Next Car" : "Cancel"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
