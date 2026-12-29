import { test } from 'node:test'
import assert from 'node:assert/strict'
import { edit, generate, places, reopen, reseed } from '../engine/generation/world.mjs'
import { toLocal, toWorld } from '../engine/geography/coordinates.mjs'
import { shore, surface, terrain } from '../engine/geography/terrain.mjs'
import { Kit } from '../engine/rendering-3d/kit.mjs'
import { landscape } from '../engine/rendering-3d/landscape.mjs'
import { settlement } from '../engine/rendering-3d/settlement.mjs'

for (const kind of Object.keys(places)) {
  test(kind + ' can reopen and redraw a neighborhood around two independent edits', () => {
    const original = generate(kind)
    const west = edit(original,'west',{w:40, d:28, side:1, bay:7, wing:false})
    const both = edit(west,'east',{w:32, d:36, side:-1, bay:-7, wing:true})
    const changed = reseed(both,'linden-3')
    assert.deepEqual(original,generate(kind))
    assert.notDeepEqual(changed.buildings.slice(2),both.buildings.slice(2))
    assert.notDeepEqual(changed.roads,both.roads)
    assert.deepEqual(changed.buildings.slice(0,2),both.buildings.slice(0,2))
    assert.deepEqual(changed,generate(kind,changed.seed,both.edits))
    assert.deepEqual(reopen(JSON.parse(JSON.stringify(changed))),changed)
    assert.equal(changed.buildings[0].rear,undefined)
    assert.equal(changed.buildings[1].rear.width,6)
    assert.deepEqual(both.buildings[0],west.buildings[0])
    assert.deepEqual(original.buildings.slice(2),both.buildings.slice(2))
  })

  test(kind + ' keeps surveyed lots distinct, above water and on level ground', () => {
    for (const seed of ['alder-17','selkie','stone.5','wood_11']) {
      const w=generate(kind,seed)
      assert.ok(w.buildings.length>8)
      assert.equal(new Set(w.buildings.map(b=>b.id)).size,w.buildings.length)
      assert.equal(surface(w,0,0),w.bridge.y)
      assert.equal(surface(w,0,20),null)
      for (const [i,b] of w.buildings.entries()) {
        for (const corner of b.footprint) assert.ok(shore(w,...corner)>0)
        const p=toLocal(b,...toWorld(b,3,-4))
        assert.ok(Math.hypot(p[0]-3,p[1]+4)<1e-7)
        if (b.landmark) {
          for (const port of [b.door,b.rear].filter(Boolean)) {
            assert.equal(terrain(w,...port.center),b.base)
            assert.ok(w.roads.some(r=>r.points[0]===port.center))
          }
          assert.deepEqual(b.approach.at(-1),b.door.center)
        } else {
          for (const other of w.buildings.slice(0,i)) {
            const dist=Math.hypot(other.origin[0]-b.origin[0],other.origin[1]-b.origin[1])
            assert.ok(dist > (Math.hypot(other.w,other.d)+Math.hypot(b.w,b.d))/2)
          }
        }
      }
    }
  })

  test(kind + ' static terrain and settlement batches contain finite triangles', () => {
    const w=generate(kind)
    const k=new Kit()
    landscape(k,w)
    settlement(k,w)
    assert.ok(k.batches.wood.p.length)
    for (const [name,{p,n,c,t}] of Object.entries(k.batches)) {
      assert.ok(['wood','glow','glass'].includes(name))
      assert.equal(p.length%9,0)
      assert.equal(n.length,p.length)
      assert.equal(c.length,p.length)
      assert.equal(t.length,p.length/3*2)
      for (const values of [p,n,c,t]) assert.ok(values.every(Number.isFinite))
    }
  })
}

test('a saved survey and its generating inputs must agree', () => {
  const w=generate()
  for (const change of [
    s=>s.version++, s=>s.buildings[0].door.width++, s=>s.buildings.pop(),
    s=>s.bridge.y++, s=>s.seed='another', s=>s.edits.east={d:35},
    s=>s.kind='constructor', s=>s.edits=null, s=>s.trees[0].x=NaN
  ]) {
    const copy=structuredClone(w)
    change(copy)
    assert.throws(()=>reopen(copy))
  }
  for (const invalid of ['', '#/a', 'a'.repeat(41),null,5]) assert.throws(()=>reseed(w,invalid))
  for (const invalid of [{d:30},{bay:2},{wing:1},{turn:0},{side:0},{base:38},null,[]])
    assert.throws(()=>edit(w,'east',invalid))
  assert.throws(()=>edit(w,'barn',{d:28}))
  assert.deepEqual(w,generate())
})
