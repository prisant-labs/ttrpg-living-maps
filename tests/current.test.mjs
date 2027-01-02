import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {open,save} from '../engine/settlements/model.mjs'
import {createLandscape} from '../engine/settlements/landscape.mjs'
import {current} from '../engine/settlements/current.mjs'
import {angledHall} from '../examples/angled-hall.mjs'

const read=id=>open(readFileSync(new URL('../examples/'+id+'.json',import.meta.url),'utf8'))
const chalk=read('trindle-chalk'), port=read('port-settlement'), vale=angledHall()
const landscape=(w,options)=>createLandscape(w,{enabled:true,...options})
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)
for(const world of [vale,port]){
 test(world.name+' · parcel and wake follow wet faces, including in winter',()=>{
  const before=save(world)
  for(const season of ['summer','winter']){
   const land=landscape(world,{season,tide:1.4}),flow=current(world,land)
   const original=[...land.closed]
   const {head:first}=flow.at(0),end=flow.at(1)
   assert.equal(first.metres,0)
   assert.equal(end.head.metres,flow.length)
   assert.equal(end.stop,null)
   assert.equal(end.blocked,false)
   for(const key of ['x','z']){
    near(first[key],world.water[0][key])
    near(end.head[key],world.water.at(-1)[key])
   }
   let last=first
   for(let i=0;i<=100;i++){
    const {head,marks}=flow.at(i/100)
    assert.ok(head.metres>=last.metres&&head.y<=last.y+1e-8)
    for(const p of [head,...marks]){
     const surface=land.water.surface(p.x,p.z)
     assert.ok(surface.water!==null&&!surface.ice&&p.metres<=head.metres)
     near(surface.water,p.y)
     near(Math.hypot(p.dx,p.dz),1)
    }
    last=head
   }
   assert.deepEqual(land.closed,original)
  }
  assert.equal(save(world),before)
 })
 test(world.name+' · stopping never wraps or moves the map, seeking is repeatable',()=>{
  const land=landscape(world),flow=current(world,land,{stop:.42})
  const before=flow.at(.16),after=flow.at(1)
  assert.equal(before.blocked,false)
  assert.equal(after.blocked,true)
  near(after.head.metres,.42*flow.length)
  assert.deepEqual(after.head,after.stop)
  assert.deepEqual(after.marks,flow.at(.96).marks)
  after.head.x=999
  assert.deepEqual(before,flow.at(.16))
  assert.notEqual(flow.at(1).head.x,999)
  assert.equal(current(world,land,{stop:0}).at(0).blocked,true)
  assert.ok(current(world,landscape(world,{tide:1.4})).duration>flow.duration)
 })
}
test('dry, stale, mismatched or malformed current requests cannot add water',()=>{
 const land=landscape(vale),flow=current(vale,land)
 assert.equal(current(chalk,landscape(chalk)),null)
 assert.throws(()=>current(port,land))
 assert.throws(()=>current(vale,null))
 assert.throws(()=>current(vale,{...land}))
 const changed=structuredClone(vale)
 changed.water[0].y+=1
 assert.throws(()=>current(changed,land))
 for(const value of [-1,1.01,null,NaN,Infinity,'0',{},[]]){
  assert.throws(()=>flow.at(value))
  assert.throws(()=>current(vale,land,{stop:value}))
 }
 assert.throws(()=>current(vale,land,{stoppage:.3}))
})
test('the straight quay slows at high water and the shore lags the centre',()=>{
 const [start,end]=port.water
 const length=end.z-start.z
 for(const tide of [0,.7,1.4]){
  const land=landscape(port,{tide}),flow=current(port,land)
  const speed=(1.85-.98*tide/1.4)*Math.sqrt(10/start.width)
  for(const seconds of [1,3,6,12]){
   const frame=flow.at(seconds/flow.duration)
   near(frame.head.z,start.z+seconds*speed)
   const side=frame.marks.find(p=>p.lane===.24)
   near(side.z,start.z+seconds*speed*(1-.66*.24**2))
   assert.ok(side.metres<frame.head.metres)
  }
  const stop=current(port,land,{stop:length/flow.length}).at(1)
  near(stop.head.z,end.z)
  assert.ok(stop.marks.every(m=>m.z<end.z))
 }
})
