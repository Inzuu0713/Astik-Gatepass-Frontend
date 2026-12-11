import { useCallback, useEffect, useRef, useState } from "react";
import { getParkingMap, recordEntry, recordExit, scanVehicle } from "../../api";
import { capitalize, formatDate, formatDateTime, formatDuration, makeModel, VEHICLE_TYPE_LABEL } from "../../utils";
import QrCamera from "./QrCamera";
import { cameraSupported } from "./camera";
import "./GatePage.css";

// The gate this device is at. Not personal data, so it may stay in localStorage.
const GATE_KEY = "astik_gate_code";
// Plate rule of the API (3–15 letters, numbers, spaces or hyphens).
const PLATE_RE = /^[A-Za-z0-9 -]{3,15}$/;

function readStoredGate() {
  try {
    return localStorage.getItem(GATE_KEY) || "";
  } catch {
    return "";
  }
}

function storeGate(code) {
  try {
    localStorage.setItem(GATE_KEY, code);
  } catch {
    // Private mode: the guard picks the gate again next time.
  }
}

// Suggested area first, then the others in the API's order (space first, nearest first).
function orderAreas(scan) {
  const areas = scan.areas ?? [];
  const suggested = scan.suggestedArea;
  if (!suggested) return areas;
  return [suggested, ...areas.filter((a) => a.id !== suggested.id)];
}

// The plate shown for the scanned car (from the scan, or its open visit when leaving).
function scannedPlate(scan) {
  const r = scan?.result;
  return r?.vehicle?.plateNumber ?? r?.record?.vehicle?.plateNumber ?? scan?.identifier?.plateNumber ?? "";
}

function firstFreeArea(areas) {
  return areas.find((a) => a.available > 0)?.id ?? "";
}

const VERDICT = {
  enter: { title: "May enter", note: "Check that the car matches, then choose where it parks." },
  exit: { title: "Parked inside", note: "This car is leaving: record its exit." },
  refuse: { title: "Do not let in", note: "" },
};

const Icon = ({ children }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const VERDICT_ICON = {
  enter: <Icon><path d="M5 12.5l4.5 4.5L19 7.5" /></Icon>,
  exit: <Icon><path d="M14 4h5a1 1 0 011 1v14a1 1 0 01-1 1h-5" /><path d="M9 8l-4 4 4 4M5 12h11" /></Icon>,
  refuse: <Icon><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></Icon>,
};

// Gate page for guards (and admins): scan a sticker or type a plate, check the car,
// then record the entry or exit. The scan saves nothing; the API checks every rule again.
export default function GatePage() {
  const [gates, setGates] = useState(null); // null while loading
  const [gatesError, setGatesError] = useState("");
  const [storedGate, setStoredGate] = useState(readStoredGate);
  const [mode, setMode] = useState("qr"); // "qr" | "plate"
  const [qrText, setQrText] = useState("");
  const [plateText, setPlateText] = useState("");
  const [inputError, setInputError] = useState("");
  const [checking, setChecking] = useState(false);
  const [scan, setScan] = useState(null); // { result, identifier, areas }
  const [areaId, setAreaId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [round, setRound] = useState(0); // a new car: focus the input again
  const inputRef = useRef(null);
  const showCamera = cameraSupported();

  // The 3 campus gates come from GET /parking/map (counts only, any signed-in user).
  const fetchGates = useCallback(() => {
    getParkingMap()
      .then((data) => setGates(data.gates ?? []))
      .catch((err) => {
        setGates([]);
        setGatesError(err.message);
      });
  }, []);

  useEffect(() => {
    fetchGates();
  }, [fetchGates]);

  function retryGates() {
    setGates(null);
    setGatesError("");
    fetchGates();
  }

  // Only a gate that exists counts (an old saved code is ignored).
  const gateCode = gates?.some((g) => g.code === storedGate) ? storedGate : "";
  const gateBody = gateCode ? { gateCode } : {};

  // Desktops with a USB scanner: keep the cursor in the input. Not on phones, where it
  // would open the on-screen keyboard over the page.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
  }, [mode, round]);

  function chooseGate(code) {
    setStoredGate(code);
    storeGate(code);
  }

  function switchMode(next) {
    setMode(next);
    setInputError("");
    setCameraOpen(false);
  }

  function nextCar(message = "") {
    setScan(null);
    setAreaId("");
    setQrText("");
    setPlateText("");
    setInputError("");
    setError("");
    setSuccess(message);
    setRound((r) => r + 1);
  }

  async function check(e, scannedText) {
    e?.preventDefault();
    setError("");
    setSuccess("");
    setInputError("");

    if (gates?.length > 0 && !gateCode) {
      setError("Choose your gate first.");
      return;
    }

    let identifier;
    if (scannedText !== undefined || mode === "qr") {
      // Sent exactly as read (only stray spaces or a scanner's Enter removed).
      const qrCode = (scannedText ?? qrText).trim();
      if (!qrCode) {
        setInputError("Scan the sticker's QR code first.");
        inputRef.current?.focus();
        return;
      }
      identifier = { qrCode };
    } else {
      const plateNumber = plateText.trim().replace(/\s+/g, " ");
      if (!PLATE_RE.test(plateNumber)) {
        setInputError("Type the plate: 3–15 letters, numbers, spaces or hyphens.");
        inputRef.current?.focus();
        return;
      }
      identifier = { plateNumber };
    }

    setChecking(true);
    setScan(null);
    try {
      const result = await scanVehicle({ ...identifier, ...gateBody });
      const areas = orderAreas(result);
      setScan({ result, identifier, areas });
      const suggested = result.suggestedArea;
      setAreaId(suggested?.available > 0 ? suggested.id : firstFreeArea(areas));
    } catch (err) {
      setError(err.message);
    } finally {
      setChecking(false);
    }
  }

  async function saveEntry() {
    if (!areaId) {
      setError("Choose where the car parks.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const record = await recordEntry({ ...scan.identifier, parkingAreaId: areaId, ...gateBody });
      const plate = record?.vehicle?.plateNumber ?? scannedPlate(scan);
      const area = record?.parkingArea?.name ?? scan.areas.find((a) => a.id === areaId)?.name ?? "";
      nextCar(`Entry recorded: ${plate} → ${area}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveExit() {
    setSaving(true);
    setError("");
    try {
      const record = await recordExit({ ...scan.identifier, ...gateBody });
      const plate = record?.vehicle?.plateNumber ?? scannedPlate(scan);
      nextCar(`Exit recorded: ${plate} (parked ${formatDuration(record?.durationMinutes)}).`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function handleCameraResult(text) {
    setCameraOpen(false);
    setQrText(text);
    check(undefined, text);
  }

  const result = scan?.result;
  const action = result?.action;
  const openRecord = result?.record;
  const vehicle = result?.vehicle ?? openRecord?.vehicle;
  const owner = result?.owner ?? openRecord?.owner;
  const sticker = result?.sticker ?? openRecord?.sticker;
  const verdict = VERDICT[action];
  const busy = checking || saving;

  return (
    <div className="gate">
      <header className="gate-head">
        <h1>Gate</h1>
        <p>Scan the sticker, check the car, then record the entry or exit.</p>
      </header>

      <div className="gate-layout">
        <div className="gate-col">
          {/* 1. Your gate */}
          <section className="gate-card" aria-labelledby="gate-step-1">
            <h2 id="gate-step-1"><span className="step" aria-hidden="true">1</span>Your gate</h2>
            {gates === null && <p className="gate-muted" role="status">Loading gates…</p>}
            {gatesError && (
              <div className="gate-inline-error" role="alert">
                <p>Gates could not be loaded: {gatesError}</p>
                <button type="button" className="gate-btn secondary small" onClick={retryGates}>Try Again</button>
              </div>
            )}
            {gates?.length > 0 && (
              <fieldset className="gate-options">
                <legend className="sr-only">Which gate are you at?</legend>
                {gates.map((g) => (
                  <label key={g.code} className="gate-option">
                    <input
                      type="radio"
                      name="gate"
                      value={g.code}
                      checked={gateCode === g.code}
                      onChange={() => chooseGate(g.code)}
                    />
                    <span className="gate-option-text">
                      <strong>{g.name}</strong>
                      <span>{g.street}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
          </section>

          {/* 2. Car */}
          <section className="gate-card" aria-labelledby="gate-step-2">
            <h2 id="gate-step-2"><span className="step" aria-hidden="true">2</span>Car</h2>

            <div className="gate-modes" role="group" aria-label="How to identify the car">
              <button type="button" aria-pressed={mode === "qr"} onClick={() => switchMode("qr")}>Scan QR Code</button>
              <button type="button" aria-pressed={mode === "plate"} onClick={() => switchMode("plate")}>Type Plate</button>
            </div>

            <form className="gate-form" onSubmit={check} noValidate>
              {mode === "qr" ? (
                <>
                  <label htmlFor="gate-qr">Sticker QR code</label>
                  <input
                    key="qr"
                    id="gate-qr"
                    ref={inputRef}
                    value={qrText}
                    onChange={(e) => setQrText(e.target.value)}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck="false"
                    enterKeyHint="go"
                    placeholder="Scan with the USB scanner…"
                    aria-invalid={Boolean(inputError) || undefined}
                    aria-describedby="gate-input-hint gate-input-error"
                  />
                  <p className="gate-hint" id="gate-input-hint">
                    The scanner types the code and presses Enter. A typed sticker number is not accepted.
                  </p>
                </>
              ) : (
                <>
                  <label htmlFor="gate-plate">Plate number</label>
                  <input
                    key="plate"
                    id="gate-plate"
                    ref={inputRef}
                    className="plate-input"
                    value={plateText}
                    onChange={(e) => setPlateText(e.target.value.toUpperCase())}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck="false"
                    enterKeyHint="go"
                    maxLength={15}
                    placeholder="ABC 1234"
                    aria-invalid={Boolean(inputError) || undefined}
                    aria-describedby="gate-input-hint gate-input-error"
                  />
                  <p className="gate-hint" id="gate-input-hint">Read it from the real plate, e.g. when the QR code is damaged.</p>
                </>
              )}
              <p className="gate-field-error" id="gate-input-error">{inputError}</p>

              <div className="gate-actions">
                <button type="submit" className="gate-btn primary" disabled={busy} aria-controls="gate-result">
                  {checking ? "Checking…" : "Check Car"}
                </button>
                {mode === "qr" && showCamera && !cameraOpen && (
                  <button type="button" className="gate-btn secondary" onClick={() => setCameraOpen(true)} disabled={busy}>
                    Use Camera
                  </button>
                )}
              </div>
            </form>

            {mode === "qr" && cameraOpen && (
              <QrCamera onResult={handleCameraResult} onClose={() => setCameraOpen(false)} />
            )}
          </section>
        </div>

        {/* 3. Result */}
        <section className="gate-card gate-result" id="gate-result" aria-labelledby="gate-step-3">
          <h2 id="gate-step-3"><span className="step" aria-hidden="true">3</span>Result</h2>

          {error && <p className="gate-alert" role="alert">{error}</p>}

          <div aria-live="polite">
            {success && <p className="gate-success">{success}</p>}
            {verdict && (
              <div className={`verdict is-${action}`}>
                <span className="verdict-icon">{VERDICT_ICON[action]}</span>
                <div>
                  <p className="verdict-title">{verdict.title}</p>
                  {action === "refuse" ? (
                    <p className="verdict-reason">{result.reason || "This car may not come in."}</p>
                  ) : (
                    <p className="verdict-note">{verdict.note}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {!scan && !success && !error && (
            <p className="gate-muted">Scan a sticker or type a plate. The result shows here.</p>
          )}

          {scan && (
            <>
              {vehicle && (
                <div className="car-facts">
                  <p className="plate-chip" translate="no" aria-label={`Plate ${vehicle.plateNumber}`}>{vehicle.plateNumber}</p>
                  <dl className="facts">
                    <div><dt>Vehicle</dt><dd>{VEHICLE_TYPE_LABEL[vehicle.type] ?? vehicle.type ?? "—"} · {makeModel(vehicle)}</dd></div>
                    <div><dt>Color</dt><dd>{vehicle.color || "—"}</dd></div>
                    {owner && (
                      <div>
                        <dt>Owner</dt>
                        <dd>{owner.fullName} · {capitalize(owner.role)} · {owner.schoolId}</dd>
                      </div>
                    )}
                    {sticker && (
                      <div>
                        <dt>Sticker</dt>
                        <dd>{sticker.stickerNumber} · valid until {formatDate(sticker.expiresAt)}</dd>
                      </div>
                    )}
                    {action === "exit" && openRecord && (
                      <div>
                        <dt>Parked since</dt>
                        <dd>
                          {formatDateTime(openRecord.enteredAt)}
                          {openRecord.parkingArea?.name ? ` · ${openRecord.parkingArea.name}` : ""}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              )}

              {action === "enter" && (
                <fieldset className="areas">
                  <legend>Where it parks</legend>
                  {scan.areas.length === 0 && <p className="gate-muted">No parking area is open for this car.</p>}
                  {scan.areas.map((a) => {
                    const full = !(a.available > 0);
                    const suggested = a.id === result.suggestedArea?.id;
                    return (
                      <label key={a.id} className={`area${full ? " is-full" : ""}`}>
                        <input
                          type="radio"
                          name="area"
                          value={a.id}
                          checked={areaId === a.id}
                          disabled={full || saving}
                          onChange={() => setAreaId(a.id)}
                        />
                        <span className="area-code" aria-hidden="true">{a.section?.code ?? "–"}</span>
                        <span className="area-text">
                          <strong>
                            {a.name}
                            {suggested && <span className="area-tag">Suggested</span>}
                          </strong>
                          <span>
                            {full ? "Full" : `${a.available} of ${a.capacity} free`}
                            {a.distanceFromGateMeters != null && ` · ${Math.round(a.distanceFromGateMeters)} m from this gate`}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
              )}

              <div className="gate-actions">
                {action === "enter" && (
                  <button type="button" className="gate-btn go" onClick={saveEntry} disabled={saving || !areaId}>
                    {saving ? "Recording…" : "Record Entry"}
                  </button>
                )}
                {action === "exit" && (
                  <button type="button" className="gate-btn exit" onClick={saveExit} disabled={saving}>
                    {saving ? "Recording…" : "Record Exit"}
                  </button>
                )}
                <button type="button" className="gate-btn secondary" onClick={() => nextCar()} disabled={saving}>
                  Next Car
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
