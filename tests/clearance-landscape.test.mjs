import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {angledHall} from '../examples/angled-hall.mjs'
import {route,validate} from '../engine/settlements/model.mjs'
import {createLandscape} from '../engine/settlements/landscape.mjs'
import {standingWalk} from '../engine/settlements/clearance-walk.mjs'
import {inspectRoute} from '../engine/settlements/clearance-route.mjs'
import {waterRows} from '../engine/settlements/water-strip.mjs'

const original=name=>JSON.parse(readFileSync(new URL('../examples/'+name+'.json',import.meta.url)))
const grade=(world,tide=0)=>createLandscape(world,{enabled:true,tide,season:'winter',rain:true,melt:.25})
const chalk=original('trindle-chalk'),hall=angledHall()
const valley=grade(hall),flood=grade(hall,4)
const point=(id,x,z,y=20)=>({id,name:id,x,z,y})
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' differs from '+b)

test('a checked alternative changes the suggested trip, never the actual barriers',()=>{
  const snapshot=structuredClone(hall)
  const first=inspectRoute(hall,'hall',{land:valley})
  assert.deepEqual(first.trials.map(t=>t.ok),[true,false])
  assert.equal(first.trials[1].stop.toward,'fork')
  assert.equal(first.ok,false)
  const high=inspectRoute(hall,'hall',{land:valley,avoid:['low']})
  assert.ok(high.ok)
  assert.equal(high.closed.length,0)
  assert.ok(high.path.some(n=>n.id==='high-east'))
  assert.ok(high.trials.every(t=>t.reached.at(-1)===hall.start))
  const wet=inspectRoute(hall,'hall',{land:flood})
  assert.ok(wet.ok)
  assert.deepEqual(wet.closed,['low'])
  assert.deepEqual(wet.path,high.path)
  assert.equal(inspectRoute(hall,'hall',{land:flood,closed:['high']}).ok,false)
  const bottom=hall.nodes.find(n=>n.id==='low-west')
  assert.throws(()=>standingWalk(hall,{land:flood,start:bottom}),/Blocked/)
  assert.deepEqual(hall,snapshot)
})

test('rotated Skyloom uses its own survey, remains dry and rejects a stale slope or foreign closure',()=>{
  const land=grade(chalk),door=chalk.nodes.find(n=>n.id==='loomDoor')
  const trip=inspectRoute(chalk,'loom',{land})
  assert.ok(trip.ok)
  assert.ok(trip.trials.every(t=>t.reached.at(-1)===chalk.start))
  assert.deepEqual(land.closed,[])
  assert.equal(land.at(door.x,door.z).water,null)
  assert.ok(land.sheltered(door.x,door.z,door.y+1))
  assert.throws(()=>standingWalk(chalk,{land:flood}),/survey/)
  assert.throws(()=>inspectRoute(chalk,'loom',{land:{...land}}),/survey/)
  const changed=structuredClone(chalk)
  changed.land[0].y-=.03
  assert.throws(()=>inspectRoute(changed,'loom',{land}),/survey/)
  assert.throws(()=>inspectRoute(chalk,'loom',{land,closed:['low']}),/closure/)
})

test('the flared harbor retains its drawn ends and the bridge holds at deck height',()=>{
  const port=original('port-settlement')
  const high=grade(port,3),quay=port.nodes.find(n=>n.id==='foot')
  const rows=waterRows(port.water)
  for(const [i,r] of high.water.reaches.entries()){
    const expected=[rows[i](-.5),rows[i+1](-.5),rows[i+1](.5),rows[i](.5)]
    for(const [j,p] of r.poly.entries()){
      close(p.x,expected[j][0]);close(p.z,expected[j][2]);close(p.y,expected[j][1]+3)
    }
  }
  assert.equal(high.at(quay.x,quay.z).water,null)
  close(standingWalk(port,{land:high,start:quay}).read().y,quay.y)
  assert.deepEqual(high.closed,['span'])
  assert.ok(!inspectRoute(port,'inside',{land:high}).ok)
  assert.ok(inspectRoute(port,'west',{land:high}).ok)
})

function plaza(){
  const world=angledHall()
  const x=80,z=100,y=20
  const nodes=[point('center',x,z-3),point('gate',x,z),point('west',x-4,z+8),point('east',x+4,z+8)]
  const sites=[{...world.sites[0],id:'single',x,y,z:z-3,w:6,d:6,angle:0,floors:1,doors:['gate']}]
  const edges=['center','west','east'].map((id,i)=>({id:'to-'+id,a:'gate',b:id,width:i?.5:2,kind:i?'street':'room'}))
  return validate({...world,sites,nodes,edges,water:[],land:[{x,z,y,w:24,d:24}],start:'center',targets:['east']})
}

test('a graph choice through a physically sealed common landing cannot certify passage',()=>{
  const world=plaza(),land=grade(world)
  for(const [open,blocked] of [['east','west'],['west','east']]){
    const closed=['to-'+blocked]
    assert.equal(route(world,open,closed).length,3)
    assert.ok(inspectRoute(world,open,{land}).ok)
    assert.ok(inspectRoute(world,open,{land,avoid:closed}).ok)
    const held=inspectRoute(world,open,{land,closed})
    assert.ok(!held.ok)
    assert.ok(held.trials.every(t=>t.stop?.toward==='gate'))
  }
})

test('graded shoulders follow the rendered triangles and cannot span a millimetre void',()=>{
  const world=plaza()
  const tile=(lo,hi,y)=>({x:(lo+hi)/2,z:100,w:hi-lo,d:24,y})
  world.land=[tile(68,73,20),tile(73,74,20.5),tile(74,75,20),tile(75.001,92,20)]
  const land=grade(world)
  const begin={x:71,z:109,y:land.at(71,109).ground}
  // Exact positions on either side of a gap belong to the extant triangle.
  for(const x of [75,75.001]){
    const y=land.at(x,109).ground
    assert.ok(Number.isFinite(y))
    close(standingWalk(world,{land,start:{x,z:109,y}}).read().y,y)
  }
  const actor=standingWalk(world,{land,start:begin})
  const p=actor.move(1.85,0)
  assert.ok(!p.blocked);close(p.y,land.at(p.x,p.z).ground)
  assert.ok(p.y>begin.y)
  const stopped=actor.move(4,0)
  assert.ok(stopped.blocked)
  close(stopped.x,75)
  const fresh=standingWalk(world,{land,start:stopped})
  const retreat=fresh.move(begin.x-stopped.x,0)
  assert.ok(!retreat.blocked);close(retreat.y,begin.y)
})
