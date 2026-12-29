import assert from 'node:assert/strict'
import test from 'node:test'
import { generate } from '../engine/generation/world.mjs'
import { toLocal, toWorld } from '../engine/geography/coordinates.mjs'
import { interiors } from '../engine/geography/interiors.mjs'
import { surface } from '../engine/geography/terrain.mjs'
import { floorLevel, travel, walkable } from '../engine/geography/travel.mjs'
import { floorPlan } from '../engine/rendering-2d/floor-plan.mjs'

const near = (a, b) => assert.ok(Math.abs(a - b) < .00001, `${a} should be close to ${b}`)
function pose(b, u, v, y = 0) {
  const [x,z] = toWorld(b, u, v)
  return { x, z, eye: b.base + 5.5 + y, yaw: b.turn, pitch: .1, fov: 70 }
}

function to(w, p, [x,z]) {
  const q = travel(w, Object.freeze(p), x-p.x, z-p.z)
  near(q.x, x)
  near(q.z, z)
  assert.ok(walkable(w, q))
  return q
}

test('side choice mirrors the same rooms and a wing preserves existing furniture', () => {
  for (const w of [32,36,40]) for (const d of [28,32,36]) {
    const room = { id: 'house', w, d, side: 1 }
    const right = interiors(room, 'heather')
    const left = interiors({ ...room, side: -1 }, 'heather')
    assert.equal(right.stair.x, w/2 - 4)
    assert.equal(left.stair.x, -right.stair.x)
    assert.deepEqual(left.furniture, right.furniture.map(f => ({ ...f, x: -f.x })))
    const extended = interiors({ ...room, wing: true, bay: -7 }, 'heather')
    assert.deepEqual(extended.furniture.slice(0, -1), right.furniture)
    assert.equal(extended.furniture.at(-1).z, -d/2 - 6)
    for (const f of extended.furniture) {
      assert.ok(Math.abs(f.x) - f.w/2 >= 2, 'center passage blocked')
      if (!f.level) assert.ok(f.z + f.d/2 < d/2 - 4.5, 'front aisle blocked')
      if (f.level === 1) assert.ok(f.z - f.d/2 > -10, 'rear landing blocked')
    }
  }
  assert.throws(() => interiors({side: 0}, 'reed'), RangeError)
})

for (const [i,kind] of ['canopy', 'forge', 'port'].entries()) {
  test(kind + ' connects both bridge approaches, all bays, both stair directions and both exits', () => {
    for (const [j,bay] of [-7,0,7].entries()) {
      const changes = {
        bay, wing: true,
        w: 32 + 4*j, d: 28 + 4*((j+i)%3)
      }
      const w = generate(kind, 'reed-' + j, {
        west: { ...changes, side: -1 }, east: { ...changes, side: 1 }
      })
      for (const b of w.buildings.filter(b => b.landmark)) {
        const s = b.stair, c = b.d / 2
        let p = { x: 0, z: 0, eye: w.bridge.y + 5.5, yaw: b.turn }
        for (const pt of b.approach) p = to(w, p, pt)
        const route = [
          [bay, c-3.5, 0], [0, c-3.5, 0], [0, -c-6, 0],
          [0, -c-13, 0], [0, c-3.5, 0],
          [s.x, c-3.5, 0], [s.x, s.foot, 0],
          [s.x, (s.foot+s.head)/2, 5], [s.x, s.head, 10],
          [s.x, -11.5, 10], [0, -11.5, 10], [0, c-2.5, 10]
        ]
        for (const [u,v,h] of [...route, ...route.slice(0,-1).reverse()]) {
          p = to(w, p, toWorld(b,u,v))
          near(p.eye, b.base+5.5+h)
          assert.equal(floorLevel(b,p), Number(h >= 5))
        }
        for (const pt of [...b.approach].reverse()) p = to(w, p, pt)
        to(w, p, [0,0])
      }
    }
  })
}

test('closed bays, stair rails, loft windows and closed backs stop long moves', () => {
  const w = generate('port', 'harbor', { west:{ wing:false, bay:7 } })
  for (const b of w.buildings.filter(b => b.landmark)) {
    const c = b.d/2, s = b.stair
    function attempt(p, u, v) {
      const [x,z] = toWorld(b,u,v)
      assert.ok(walkable(w,p))
      const q = travel(w,p,x-p.x,z-p.z)
      assert.ok(walkable(w,q))
      near(q.eye,p.eye)
      return toLocal(b,q.x,q.z)
    }
    for (const other of [-7,0,7].filter(x => x !== b.bay)) {
      assert.ok(attempt(pose(b,other,c+3), other,-8)[1] > c+.8)
      assert.ok(attempt(pose(b,other,c-3), other,c+30)[1] < c-.8)
    }
    assert.ok(attempt(pose(b,0,-11.5), 0,-60)[1] > -c+.8)
    assert.ok(attempt(pose(b,b.bay,c-2,10), b.bay,c+9)[1] < c-.8)
    assert.ok(attempt(pose(b,s.x,-11.5), s.x,10)[1] < s.head-.8)
    assert.ok(attempt(pose(b,s.x,11,10), s.x,-11)[1] > s.foot+.8)
    assert.ok(Math.abs(attempt(pose(b,0,2), s.x,2)[0]) < Math.abs(s.x)-s.width/2)
    assert.ok(!walkable(w,pose(b,s.x,0)))
    assert.ok(!walkable(w,pose(b,s.x,0,10)))
    for (const f of b.furniture) assert.ok(!walkable(w,pose(b,f.x,f.z,10*f.level)))
  }
})

test('street movement respects tree trunks, walls, water and invalid requests', () => {
  const w = generate('canopy', 'pine')
  const p = { x:0, z:0, eye:w.bridge.y+5.5 }
  assert.ok(walkable(w,p))
  assert.deepEqual(travel(w,p,Infinity,0),p)
  assert.deepEqual(travel(w,p,0,NaN),p)
  assert.ok(travel(w,p,0,90).z < w.bridge.width/2)
  const t = w.trees.find(({x,z}) => surface(w,x,z) !== null)
  assert.ok(!walkable(w,{x:t.x, z:t.z, eye:surface(w,t.x,t.z)+5.5}))
  const home = w.buildings.find(b => !b.landmark)
  assert.ok(!walkable(w,pose(home,0,0)))
  const x = w.bridge.length/2 + 1
  assert.ok(walkable(w,{x,z:0,eye:surface(w,x,0)+5.5}))
})

// Check the same rotated entrance, stair and player bearing in drawing units.
// This exercises the drawing commands directly, without a browser dependency.
test('the map reflects the survey and points north independently of the viewer', () => {
  const w = generate('forge','granite',{west:{bay:-7,wing:true}})
  const b = w.buildings[0]
  const p = pose(b,0,-b.d/2-6)
  p.yaw = 1.2
  for (const [width,height] of [[320,360],[1200,650]]) {
    for (const level of [0,1]) {
      const labels = new Map(), angles = []
      const g = new Proxy({
        fillText: (s,x,z) => labels.set(s,[x,z]),
        rotate: angle => angles.push(angle),
        createLinearGradient: () => ({addColorStop(){}})
      }, { get: (target,key) => target[key] ?? (() => {}) })
      floorPlan({width,height,getContext:()=>g}, b, level, p)
      assert.ok(labels.has(b.name))
      assert.equal(labels.get(level ? 'WINDOW' : 'ENTRY')[0], level ? 0 : b.bay)
      assert.equal(labels.has('REAR EXIT'), !level)
      assert.equal(labels.get(level ? 'DOWN' : 'UP')[0], b.stair.x)
      assert.deepEqual(angles, level ? [-b.turn] : [-b.turn,p.yaw-b.turn])
    }
  }
})
