import { validate } from './model.mjs'

// The original drawing uses relative units. These conversions are presentation
// choices for a separate footprint study. Never infer tactical scale or passability.
const scale = 0.25
const roofs = { slate: 'slate', copper: 'verdigris', red: 'clay', wood: 'clay' }
const roofed = new Set(['house', 'inn', 'hall'])
const openAir = new Set(['green', 'shrine', 'ruin'])
const bounded = value => Number.isFinite(value) && Math.abs(value) <= 4096
const tuple = (row, n) => Array.isArray(row) && row.length === n && row.every(bounded)
const point = row => tuple(row, 2)
const text = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 120
function expect(ok, field) {
  if (!ok) throw new TypeError('Invalid relative district ' + field)
}

/**
 * Project a plain relative drawing without writing to it. Return a separate
 * settlement and a loss report. A saved settlement cannot replace the drawing.
 * Preview IDs for cottages are local to the edition because the source has none.
 */
export function fromDistrict(raw) {
  expect(raw?.units === 'relative' && raw.width === 1080 && raw.height === 640, 'sheet')
  expect(text(raw.name) && Number.isSafeInteger(raw.revision) && raw.revision > 0, 'revision or name')
  expect(Array.isArray(raw.places) && raw.places.length > 0 && raw.places.length <= 512, 'landmarks')
  expect(Array.isArray(raw.roads) && raw.roads.every(line =>
    Array.isArray(line) && line.length >= 2 && line.every(point)), 'roads')
  for (const [field, size] of Object.entries({ cottages: 5, fields: 5, hills: 4, groves: 5 })) {
    expect(Array.isArray(raw[field]) && raw[field].every(row =>
      tuple(row, size) && row[2] > 0 && row[3] > 0), field)
  }
  expect(raw.groves.every(row => row[4] >= 0 && row[4] <= 1000), 'grove counts')
  expect(raw.cottages.length <= 512, 'cottage count')

  const omitted = {
    landmarks: [], roads: raw.roads.length, fields: raw.fields.length,
    hills: raw.hills.length, groves: raw.groves.length
  }
  const roofApproximations = []
  const ids = new Set()
  const sites = []
  function building(id, name, x, y, w, d, angle, roof, locked) {
    sites.push({
      id, name, x: x * scale, y: 0, z: y * scale, w: w * scale, d: d * scale,
      angle, locked, roof, floors: 1, culture: 'gnomish', doors: []
    })
  }
  for (const p of raw.places) {
    expect(typeof p?.id === 'string' && /^[a-z][a-z0-9-]{0,95}$/.test(p.id)
      && !ids.has(p.id) && text(p.name), 'landmark identity')
    ids.add(p.id)
    expect(roofed.has(p.kind) || openAir.has(p.kind), 'kind')
    expect(bounded(p.x) && bounded(p.y) && p.x >= 0 && p.x <= raw.width
      && p.y >= 0 && p.y <= raw.height, 'position')
    expect(p.label === undefined || point(p.label), 'label')
    expect(p.locked === undefined || typeof p.locked === 'boolean', 'lock')
    if (p.kind !== 'green') {
      expect([p.w, p.d, p.angle].every(Number.isFinite) && p.w > 0 && p.w <= raw.width
        && p.d > 0 && p.d <= raw.height, 'footprint')
    }
    if (openAir.has(p.kind)) {
      expect(p.roof === undefined, 'open landmark roof')
      omitted.landmarks.push(p.id)
      continue
    }
    expect(typeof p.roof === 'string' && Object.hasOwn(roofs, p.roof), 'roof')
    if (p.roof === 'wood') roofApproximations.push(p.id)
    building(p.id, p.name, p.x, p.y, p.w, p.d, p.angle, roofs[p.roof], p.locked ?? false)
  }
  // The source landmark alphabet excludes underscores, so generated IDs
  // cannot silently alias a named place. Keep these anonymous sites locked.
  for (const [i, row] of raw.cottages.entries()) {
    building('cottage_' + i, null, ...row, 'clay', true)
  }
  expect(sites.length > 0, 'building count')
  const w = raw.width * scale, d = raw.height * scale
  const slug = raw.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)
  const world = {
    version: 1, id: 'drawing-' + slug + '-' + raw.revision, name: raw.name,
    bounds: { west: 0, east: w, north: 0, south: d },
    land: [{ x: w / 2, z: d / 2, y: 0, w, d }], water: [],
    sites, nodes: [], edges: [], start: null, targets: []
  }
  validate(world)
  return {
    world,
    report: {
      sourceRevision: raw.revision, illustrativeMetresPerUnit: scale, omitted, roofApproximations,
      preview: 'Flat, one-storey gnomish shells. Cottages and wooden roofs use clay. No paths or interiors.'
    }
  }
}
