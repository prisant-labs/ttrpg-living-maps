import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { readRecords } from '../scripts/acceptance.mjs'
import { assess, policiesFor } from '../scripts/eligibility.mjs'

const records = readRecords()
const policies = await policiesFor(records)
const source = path => readFileSync(path, 'utf8')
const port = source('examples/port-settlement.json')
const awning = source('tests/fixtures/ravine/awning.json')
const district = {
  name: 'Smithy', units: 'relative', width: 1080, height: 640, revision: 2,
  places: [{ id: 'inn', name: 'Bell', kind: 'inn', x: 180, y: 64, w: 30, d: 16, angle: 0, roof: 'slate' }],
  roads: [], fields: [], hills: [], groves: [], cottages: [], notes: 'Private draft'
}

test('every registered capability recognizes an example and rejects a near miss', async () => {
  const examples = {
    'quench-cut-workshop': [awning, { survey: { cfg: {} } }, 'preview-copy'],
    'settlement-survey': [port, { version: 999 }, 'preview-copy'],
    'district-footprints': [JSON.stringify(district), { units: 'feet' }, 'author-review']
  }
  if (records['docs/acceptance/presentation.json']) {
    const { edition, features } = await import('../engine/presentation/contract.mjs')
    examples['table-presentation'] = [JSON.stringify({
      id: 'inn', version: edition, features, profile: 'inn', view: 'scene', sheets: [{ key: 'inn', title: 'Inn' }]
    }), { sheets: [] }, 'gm-review']
  }
  assert.deepEqual([...policies.keys()].sort(), Object.keys(examples).sort())
  for (const [id, [text, change, action]] of Object.entries(examples)) {
    const results = assess(policies, text)
    const match = results.find(r => r.id === id)
    assert.equal(match.eligible, true, id)
    assert.equal(match.next, action, id)
    assert.ok(!JSON.stringify(results).includes('Private draft'))
    const damaged = JSON.stringify({ ...JSON.parse(text), ...change })
    const failed = assess(policies, damaged).find(r => r.id === id)
    assert.equal(failed.eligible, false)
    assert.equal(failed.next, 'keep-original')
    assert.ok(failed.reason && failed.rollback)
  }
})

test('legacy drawings with unknown version or format markers stay with the original', () => {
  for (const marker of [{ version: 999 }, { format: 'foreign' }, { version: null }]) {
    const results = assess(policies, JSON.stringify({ ...district, ...marker }))
    assert.equal(results.find(r => r.id === 'district-footprints').next, 'keep-original')
  }
})

test('legacy flood saves, incomplete and malformed inputs never authorize upgrades', () => {
  for (const input of [source('tests/fixtures/ravine/high-tide.json'), '{}', '{private', null]) {
    assert.ok(assess(policies, input).every(r => !r.eligible && r.next === 'keep-original'))
  }
})

test('a missing policy, unsafe action, untested claim or incomplete instructions fail acceptance', async () => {
  const record = { 'docs/acceptance/settlements.json': records['docs/acceptance/settlements.json'] }
  const p = policies.get('settlement-survey')
  await assert.rejects(policiesFor({ 'docs/acceptance/unregistered.json': {} }), /unregistered/)
  await assert.rejects(policiesFor(record, () => []), /needs an eligibility/)
  await assert.rejects(policiesFor(record, () => [p, p]), /unique/)
  for (const key of ['requires', 'blocked', 'rollback', 'accepts', 'id', 'test', 'adoption']) {
    await assert.rejects(policiesFor(record, () => [{ ...p, [key]: undefined }]))
  }
  await assert.rejects(policiesFor(record, () => [{ ...p, adoption: 'automatic' }]), /explicit/)
  await assert.rejects(policiesFor(record, () => [{ ...p, test: 'tests/ravine-light.test.mjs' }]), /matching/)
})

test('the command reports eligibility without changing the saved bytes', () => {
  const file = 'examples/port-settlement.json'
  const report = JSON.parse(execFileSync(process.execPath, ['scripts/check-map.mjs', file], { encoding: 'utf8' }))
  assert.deepEqual(report, assess(policies, port))
  assert.equal(source(file), port)
})
