import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { generate, reseed } from '../engine/generation/world.mjs'
import { openMap,saveMap,tide } from '../engine/geography/storm.mjs'
import { travel,walkable } from '../engine/geography/travel.mjs'

const examples=JSON.parse(readFileSync(new URL('../examples/riverlands.json',import.meta.url),'utf8'))
for(const {wave,kind,seed,edits,flooded=false} of examples){
  test('Riverlands example '+seed+' preserves both landmarks and reaches their front doors',()=>{
    const w=generate(kind,seed,edits,wave)
    const restored=openMap(JSON.parse(JSON.stringify(saveMap(tide(w,flooded)))))
    assert.deepEqual(restored,tide(w,flooded))
    assert.deepEqual(reseed(w,'ginger').buildings.slice(0,2),w.buildings.slice(0,2))
    for(const b of restored.buildings.slice(0,2)){
      let p={x:0,z:0,eye:w.bridge.y+5.5}
      for(const [x,z] of b.approach){
        p=travel(restored,p,x-p.x,z-p.z)
        assert.ok(walkable(restored,p))
        assert.ok(Math.hypot(p.x-x,p.z-z)<1e-5)
      }
    }
  })
}
