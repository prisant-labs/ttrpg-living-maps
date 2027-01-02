import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ashbell, dry } from '../examples/settlements.mjs'
import { save, route } from '../engine/settlements/model.mjs'
import { length, sample } from '../engine/settlements/walk.mjs'
import { preview, runtime, checkStudy } from '../engine/settlements/detail-edition.mjs'
import { planRecovery, inspectEdition, inspectVisit, digest, RecoveryHold } from '../engine/settlements/guided-recovery.mjs'

const json = JSON.stringify
const fixture = name => JSON.parse(readFileSync(new URL('../examples/' + name + '.json', import.meta.url)))
const drawing = {
  name: 'Synthetic draft', revision: 4, units: 'relative', width: 1080, height: 640,
  places: [
    { id: 'square', name: 'Square', kind: 'green', x: 5, y: 9, locked: true },
    { id: 'lodge', name: 'Lodge', kind: 'inn', x: 55, y: 100, w: 16, d: 22,
      angle: 18, roof: 'wood', locked: true }
  ], roads: [[[1,2],[4,5]]], cottages: [], hills: [], fields: [], groves: [], notes: 'fixture-secret'
}

function paused(text, world, closed = []) {
  const target = world.targets[0]
  const nodes = route(world, target, closed)
  return { format: 'guided-visit/1', party: 'synthetic-party', edition: digest(text),
    target, closed, path: nodes.map(n => n.id), metres: length(nodes) / 2,
    known: [world.start], blackout: true }
}

for (const world of [ashbell(), dry(), fixture('port-settlement'), fixture('trindle-chalk')]) {
  test(world.id + ' reopens locks, route, closures, paused position and disclosure on a copy', () => {
    const source = save(world)
    const visit = paused(source, world, world.id === 'ashbell' ? ['low'] : [])
    const result = planRecovery(source, json(visit))
    const study = checkStudy(JSON.parse(result.edition))
    assert.deepEqual(study.world, world)
    assert.equal(study.runtime, runtime)
    const upgraded = JSON.parse(result.visit)
    const { target, closed, path, metres, party, known, blackout } = visit
    assert.deepEqual(upgraded, { format: 'guided-visit/2', edition: digest(result.edition),
      journey: { target, closed, path, metres }, party, known, blackout,
      pose: sample(route(world, target, closed), metres) })
    assert.equal(result.report.replayed, true)
    assert.equal(result.report.diff.geography, 'unchanged')
    assert.equal(result.report.visitSource, digest(json(visit)))
    assert.equal(result.report.visitTarget, digest(result.visit))
    assert.equal(json(result.report).includes(party), false)
    assert.deepEqual(planRecovery(source, json(visit)), result)
    const repeat = planRecovery(result.edition, result.visit)
    assert.equal(repeat.edition, result.edition)
    assert.equal(repeat.visit, result.visit)
    assert.equal(repeat.report.diff.visit.changed, false)
    assert.equal(repeat.report.diff.edition.changed, false)
    assert.equal(save(world), source)
  })
}

test('current study and current visit keep exact bytes and annotations', () => {
  const world = dry()
  const study = preview(world)
  study.notes.push('unshared-annotation')
  const source = json(study, null, 2) + '\r\n'
  const initial = planRecovery(source, json(paused(source, world)))
  const visit = ' ' + initial.visit + '\n'
  const result = planRecovery(source, visit)
  assert.equal(result.edition, source)
  assert.equal(result.visit, visit)
  assert.equal(inspectEdition(source).family, 'study')
  assert.doesNotMatch(json(result.report), /unshared-annotation/)
  const moved = JSON.parse(visit)
  moved.pose.x++
  assert.throws(() => planRecovery(source, json(moved)), /position/)
})

test('district conversion records losses and locks without inventing a route or carrying visits', () => {
  const text = json(drawing)
  const { report, edition, visit } = planRecovery(text)
  assert.deepEqual(report, inspectEdition(text))
  assert.equal(report.family, 'district')
  assert.equal(report.revision, 4)
  assert.deepEqual(report.losses, { landmarks: 1, roads: 1, fields: 0, hills: 0,
    groves: 0, approximateRoofs: 1, notes: true, omittedLocks: 1, terrain: 'flat', interiors: 'none', scale: 'illustrative' })
  assert.doesNotMatch(json(report), /square|lodge|draft|fixture-secret/i)
  assert.doesNotMatch(edition, /fixture-secret/)
  assert.equal(report.diff.geography, 'footprints-only')
  assert.equal(visit, null)
  const { world } = checkStudy(JSON.parse(edition))
  assert.equal(world.start, null)
  assert.equal(world.sites[0].locked, true)
  assert.equal(world.sites[0].roof, 'clay')
  assert.equal(planRecovery(edition).edition, edition)
  assert.throws(() => planRecovery(text, '{}'), /Footprints/)
})

test('unknown reader, unsupported formats, unsafe envelopes and out-of-budget studies hold', () => {
  const huge = dry()
  huge.sites[3].w = 81
  for (const bad of [null, {}, { ...drawing, version: 2 }, { ...drawing, format: 'player' },
    { ...drawing, places: [{ ...drawing.places[1], player: true }] },
    { ...drawing, visit: {} }, { ...drawing, revision: 0 }, { ...drawing, width: 0 },
    { ...ashbell(), version: 2 }, { ...dry(), public: true }, huge,
    { ...preview(dry()), runtime: runtime + '-future' }, { ...preview(dry()), secrets: [] }]) {
    assert.throws(() => inspectEdition(json(bad)), RecoveryHold)
  }
  assert.throws(() => inspectEdition('fixture-secret: invalid json'), /^Error: Unsupported or invalid recovery input$/)
})

test('stale visit, stranded route, shifted path, duplicate or unknown references and disclosure fields hold', () => {
  const world = ashbell()
  const source = save(world)
  const visit = paused(source, world, ['low'])
  for (const update of [
    { format: 'guided-visit/3' }, { edition: digest(source + ' ') }, { party: '' },
    { target: 'missing' }, { path: visit.path.slice(1) }, { closed: ['low', 'high'] },
    { closed: ['missing'] }, { closed: ['high'] }, { closed: ['low', 'low'] },
    { metres: -0.1 }, { metres: 1e6 }, { metres: null }, { known: ['missing'] },
    { known: ['gate','gate'] }, { blackout: 'false' }, { send: true }, { player: {} },
    { rules: ['flood'] }, { secret: 'hidden' }
  ]) assert.throws(() => planRecovery(source, json({ ...visit, ...update })), RecoveryHold)
  assert.throws(() => planRecovery(source + ' ', json(visit)), /Stale/)
})

test('read-only visit eligibility requires an explicit matching pair and redacts invalid inputs', () => {
  const world = dry()
  const edition = save(world)
  const visit = json(paused(edition, world))
  assert.equal(inspectVisit(json({ edition, visit })).replayed, true)
  for (const text of [edition, json({ edition, visit: null }), json({ edition: edition + ' ', visit }),
    json({ edition, visit, player: true }), 'fixture-secret']) {
    assert.throws(() => inspectVisit(text), e => e instanceof RecoveryHold && !e.message.includes('fixture-secret'))
  }
})
