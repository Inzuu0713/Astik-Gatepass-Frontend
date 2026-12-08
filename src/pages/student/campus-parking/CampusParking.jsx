import { useSearchParams } from 'react-router'
import CampusMapFrame from '../../../components/map/CampusMapFrame'
import { GATES, LANDMARKS, ruleLabel, sampleSections } from '../../../data/campusMap'
import './CampusParking.css'

// TEMPLATE: sample counts until the map API is connected.
// To connect: load GET /api/parking/map once, then update `sections` from each `sections`
// event of GET /api/parking/live, and set `state` to 'loading' / 'live' / 'reconnecting' / 'error'.
const SECTIONS = sampleSections()

function StatCard({ label, value, tone }) {
  return (
    <section className="cp-stat">
      <h2>{label}</h2>
      <p className={tone ? `cp-stat-value cp-stat-${tone}` : 'cp-stat-value'}>{value}</p>
    </section>
  )
}

export default function CampusParking() {
  const [searchParams, setSearchParams] = useSearchParams()
  const selected = SECTIONS.find((s) => s.code === searchParams.get('section')?.toUpperCase())

  const shown = selected ? [selected] : SECTIONS
  const total = shown.reduce((sum, s) => sum + s.capacity, 0)
  const occupied = shown.reduce((sum, s) => sum + s.occupied, 0)
  const vacant = Math.max(0, total - occupied)

  function selectSection(code) {
    setSearchParams(code ? { section: code } : {})
  }

  return (
    <>
      <header className="page-header cp-header">
        <h1>{selected ? selected.name : 'Campus Parking'}</h1>
        <p>
          {selected
            ? `${selected.description} · ${ruleLabel(selected.allowedRoles)}`
            : 'Free spaces in each parking section, updated as cars enter and leave'}
        </p>
      </header>

      <section className="cp-card" aria-labelledby="cp-map-title">
        <div className="cp-card-head">
          <h2 id="cp-map-title">Campus Parking Map</h2>
          <p>Ateneo de Naga University · select a section to see its spaces</p>
        </div>

        <CampusMapFrame
          sections={SECTIONS}
          gates={GATES}
          landmarks={LANDMARKS}
          selectedCode={selected?.code ?? null}
          onSelect={selectSection}
          state="sample"
        />

        {selected && (
          <button type="button" className="cp-back" onClick={() => selectSection(null)}>
            ← Show All Sections
          </button>
        )}
      </section>

      <div className="cp-stats" aria-live="polite">
        <StatCard label={selected ? `${selected.name} spaces` : 'Total spaces'} value={total} />
        <StatCard label={selected ? `${selected.name} free spaces` : 'Free spaces'} value={vacant} tone="vacant" />
        <StatCard label={selected ? `${selected.name} cars parked` : 'Cars parked'} value={occupied} />
      </div>
    </>
  )
}
