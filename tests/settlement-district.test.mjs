import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fromDistrict } from '../engine/settlements/district.mjs'
import { save, open, edit } from '../engine/settlements/model.mjs'

function drawing() {
  return {
    name: 'Hindmere', units: 'relative', width: 1080, height: 640, revision: 7,
    places: [
      { id: 'market', name: 'Market', kind: 'green', x: 21, y: 33, locked: true },
      { id: 'bell', name: 'Bell', kind: 'inn', x: 180, y: 64, w: 30, d: 16, angle: -28, roof: 'copper', locked: true },
      { id: 'spire', name: 'Spire', kind: 'hall', x: 236, y: 66, w: 36, d: 20, angle: 11, roof: 'wood' }
    ],
    cottages: [[30, 88, 20, 12, -2]], hills: [], groves: [], fields: [],
    roads: [[[-8, 75], [100, 78], [285, 80]]],
    notes: 'Private draft'
  }
}

test('a relative district yields a separate, explicitly approximate footprint preview', () => {
  const source = drawing()
  const copy = structuredClone(source)
  const {world, report} = fromDistrict(source)
  assert.deepEqual(source, copy)
  assert.deepEqual(world.bounds, { west: 0, east: 270, north: 0, south: 160 })
  assert.equal(world.sites.length, 3)
  const [inn, hall, cottage] = world.sites
  assert.deepEqual([inn.id, inn.name, inn.x, inn.z, inn.w, inn.d, inn.angle, inn.roof, inn.locked],
    ['bell', 'Bell', 45, 16, 7.5, 4, -28, 'verdigris', true])
  assert.equal(hall.roof, 'clay')
  assert.equal(cottage.name, null)
  assert.equal(cottage.locked, true)
  assert.equal(world.start, null)
  assert.deepEqual([world.edges, world.nodes, world.targets], [[], [], []])
  assert.equal(report.sourceRevision, 7)
  assert.equal(report.illustrativeMetresPerUnit, 0.25)
  assert.equal(report.omitted.roads, 1)
  assert.deepEqual(report.omitted.landmarks, ['market'])
  assert.deepEqual(report.roofApproximations, ['spire'])
  assert.equal(JSON.stringify({world, report}).includes('Private draft'), false)
  assert.deepEqual(open(save(world)), world)
  assert.throws(() => edit(world, 'bell', {roof: 'clay'}))
  assert.deepEqual(fromDistrict(source), {world, report})
  world.sites[0].name = 'Changed on preview'
  assert.deepEqual(source, copy)
})

test('source locks and a selected material carry through a preview without rewriting the original', () => {
  const source = drawing()
  source.places[2].roof = 'slate'
  const {world} = fromDistrict(source)
  assert.equal(world.sites[1].roof, 'slate')
  const revised = edit(world, 'spire', {roof: 'clay'})
  assert.equal(revised.sites[1].roof, 'clay')
  assert.equal(source.places[2].roof, 'slate')
  assert.equal(source.revision, 7)
})

test('incompatible or ambiguous input fails before any preview can be used', () => {
  for (const change of [
    d => d.revision = 0,
    d => d.units = 'feet',
    d => d.places[1].id = 'market',
    d => d.places[1].locked = 'true',
    d => d.places[1].roof = 'toString',
    d => d.places[1].x = Infinity,
    d => d.places[1].w = -8,
    d => d.places[1].kind = 'unknown',
    d => d.cottages[0][4] = null,
    d => d.roads[0][0] = [30],
    d => d.fields = [[1,2,3]],
    d => d.hills = [[0,0,-1,0]],
    d => d.groves = [[0,0,10,10,2000]],
    d => { d.cottages = []; d.places = [d.places[0]] }
  ]) {
    const raw = drawing()
    change(raw)
    const before = structuredClone(raw)
    assert.throws(() => fromDistrict(raw))
    assert.deepEqual(raw, before)
  }
})
