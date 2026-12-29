import test from 'node:test'
import assert from 'node:assert/strict'
import {generate,edit,reseed} from '../engine/generation/world.mjs'
import {travel,walkable} from '../engine/geography/travel.mjs'
import {toWorld} from '../engine/geography/coordinates.mjs'
import {heightOf,keepLanding,moveLift,transitName,deck} from '../engine/geography/transit.mjs'
import {tide,portPath,routeSafe,saveMap,openMap} from '../engine/geography/storm.mjs'

const start=w=>({x:0,z:0,eye:w.bridge.y+5.5})
const road=(w,id)=>w.roads.find(r=>r.id===id).points
const copy=w=>openMap(JSON.parse(JSON.stringify(saveMap(w))))
function walk(w,p,points){
  for(const [x,z] of points){
    p=travel(w,p,x-p.x,z-p.z)
    assert.ok(walkable(w,p))
    assert.ok(Math.hypot(p.x-x,p.z-z)<1e-5,w.name+' '+w.seed+' blocked going to '+[x,z]+' at '+[p.x,p.z])
  }
  return p
}

for(const name of ['canopy','forge']){
  test(name+' carries a rider, crosses the high span and returns after an edit',()=>{
    for(const seed of ['alder-17','ravine','basalt-9','ash']){
      let w=generate(name,seed,{},9)
      const [a,b]=w.transit.lifts
      const street=id=>road(w,id+'-ascent').slice(0,-1)
      let p=walk(w,start(w),[...street('west'),[a.x,a.z]])
      assert.match(transitName(w,p),/street/)
      assert.deepEqual(moveLift(w,p,1.1),p)
      assert.deepEqual(moveLift(w,p,NaN),p)
      const snapshot=JSON.stringify(w)
      for(let i=1;i<=60;i++){
        const q=moveLift(w,p,i/60)
        assert.ok(walkable(w,q)&&q.eye>p.eye)
        assert.equal(q.x,p.x)
        p=q
      }
      assert.equal(JSON.stringify(w),snapshot)
      assert.match(transitName(w,p),/Upper/)
      p=walk(w,p,[[0,a.z]])
      assert.equal(transitName(w,p),'High crossing')
      assert.ok(Math.abs(travel(w,p,0,20).z-p.z)<2.5)
      for(const next of [edit(w,'east',{style:'gnomish'}),reseed(w,'brook'),copy(w)]){
        keepLanding(w,next)
        w=next
        assert.ok(walkable(w,p))
        assert.equal(heightOf(w),1)
        walk(w,p,[[a.x,a.z]])
      }
      p=walk(w,p,[[b.x,b.z]])
      p=moveLift(w,p,0)
      assert.equal(heightOf(w),0)
      assert.ok(walkable(w,p))
      p=walk(w,p,[...street('east').reverse(),[0,0]])
      assert.deepEqual(moveLift(w,p,1),p)
      assert.equal(heightOf(w),0)
    }
  })
}

test('warehouse to mooring and back on each bank, without jumping cameras',()=>{
  for(const wave of [9,10])for(const seed of ['alder-17','tiller','tar','mist']){
    const w=generate('port',seed,{east:{bay:7},west:{bay:-7}},wave)
    for(const [i,b] of w.buildings.slice(0,2).entries()){
      const side=i?1:-1
      const path=portPath(w,side)
      const room=toWorld(b,b.bay,b.d/2-3)
      const route=[[0,0],...b.approach,room]
      const p=walk(w,start(w),route)
      const quay=walk(w,p,[...route.reverse(),...path])
      assert.equal(transitName(w,quay),'Quay · low water')
      assert.ok(routeSafe(w,path))
      walk(w,quay,[...path].reverse())
    }
  }
})

test('follow the rear service road through a warehouse to a working pier',()=>{
  for(const wave of [9,10])for(const seed of ['breakwater','pale-ivy']){
    const w=generate('port',seed,{west:{wing:true,bay:7},east:{wing:true,bay:-7}},wave)
    for(const [i,b] of w.buildings.slice(0,2).entries()){
      const service=w.roads.find(r=>r.id===b.id+'-rear')
      const inside=b.d/2-3.5
      const path=[...service.approach,b.rear.center,toWorld(b,0,inside),
        toWorld(b,b.bay,inside),...b.approach.toReversed(),...portPath(w,i?1:-1)]
      const q=walk(w,start(w),path)
      assert.equal(transitName(w,q),'Quay · low water')
      walk(w,q,[...path.reverse(),[0,0]])
    }
  }
})

test('storm closes both quays, opens a marked detour and preserves the dry town',()=>{
  for(let i=0;i<16;i++){
    const w=generate('port','flood-'+i,{east:{style:'dwarven',wing:true}},10)
    const wet=tide(w,true)
    assert.equal(w.river.water,0)
    assert.equal(wet.river.water,6)
    for(const side of [-1,1]){
      const low=portPath(w,side),high=portPath(wet,side)
      assert.ok(!routeSafe(wet,low))
      assert.ok(routeSafe(wet,high))
      assert.equal(deck(wet,...low.at(-1),0),null)
      const q=walk(wet,start(wet),high)
      walk(wet,q,high.reverse())
      const tower=w.transit.district.buildings.find(b=>b.tower&&Math.sign(b.x)===side)
      assert.ok(tower)
      assert.equal(deck(w,tower.x,tower.z,0),null)
    }
    assert.deepEqual(copy(wet),wet)
    assert.deepEqual(tide(copy(wet),false),w)
  }
})

test('water state cannot replace validated terrain or be imposed on a dry-only edition',()=>{
  const w=generate('port','storm',{},10)
  const saved=structuredClone(saveMap(tide(w,true)))
  saved.map.transit.district.buildings[0].x+=4
  assert.throws(()=>openMap(saved))
  assert.throws(()=>tide(generate('port','storm',{},9),true))
  assert.throws(()=>tide(w,6))
  assert.throws(()=>openMap({...saveMap(tide(w,true)),version:2}))
  for(const wave of [5,6,7,8,9,10]){
    const town=generate('port','harbour',{},wave)
    assert.deepEqual(copy(town),town)
  }
})
