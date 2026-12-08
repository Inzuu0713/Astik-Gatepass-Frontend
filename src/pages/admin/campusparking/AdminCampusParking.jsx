import { useSearchParams } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import CampusMapFrame from "../../../components/map/CampusMapFrame";
import { GATES, LANDMARKS, ruleLabel, sampleSections } from "../../../data/campusMap";
import "./AdminCampusParking.css";

// TEMPLATE: sample counts until the map API is connected.
// To connect: GET /api/parking/map (shapes + counts), GET /api/parking/live (live counts),
// and GET /api/parking/current?parkingAreaId=<id> for the vehicle table (admin only).
const SECTIONS = sampleSections();

const COLUMNS = ["Plate", "Owner", "Role", "Entered", "Parked for"];

export default function AdminCampusParking() {
  // The selected section is kept in the URL (?section=A), so it can be bookmarked and shared.
  const [searchParams, setSearchParams] = useSearchParams();
  const selected = SECTIONS.find((s) => s.code === searchParams.get("section")?.toUpperCase());
  const selectedCode = selected?.code ?? null;
  const setSelectedCode = (code) => setSearchParams(code ? { section: code } : {});

  const capacity = SECTIONS.reduce((sum, s) => sum + s.capacity, 0);
  const occupied = SECTIONS.reduce((sum, s) => sum + s.occupied, 0);
  const fullCount = SECTIONS.filter((s) => s.status === "full").length;

  const summary = [
    { label: "Total spaces", value: capacity },
    { label: "Cars parked", value: occupied },
    { label: "Free spaces", value: Math.max(0, capacity - occupied), tone: "free" },
    { label: "Sections full", value: `${fullCount} of ${SECTIONS.length}`, tone: fullCount ? "full" : undefined },
  ];

  return (
    <AdminLayout pageClass="page-parking">
      <header className="parking-header">
        <h1>Campus Parking</h1>
        <p>Live parking map, section capacity and the cars parked in each section</p>
      </header>

      <ul className="parking-summary" aria-label="Parking summary">
        {summary.map((item) => (
          <li key={item.label} className="parking-stat">
            <span className="parking-stat-label">{item.label}</span>
            <strong className={item.tone ? `parking-stat-value is-${item.tone}` : "parking-stat-value"}>{item.value}</strong>
          </li>
        ))}
      </ul>

      <section className="parking-card" aria-labelledby="parking-map-title">
        <div className="parking-card-head">
          <h2 id="parking-map-title">Campus Parking Map</h2>
          <p>Select a section to see the cars parked there</p>
        </div>
        <CampusMapFrame
          sections={SECTIONS}
          gates={GATES}
          landmarks={LANDMARKS}
          selectedCode={selectedCode}
          onSelect={setSelectedCode}
          state="sample"
          listLabel="Sections"
        />
      </section>

      <div className="parking-columns">
        <section className="parking-card" aria-labelledby="parking-vehicles-title">
          <div className="parking-card-head">
            <h2 id="parking-vehicles-title">
              {selected ? `Cars parked in ${selected.name}` : "Cars Parked"}
            </h2>
            <p>
              {selected
                ? `${selected.occupied} of ${selected.capacity} spaces taken · ${ruleLabel(selected.allowedRoles)}`
                : "Select a section on the map or in the list"}
            </p>
          </div>
          <div className="parking-table-wrap">
            <table className="parking-table">
              <thead>
                <tr>{COLUMNS.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={COLUMNS.length} className="parking-empty">
                    {selected
                      ? "The list of parked cars appears here once the parking API is connected."
                      : "No section selected."}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="parking-card" aria-labelledby="parking-gates-title">
          <div className="parking-card-head">
            <h2 id="parking-gates-title">Gates</h2>
            <p>Guards scan stickers here</p>
          </div>
          <ul className="parking-gates">
            {GATES.map((g) => (
              <li key={g.code}>
                <span className="parking-gate-code" aria-hidden="true">{g.code}</span>
                <span>
                  <strong>{g.name}</strong>
                  <span className="parking-gate-street">{g.street}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AdminLayout>
  );
}
