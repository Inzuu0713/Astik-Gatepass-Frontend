// Campus parking map data (TEMPLATE).
//
// The shapes below are copied from the backend (src/config/constants.js: CAMPUS_MAP,
// PARKING_SECTIONS, CAMPUS_GATES), so the frame has the same size and shape as the real map.
// When the map API is connected, replace this file's data with:
//   GET /api/parking/map   -> map settings, sections (with boundary + live counts), gates
//   GET /api/parking/live  -> Server-Sent Events: { sections: [...counts], updatedAt }
// Field names here match the API, so the components won't need to change.
//
// Coordinates are [longitude, latitude]. Campus outline: © OpenStreetMap contributors (ODbL).

export const CAMPUS = {
  name: 'Ateneo de Naga University',
  // The area the map shows (backend: CAMPUS_MAP.fitBounds), plus a little room around the edge.
  fitBounds: [[123.18308, 13.62913], [123.18604, 13.63277]],
  boundary: [
    [123.18604, 13.631261], [123.185113, 13.63167], [123.185366, 13.632394], [123.184223, 13.632772],
    [123.18405, 13.632237], [123.18389, 13.632281], [123.183788, 13.632004], [123.183526, 13.631636],
    [123.183479, 13.631493], [123.183476, 13.631215], [123.183086, 13.630413], [123.183078, 13.630375],
    [123.183121, 13.63011], [123.183078, 13.629782], [123.183086, 13.629744], [123.18311, 13.62972],
    [123.183379, 13.629645], [123.183906, 13.629515], [123.184327, 13.629418], [123.18458, 13.629346],
    [123.18493, 13.629192], [123.185062, 13.629134], [123.185148, 13.62929], [123.185111, 13.629315],
    [123.185203, 13.629516], [123.185176, 13.62953], [123.185283, 13.629765], [123.185305, 13.629755],
    [123.185572, 13.630315], [123.185598, 13.630304], [123.18604, 13.631261],
  ],
  attribution: '© OpenStreetMap contributors',
}

// Same order and fields as GET /api/parking/map -> sections (minus the live counts).
export const SECTIONS = [
  {
    code: 'A', name: 'Section A', description: 'Road strip south of the Alingal Building',
    allowedRoles: ['faculty'], labelAt: [123.18411, 13.6315],
    boundary: [[123.184006, 13.631645], [123.184282, 13.631519], [123.184225, 13.631376], [123.183932, 13.631477], [123.184006, 13.631645]],
  },
  {
    code: 'B', name: 'Section B', description: 'West road by the soccer field and the road beside Alingal',
    allowedRoles: ['student'], labelAt: [123.18452, 13.63174],
    boundary: [[123.1841, 13.63274], [123.1843, 13.63266], [123.18406, 13.63201], [123.18505, 13.63166], [123.185, 13.63147], [123.18394, 13.63183], [123.18383, 13.63195], [123.1841, 13.63274]],
  },
  {
    code: 'C', name: 'Section C', description: 'Parking lot and curved road beside Coko Cafe',
    allowedRoles: ['student'], labelAt: [123.18525, 13.6313],
    boundary: [[123.185103, 13.631464], [123.185437, 13.631286], [123.185442, 13.631193], [123.18534, 13.630924], [123.185282, 13.630945], [123.18531, 13.631165], [123.185224, 13.631231], [123.185046, 13.631316], [123.185103, 13.631464]],
  },
  {
    code: 'D', name: 'Section D', description: 'Lot by the Dolan, Phelan and Engineering buildings',
    allowedRoles: ['student'], labelAt: [123.18412, 13.6299],
    boundary: [[123.183835, 13.629908], [123.183921, 13.630098], [123.184404, 13.629883], [123.184339, 13.629742], [123.183835, 13.629908]],
  },
  {
    code: 'E', name: 'Section E', description: 'East road strip by the main gate',
    allowedRoles: ['faculty'], labelAt: [123.185121, 13.630408],
    boundary: [[123.185172, 13.63069], [123.185325, 13.63069], [123.185055, 13.6301], [123.184932, 13.630153], [123.185172, 13.63069]],
  },
]

export const GATES = [
  { code: '1', name: 'Gate 1 (Main Gate)', street: 'Pedro Santos Street / Ateneo Avenue', location: [123.185542, 13.630218] },
  { code: '2', name: 'Gate 2', street: 'Santa Cruz Street', location: [123.183422, 13.629732] },
  { code: '3', name: 'Gate 3', street: 'Queborac Street', location: [123.184557, 13.632596] },
]

// A few landmarks so people can find their way on the frame (from OpenStreetMap).
export const LANDMARKS = [
  // Label positions nudged slightly off the real centres so they don't sit on a section or the campus edge.
  { name: 'Soccer field', location: [123.18466, 13.63228] },
  { name: 'Ignatius Park', location: [123.184092, 13.630921] },
  { name: 'Gymnasium', location: [123.18472, 13.62955] },
]

// SAMPLE counts only, until GET /api/parking/live is connected. Not real occupancy.
export const SAMPLE_COUNTS = {
  A: { capacity: 15, occupied: 12 },
  B: { capacity: 25, occupied: 5 },
  C: { capacity: 10, occupied: 3 },
  D: { capacity: 25, occupied: 14 },
  E: { capacity: 8, occupied: 8 },
}

// Same rule as the backend (PARKING_SECTION_STATUS / PARKING_SECTION_ALMOST_FULL_RATIO = 0.8).
export const STATUS = {
  available: 'Space available',
  almost_full: 'Almost full',
  full: 'Full',
  closed: 'Closed',
}

export function sectionStatus(capacity, occupied) {
  if (!capacity) return 'closed'
  if (occupied >= capacity) return 'full'
  if (occupied >= capacity * 0.8) return 'almost_full'
  return 'available'
}

// Sections with counts, shaped like the API response.
export function sampleSections() {
  return SECTIONS.map((s) => {
    const { capacity, occupied } = SAMPLE_COUNTS[s.code]
    return {
      ...s,
      capacity,
      occupied,
      available: Math.max(0, capacity - occupied),
      status: sectionStatus(capacity, occupied),
    }
  })
}

export const ruleLabel = (roles) => (roles.includes('faculty') ? 'Faculty only' : 'Students')
