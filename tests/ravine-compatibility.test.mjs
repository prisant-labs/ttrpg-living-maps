import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { openMap, portPath, routeSafe } from '../engine/geography/storm.mjs'
import { createEngine, readFile } from '../engine/ravine/survey.mjs'
import * as streets from '../engine/ravine/district/index.mjs'
import * as rooms from '../engine/ravine/rooms/index.mjs'

// Frozen public saves, not regenerated during the build. See docs/QUENCH-CUT.md.
const sample = name => readFileSync(new URL('./fixtures/ravine/' + name + '.json', import.meta.url), 'utf8')

test('Quench Cut routes the published Riverlands town and its dry survey to the older editor', () => {
  const saved = sample('high-tide')
  const { legacy } = readFile(saved)
  assert.deepEqual(legacy, JSON.parse(saved))
  const wet = openMap(legacy)
  const dry = openMap(readFile(JSON.stringify(legacy.map)).legacy)
  assert.equal(dry.river.water, 0)
  assert.equal(wet.river.water, 6)
  for (const bank of [-1, 1]) {
    const quay = portPath(dry, bank)
    assert.ok(routeSafe(dry, quay))
    assert.ok(!routeSafe(wet, quay))
    assert.ok(routeSafe(wet, portPath(wet, bank)))
  }
  const changed = JSON.parse(saved)
  changed.map.bridge.y++
  assert.throws(() => readFile(JSON.stringify(changed)), /geometry differs/)
})

test('retracting the published awning preserves the bench and doors across another save', () => {
  const game = createEngine(streets, rooms)
  const saved = readFile(sample('awning'))
  const original = game.open(saved)
  const bench = original.rooms.spots.bench
  assert.equal(original.rooms.awning.deployed, true)
  assert.ok(game.valid(original, bench))
  const change = game.change(original, { awning: false }, bench)
  assert.equal(change.relocated, false)
  const reopened = game.open(readFile(game.save(change.world)))
  assert.equal(reopened.rooms.awning.deployed, false)
  assert.ok(game.valid(reopened, bench))
  const doors = world => world.rooms.lots.map(lot => lot.doors)
  assert.deepEqual(doors(reopened), doors(saved.survey))
  assert.equal(original.rooms.awning.deployed, true)
  saved.survey.rooms.awning.deployed = false
  assert.throws(() => game.open(saved), /does not match/)
})
