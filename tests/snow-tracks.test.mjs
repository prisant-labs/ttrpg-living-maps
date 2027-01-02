import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {angledHall} from '../examples/angled-hall.mjs'
import {createLandscape} from '../engine/settlements/landscape.mjs'
import {inspectRoute} from '../engine/settlements/clearance-route.mjs'
import {snowTracks} from '../engine/settlements/snow-tracks.mjs'

const ash=angledHall()
const chalk=JSON.parse(readFileSync('examples/trindle-chalk.json'))
const winter=(world,options={})=>createLandscape(world,{enabled:true,season:'winter',...options})
const land=winter(ash,{tide:4})
const trail=inspectRoute(ash,'hall',{land}).path

for(const [world,target,terrain] of [[ash,'hall',land],[chalk,'loom',winter(chalk)]]){
  test(world.name+' holds a winter pass across replay and undo without changing travel',()=>{
    const before=inspectRoute(world,target,{land:terrain})
    assert.ok(before.ok,before.reason)
    const fresh=snowTracks(world,terrain)
    const boot=fresh.boot(before.path)
    assert.ok(boot.marks.length>10)
    const {x,z}=boot.marks[0]
    const repeat=boot.boot(before.path)
    const cut=repeat.cut(before.path)
    assert.ok(boot.at(x,z)<fresh.at(x,z))
    assert.ok(repeat.at(x,z)<boot.at(x,z))
    assert.ok(cut.at(x,z)<repeat.at(x,z))
    const replay=snowTracks(world,terrain,JSON.parse(JSON.stringify(cut.record)))
    assert.deepEqual(replay.marks,cut.marks)
    assert.deepEqual(replay.undo().marks,repeat.marks)
    assert.equal(replay.clear().count,0)
    assert.deepEqual(inspectRoute(world,target,{land:terrain}),before)
    assert.equal(fresh.marks.length,0)
    assert.throws(()=>{cut.record.edits[0].path[0].x++})
  })
}

test('an eight-foot pass has five alternating steps regardless of frame subdivision',()=>{
  const base=snowTracks(ash,land)
  const {x,z}=trail[0]
  const p=[{x,z},{x:x+2.4384,z}]
  const prints=base.boot(p)
  assert.equal(prints.marks.length,5)
  assert.deepEqual(prints.marks.map(m=>Math.sign(m.z-z)),[-1,1,-1,1,-1])
  const fine=base.boot([p[0],{x:x+.39,z},p[1]])
  assert.equal(fine.marks.length,5)
  fine.marks.forEach((m,i)=>assert.ok(Math.abs(m.x-prints.marks[i].x)<1e-10))
  assert.equal(snowTracks(ash,winter(ash,{melt:1})).boot(p).marks.length,0)
})

test('water, terrain gaps and shelter never carry marks',()=>{
  const base=snowTracks(ash,land)
  const {x,z}=ash.sites[0]
  assert.equal(base.cut([{x,z},{x:x+.1,z}]).marks.length,0)
  const [a,b,c]=land.water.facets[0].points
  const point={x:(a.x+b.x+c.x)/3,z:(a.z+b.z+c.z)/3}
  assert.equal(base.at(point.x,point.z),0)
  assert.equal(base.at(-1e6,-1e6),0)
  assert.equal(base.undo().count,0)
})

test('stale surveys, malformed edits and unbounded work are refused',()=>{
  const base=snowTracks(ash,land),saved=base.boot(trail).record
  assert.throws(()=>snowTracks(chalk,land))
  assert.throws(()=>snowTracks(chalk,winter(chalk),saved))
  assert.throws(()=>snowTracks(ash,winter(ash),saved))
  assert.throws(()=>snowTracks(ash,winter(ash,{season:'summer'})))
  for(const edits of [null,{},Array(17).fill(saved.edits[0]),[{kind:'grant',path:trail}],
    [{kind:'boot',path:[null,null]}],[{...saved.edits[0],rights:true}]]){
    assert.throws(()=>snowTracks(ash,land,{...saved,edits}))
  }
  for(const path of [[],[trail[0]],Array(257).fill(trail[0]),[trail[0],{x:NaN,z:0}],
    [trail[0],{x:1e7,z:0}],Array.from({length:200},(_,i)=>({x:i%2?130:300,z:120}))]){
    assert.throws(()=>base.cut(path))
  }
  assert.throws(()=>base.at(NaN,0))
})
