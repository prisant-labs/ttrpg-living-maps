import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {length,sample} from '../engine/settlements/walk.mjs'
import {viewport} from '../engine/settlements/chart.mjs'
import {open,route,edit,save} from '../engine/settlements/model.mjs'
import {ashbell,dry} from '../examples/settlements.mjs'
const port=open(readFileSync(new URL('../examples/port-settlement.json',import.meta.url),'utf8'))

test('map and walking distance share the port survey including the stair rise',()=>{
  const path=route(port,port.targets[0])
  assert.equal(port.sites.length,34)
  assert.equal(length(path),83)
  assert.deepEqual(sample(path,5),{x:-19,y:12,z:-6,yaw:Math.PI})
  assert.deepEqual(sample(path,12.5),{x:-19,y:7.5,z:0,yaw:Math.PI})
  assert.equal(sample(path,32).yaw,Math.PI/2)
  assert.equal(sample(path,83).z,4)
  assert.throws(()=>sample([],0))
  assert.throws(()=>sample(path,NaN))
  assert.throws(()=>sample([path[0],path[0]],0))
})
test('map units preserve aspect ratio in portrait, landscape and after pan',()=>{
  for(const w of [port,ashbell(),dry()])for(const [W,H] of [[340,510],[1180,720]]){
    const {X,Z,scale}=viewport(w.bounds,W,H,1,{x:0,z:0})
    for(const p of [...w.nodes,...w.sites]){
      assert.ok(X(p.x)>0&&X(p.x)<W&&Z(p.z)>0&&Z(p.z)<H)
      assert.ok(Math.abs(Z(p.z+1)-Z(p.z)-scale)<1e-9)
    }
    const moved=viewport(w.bounds,W,H,2,{x:10,z:15})
    assert.equal(moved.scale,scale*2)
    assert.ok(Math.abs(moved.X(w.sites[0].x)-(2*X(w.sites[0].x)-W/2+10))<1e-9)
  }
})
test('nine culture projections preserve valley entrances, lots and route lengths',()=>{
  const w=ashbell()
  const expected=w.targets.map(id=>length(route(w,id)))
  const lots=w.sites.filter(t=>t.doors.length)
  assert.equal(lots.length,3)
  for(const t of lots)for(const culture of ['elven','gnomish','dwarven']){
    const next=open(save(edit(w,t.id,{culture})))
    assert.deepEqual(next.sites.find(s=>s.id===t.id),{...t,culture})
    assert.deepEqual(next.targets.map(id=>length(route(next,id))),expected)
  }
})
