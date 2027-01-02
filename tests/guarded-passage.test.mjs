import {guardedPassage,readPassage} from '../engine/settlements/route-passage.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
const end=(site,to,x)=>({
  portal:{site,to,id:site+'-gate',target:to+'-gate',edition:site+'-2',targetEdition:to+'-2',floor:'deck',x,y:0,bearing:90,units:'m',scale:'measured',visibility:'arrival',reverse:'both'},
  route:[[0,0,0],[8,0,0]],stair:null
})
const pair={version:1,id:'review',ends:[end('quay','tower',2),end('tower','quay',5)]}
test('Reference, proposed and mixed-unit links cannot authorize a measured walk',()=>{
 for(const change of [{scale:'reference'},{scale:'proposal'},{units:'ft'}]){
   const p=structuredClone(pair)
   Object.assign(p.ends[1].portal,change)
   assert.throws(()=>readPassage(JSON.stringify(p)))
 }
})
const action={type:'enter',party:'red',revision:0,site:'quay',event:'1'.repeat(32),outside:'f'.repeat(64),inside:'a'.repeat(64)}
const observations={party:'red',revision:0,authorized:true,routeClear:true,ends:pair.ends.map(({portal:p})=>({
  site:p.site,anchor:p.id,edition:p.edition,floor:p.floor,units:p.units,
  door:{atDoor:true,width:1,height:2.3,radius:.4,bodyHeight:2,open:true,blocked:false,x:0}
}))}
const first=guardedPassage(pair,null,action,observations)
const receive={...action,revision:1,site:'tower',type:'receive'}
function trial(action,change=()=>{},raw=null) {
  const obs=structuredClone(observations)
  change(obs)
  try {
    const {phase,party}=guardedPassage(pair,raw,action,obs)
    return {party,phase}
  } catch(e) {return 'held'}
}
const prior=JSON.stringify(first)
const results={
  valid:trial(action),
  wrongPartyAtEntry:trial({...action,party:'blue'}),
  missingParty:trial(action,o=>delete o.party),
  noAuthority:trial(action,o=>o.authorized=false),
  heldRoute:trial(action,o=>o.routeClear=false),
  staleFloor:trial(action,o=>o.ends[1].floor='other'),
  closed:trial(action,o=>o.ends[0].door.open=false),
  jammed:trial(action,o=>o.ends[1].door.blocked=true),
  narrow:trial(action,o=>o.ends[1].door.width=.68),
  sameBodyBothEnds:trial(action,o=>{o.ends[1].door.width=.68;o.ends[1].door.radius=.2}),
  receiveCurrent:trial(receive,o=>o.revision=1,prior),
  receiveOldObservation:trial(receive,undefined,prior),
  receiveOtherObservation:trial(receive,o=>{o.party='blue';o.revision=1},prior),
  receiveOtherParty:trial({...receive,party:'blue'},o=>{o.party='blue';o.revision=1},prior)
}
for(const [name,actual] of Object.entries(results)){
 test('Check observations · '+name,()=>assert.deepEqual(actual,
   name==='valid'?{party:'red',phase:'entering'}:
   name==='receiveCurrent'?{party:'red',phase:'inside'}:'held'))
}
