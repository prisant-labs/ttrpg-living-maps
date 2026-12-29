import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DoubleSide, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { generate } from '../engine/generation/world.mjs'
import { toWorld } from '../engine/geography/coordinates.mjs'
import { Kit } from '../engine/rendering-3d/kit.mjs'
import { buildLandmark } from '../engine/rendering-3d/architecture/building.mjs'

function build(b) {
  const kit = new Kit()
  buildLandmark(kit, b)
  return kit
}

// Probe the actual scene buffers from survey points. Rendering and gameplay
// might otherwise agree on a bad transform while the printed plan disagrees.
function verifyGeometry(b) {
  const before = structuredClone(b)
  const kit = build(b)
  assert.deepEqual(b, before)
  assert.deepEqual(Object.keys(kit.batches).sort(), ['glass', 'wood'])
  for (const {p, n, c, t} of Object.values(kit.batches)) {
    assert.equal(p.length % 9, 0)
    assert.equal(n.length, p.length)
    assert.equal(c.length, p.length)
    assert.equal(t.length * 3, p.length * 2)
    for (const values of [p,n,c,t]) assert.ok(values.every(Number.isFinite))
    for (let i = 0; i < n.length; i += 3) {
      assert.ok(Math.hypot(n[i], n[i+1], n[i+2]) > .99, 'zero surface normal')
    }
  }

  const material = new MeshBasicMaterial({side: DoubleSide})
  const meshes = kit.meshes({wood: material, glass: material})
  const down = new Vector3(0, -1, 0)
  const out = new Vector3(-Math.sin(b.turn), 0, Math.cos(b.turn))
  const back = out.clone().negate()
  const front = b.d / 2

  function hit(u, y, v, direction, distance) {
    const [x, z] = toWorld(b, u, v)
    const ray = new Raycaster(new Vector3(x, b.base + y, z), direction, 0, distance)
    return ray.intersectObjects(meshes)[0]
  }
  try {
    assert.deepEqual(toWorld(b, b.bay, front), b.door.center)
    for (const x of [-2.94, 0, 2.94]) {
      for (const y of [.38, 5.5, 7.92]) {
        assert.ok(!hit(b.bay + x,y,front-1,out,5), 'clear front opening')
        assert.equal(!!hit(x,y,-front+1,back,15), !b.wing, 'rear passage follows wing')
      }
    }
    for (const u of [-7, 0, 7]) {
      assert.equal(!!hit(u, 1.45, front-1, out, 3), u !== b.bay, 'unused openings close')
    }
    if (b.wing) {
      assert.deepEqual(toWorld(b, 0, -front-12), b.rear.center)
      assert.ok(hit(4, 4.7, -front-10, back, 4), 'rear wall beside the exit')
      assert.ok(hit(0, 5.5, -front-6, down, 5.6), 'wing floor')
    }
    for (const u of [-4.85, 0, 4.85]) {
      for (const y of [12.1, 15.5, 18.8]) {
        assert.ok(!hit(u,y,front-3,out,15), 'clear lookout')
      }
    }
    const {x, foot, head, count, rise} = b.stair
    for (let i = 0; i < count; i++) {
      const z = foot + (head-foot) * (i+.5) / count
      const expected = b.base + rise * (i+1) / count
      const tread = hit(x, rise+6.5, z, down, rise+7)
      assert.ok(tread && Math.abs(tread.point.y - expected) < .03, 'open stairwell at tread ' + i)
    }
    for (const item of b.furniture) {
      assert.ok(hit(item.x, item.level * rise + 8.1, item.z, down, 7.5), item.kind + ' occupies its parcel')
    }
  } finally {
    meshes.forEach(mesh => mesh.geometry.dispose())
    material.dispose()
  }
}

for (const kind of ['canopy', 'forge', 'port']) {
  test(kind + ' landmarks agree with the survey before and after rebuilding', () => {
    const original = generate(kind, 'alder-17')
    const changed = generate(kind, 'caravan', {
      west: {w: 36, d: 36, bay: -7, wing: false, side: 1},
      east: {w: 40, d: 28, bay: 7, wing: true, side: -1},
    })
    for (const world of [original, changed]) {
      const landmarks = world.buildings.filter(b => b.landmark)
      assert.equal(landmarks.length, 2)
      for (const b of landmarks) verifyGeometry(b)
    }
    const landmark = changed.buildings[1]
    const first = build(landmark), second = build(structuredClone(landmark))
    for (const tag of ['wood', 'glass']) {
      assert.deepEqual(first.batches[tag].p, second.batches[tag].p)
      assert.deepEqual(first.batches[tag].c, second.batches[tag].c)
    }
  })
}
