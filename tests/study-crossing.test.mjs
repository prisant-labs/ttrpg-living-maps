import test from 'node:test'
import assert from 'node:assert/strict'
import {openingState} from '../engine/settlements/opening.mjs'
import {studyPassage} from '../engine/settlements/study-crossing.mjs'
for(const [station,angle] of [['hall-south',14],['loomDoor',36.86989764584402]]){
 test(station+' commits only a current matching arrival on either leg',()=>{
  const gate=studyPassage({station,angle,outside:'f'.repeat(64),inside:'e'.repeat(64)})
  const source=openingState({open:true,blocked:false,bodyHeight:1.8,radius:.29,width:2,height:2.45})
  const input={party:'demo',source,target:source,from:station+'.street.0',to:station+'.hall.0',
   sourceRevision:'first',targetRevision:'first',pose:{x:0,y:0,z:4.8,yaw:0}}
  const back={...input,from:input.to,to:input.from,pose:{x:0,y:0,z:-4,yaw:180}}
  assert.equal(gate.begin(back).ok,false)
  assert.equal(gate.begin({...input,party:'other'}).ok,false)
  for(const invalid of [{pose:{...input.pose,x:100}},{pose:back.pose},{targetRevision:'other'},
    {source:{...source,scale:'proposal'}},{target:{...source,units:'ft'}},{authorized:false},
    {visibility:'hidden'},{routeClear:false}]){
   assert.equal(gate.begin({...input,...invalid}).ok,false)
  }
  assert.throws(()=>studyPassage({station,angle:String(angle)}))
  const cancelled=gate.begin(input)
  assert.equal(gate.cancel(cancelled.ticket).restore.z,4.8)
  const first=gate.begin(input)
  assert.equal(gate.finish(first.ticket,{...input,target:{...source,blocked:true}}).ok,false)
  assert.equal(gate.status().revision,0)
  const next=gate.begin(input)
  assert.equal(gate.finish(first.ticket,input).ok,false)
  assert.ok(gate.finish(next.ticket,input).ok)
  assert.equal(gate.status().phase,'inside')
  const stale=gate.begin(back)
  assert.equal(gate.finish(stale.ticket,{...back,sourceRevision:'changed'}).ok,false)
  assert.equal(gate.status().revision,2)
  const exit=gate.begin(back)
  assert.ok(gate.finish(exit.ticket,back).ok)
  assert.deepEqual(gate.status(),{phase:'home',revision:4})
 })
}
