import test from 'node:test'
import assert from 'node:assert/strict'
import {floorAtlas} from '../engine/settlements/route-atlas.mjs'
import {measuredTreads} from '../engine/settlements/measured-room.mjs'
import {floorAtlasHTML} from '../studio/floor-atlas.mjs'

import {shallowHall} from '../examples/shallow-hall.mjs'

test('shallow two-storey plans preserve offset entrances without adding a second route',()=>{
  for(const angle of [0,30,-90]){
    const {world,measured}=shallowHall(angle)
    const original=structuredClone({world,measured})
    const inferred=floorAtlas(world)
    assert.equal(inferred.floors[0].stair,null)
    const atlas=floorAtlas(world,{measured}),[ground,upper]=atlas.floors
    assert.deepEqual(atlas.journey,inferred.journey)
    assert.deepEqual(ground.links,inferred.floors[0].links)
    assert.equal(ground.doors[1].x,measured.w/2)
    assert.equal(ground.doors[1].z,-1.9812)
    assert.equal(upper.y,2+3.020568)
    assert.deepEqual([...ground.furniture,...upper.furniture],measured.furniture)
    const treads=measuredTreads(ground.stair)
    assert.equal(treads.length,14)
    assert.ok(treads.every(({y,z},i)=>Math.abs(y-(i+1)*3.020568/14)<1e-8 &&
      Math.abs(z-(2-(i+.5)*3.2/14))<1e-8))
    const html=floorAtlasHTML(world,{measured,closed:['path']})
    assert.equal(html.match(/Measured floor/g).length,2)
    assert.equal(html.match(/14 steps/g).length,2)
    assert.equal(html.match(/#777d75/g).length,26)
    assert.equal(html.match(/rotate\(45\)|rotate\(15\)|rotate\(135\)/g).length,1)
    assert.match(html,/Blocked/)
    assert.doesNotMatch(html,/Inferred|data-route|NaN/)
    ground.furniture[0].x=0
    assert.deepEqual({world,measured},original)
  }
})

test('standalone tread geometry rejects unbounded counts and malformed dimensions',()=>{
  const {measured:{stair}}=shallowHall()
  for(const patch of [{steps:129},{steps:0},{steps:1.5},{d:0},{w:NaN},{x:Infinity},{h:-1}])
    assert.throws(()=>measuredTreads({...stair,...patch}),/measured stair/)
})

test('stale dimensions, unsafe furniture, unmatched doors and unbounded geometry fail closed',()=>{
  for(const change of [
    s=>s.site='shop',s=>s.d++,s=>s.openings=[],
    s=>s.openings[0].offset=.5,s=>s.openings[1].offset=4,
    s=>s.openings[1].width=Infinity,s=>s.openings.push({...s.openings[1]}),
    s=>s.stair.steps=1e7,s=>s.stair.z=1.7,s=>s.stair.x=NaN,
    s=>s.stair.x=0,s=>s.stair.direction='south',
    s=>Object.assign(s.furniture[0],{kind:'partition',x:0,z:1.2}),
    s=>s.furniture.push(s.furniture[0]),s=>s.furniture[0].kind='<script>',
    s=>Object.assign(s.furniture[0],{x:0,z:3}),
    s=>Object.assign(s.furniture[0],{x:-3,z:2.55}),
    s=>Object.assign(s.furniture[1],{x:-3,z:-2.25}),
    s=>Object.assign(s.furniture[1],{x:-3,z:0}),
    s=>Object.assign(s.furniture[0],{x:4.95,z:-2})
  ]){
    const {world,measured}=shallowHall()
    change(measured)
    assert.throws(()=>floorAtlasHTML(world,{measured}),/measured/,String(change))
  }
})
