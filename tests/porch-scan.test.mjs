import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { assessThresholdScan, prepareThresholdScan } from '../engine/settlements/porch/threshold-scan.mjs'

const read = file => readFileSync(new URL('../assets/porch-rock/' + file, import.meta.url))
const entry = JSON.parse(read('entry.json'))
const rights = JSON.parse(read('rights.json'))
const report = JSON.parse(read('report.json'))
const bytes = read('stone.glb')
const hash = data => createHash('sha256').update(data).digest('hex')
const socket = { revision: 1, unit: 'm', up: '+Y', exterior: '+Z', width: 2,
  freeBox: [[-1.73, 0, .43], [-1.23, .21, .84]] }

test('scan fits a measured side space without scaling or editing the door', () => {
  const before = structuredClone([socket, entry, rights])
  for (const width of [.9, 1.2, 1.8, 2]) {
    const fit = assessThresholdScan({ ...socket, width }, entry, rights)
    assert.equal(fit.eligible, true)
    assert.ok(fit.jambGap > .248)
    assert.deepEqual(fit.position, [-1.48, 0, .63])
    assert.equal(fit.bounds[0][1], 0)
    assert.ok(Math.abs(fit.bounds[1][0] - fit.bounds[0][0] - .463674) < 1e-6)
  }
  assert.deepEqual([socket, entry, rights], before)
})

test('unreviewed, malformed, obstructed and out-of-bounds scans leave the authored prop alone', () => {
  const reject = (s, e, r) => {
    const result = assessThresholdScan(s, e, r)
    assert.equal(result.eligible, false)
    assert.equal(result.fallback, 'retain-authored')
    assert.ok(result.reason)
  }
  for (const patch of [{ width: 2.1 }, { width: NaN }, { revision: 2 }, { up: '+Z' },
    { freeBox: null }, { freeBox: [[-1.8, 0, .53], [-1.2, .23, .89]] },
    { freeBox: [[-1.8, 0, .4], [-1.2, .15, .89]] }, { freeBox: [Array(3), Array(3)] }])
    reject({ ...socket, ...patch }, entry, rights)
  for (const patch of [{ license: 'custom' }, { webPreview: false }, { sourceArt: null },
    { offlineBundle: 1 }, { redistribution: false }, { method: '' }, { geometry: 'other' }])
    reject(socket, entry, { ...rights, ...patch })
  for (const patch of [{ sha256: '0'.repeat(64) }, { file: '../stone.glb' }, { bounds: [] },
    { slots: ['iron'] }, { pivot: [1, 0, 0] }]) reject(socket, { ...entry, ...patch }, rights)
  reject(null, null, null)
})

test('after gate success only an owned, identical GLB copy is offered', async () => {
  const gate = (data, record) => hash(data) === record.sha256
  const run = (data, verify = gate) => prepareThresholdScan(socket, entry, rights, data, verify)
  const corrupt = Buffer.from(bytes)
  corrupt[400] ^= 1
  for (const failure of [await run(null), await run(bytes.subarray(2)), await run(corrupt),
    await run(bytes, () => { throw Error('private') }), await run(bytes, () => 1)]) {
    assert.equal(failure.fallback, 'retain-authored')
    assert.equal(failure.eligible, false)
    assert.ok(!failure.reason.includes('private') && !failure.bytes)
  }
  const input = Buffer.from(bytes)
  const pending = run(input)
  input[0] ^= 1
  const result = await pending
  assert.equal(result.eligible, true)
  assert.deepEqual(Buffer.from(result.bytes), bytes)
  const { scene } = await new GLTFLoader().parseAsync(result.bytes.buffer, '')
  assert.equal(scene.children.length, 1)
  const mesh = scene.children[0]
  assert.equal(mesh.name, 'stone')
  assert.equal(mesh.material.name, 'stone')
  assert.equal(mesh.material.map, null)
  assert.equal(mesh.material.metalness, 0)
  const g = mesh.geometry
  g.computeBoundingBox()
  assert.deepEqual([g.boundingBox.min.toArray(), g.boundingBox.max.toArray()], entry.bounds)
  assert.equal(g.index.count, entry.triangles * 3)
  const { uv, normal, position } = g.attributes
  assert.ok(uv.array.every(n => n >= 0 && n <= 1))
  const edges = new Set()
  const id = i => [position.getX(i), position.getY(i), position.getZ(i)].join(',')
  for (let i = 0; i < position.count; i++)
    assert.ok(Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < 1e-5)
  for (let i = 0; i < g.index.count; i++) {
    const a = id(g.index.getX(i))
    const b = id(g.index.getX(i % 3 === 2 ? i - 2 : i + 1))
    assert.notEqual(a, b)
    edges.add(a + '/' + b)
  }
  assert.equal(edges.size, g.index.count)
  for (const edge of edges) assert.ok(edges.has(edge.split('/').reverse().join('/')))
  g.dispose()
  mesh.material.dispose()
})

test('measured reduction and optional bake match the preserved report', () => {
  assert.deepEqual(entry, report.geometry)
  assert.ok(report.reduced.triangles < report.source.triangles * .04)
  for (const stats of [report.sourceToReduced, report.reducedToSource]) {
    assert.ok(stats.p95M < .004)
    assert.ok(stats.maxM < .01)
  }
  const normal = read('stone-normal.png')
  assert.equal(hash(normal), report.normal.sha256)
  assert.equal(normal.length, report.normal.bytes)
  assert.deepEqual([normal.readUInt32BE(16), normal.readUInt32BE(20)], [256, 256])
})
