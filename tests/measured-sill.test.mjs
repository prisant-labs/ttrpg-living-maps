import test from 'node:test'
import assert from 'node:assert/strict'
import {angledHall} from '../examples/angled-hall.mjs'
import {validate} from '../engine/settlements/model.mjs'
import {standingWalk} from '../engine/settlements/clearance-walk.mjs'
import {openingState} from '../engine/settlements/opening.mjs'

const world=angledHall(),id='hall-south',site='guild',units='m'
const p=world.nodes.find(n=>n.id===id)
const a=14*Math.PI/180, c=Math.cos(a),s=Math.sin(a)
function enter(x,apertures,open=[id],height=1.8){
 const start={x:p.x+c*x-s*.9,z:p.z+s*x+c*.9,y:p.y}
 return standingWalk(world,{start,apertures,open,body:{height,radius:.29}})
}
for(const width of [.9,1.2,1.8,2,2.6]){
 test('Rotated '+width+' m measurement gates both jambs, door and headroom',()=>{
  const cut={width,height:2.3,site,id,units}
  for(const x of [-.85,-.31,0,.31,.85]){
   const clear=openingState({...cut,open:true,blocked:false,x,radius:.29,bodyHeight:1.8}).canCross
   const walk=enter(x,[cut])
   assert.equal(walk.move(s*1.8,-c*1.8).blocked,!clear)
   if(clear)assert.equal(walk.move(-s*1.8,c*1.8).blocked,false)
   assert.ok(enter(x,[cut],[]).move(s*1.8,-c*1.8).blocked)
   assert.ok(enter(x,[cut],[id],2.4).move(s*1.8,-c*1.8).blocked)
  }
 })
}
test('Measurements must be associated with the right door and unit',()=>{
 const ok={width:2.6,height:2.45,site,id,units}
 for(const invalid of [{site:'old'},{id:'unknown'},{width:23},{height:4},{units:'ft'},{width:0},{height:NaN}]){
  assert.throws(()=>enter(0,[{...ok,...invalid}]))
 }
 assert.throws(()=>enter(0,[ok,ok]))
 const w=enter(.85,[ok])
 ok.width=.9
 assert.equal(w.move(s*1.8,-c*1.8).blocked,false)
 assert.equal(enter(.85).move(s*1.8,-c*1.8).blocked,true)
})
test('Separate door records cannot compete for a single measured wall',()=>{
 const w=angledHall(),alias='alternate'
 w.nodes.push({...p,id:alias})
 const link=w.edges.find(e=>e.kind==='room'&&[e.a,e.b].includes(id))
 w.edges.push({...link,id:'alternate-hall',a:link.a===id?alias:link.a,b:link.b===id?alias:link.b})
 w.sites.find(o=>o.id===site).doors.push(alias)
 validate(w)
 for(const door of [alias,id]){
  const apertures=[{id:door,width:.1,height:2.2,units,site}]
  assert.throws(()=>standingWalk(w,{apertures,open:[id]}),/Ambiguous measured wall/)
 }
})
