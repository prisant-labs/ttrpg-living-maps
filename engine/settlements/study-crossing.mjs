import {createCrossing,openingState} from './opening.mjs'
import {readPassage,guardedPassage} from './route-passage.mjs'

// One rehearsal in one tab. Pin the two local 0 m sill anchors, the
// immutable study descriptors and the party. Never read a campaign save.
export function studyPassage({station,angle,outside,inside,party='demo'}){
 if(!Number.isFinite(angle)||Math.abs(angle)>360)throw new RangeError('Invalid sill bearing')
 const end=(home)=>{
  const site=home?'street':'hall',to=home?'hall':'street'
  return {portal:{site,id:station,edition:site+'-study',floor:'ground',
    x:0,y:0,units:'m',scale:'measured',bearing:(angle+(home?0:180)+360)%360,
    visibility:'arrival',to,target:station,targetEdition:to+'-study',reverse:'both'},
    route:[[0,0,home?4.8:-4],[0,0,0]],stair:null}
 }
 const pair=readPassage(JSON.stringify({version:1,id:station,ends:[end(true),end(false)]}))
 const crossing=createCrossing()
 let committed=null,pending=null
 const reason='The measured arrival changed. Return to the previous side.'
 function observe(input,action,raw){
  const entering=input.from===station+'.street.0'
  const exact=(v,keys)=>v&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))
  const {pose}=input
  if(!exact(input,['from','to','party','sourceRevision','targetRevision','pose','source','target'])||
     input.sourceRevision!=='first'||input.targetRevision!=='first'||
     !exact(pose,['x','y','z','yaw'])||pose.x!==0||pose.y!==0||
     pose.z!==(entering?4.8:-4)||pose.yaw!==(entering?0:180))throw Error(reason)
  for(const observed of [input.source,input.target]){
   const checked=openingState(observed)
   if(!exact(observed,Object.keys(checked))||!checked.canCross||checked.x!==0||
      checked.width!==2||checked.height!==2.45||checked.radius!==.29||checked.bodyHeight!==1.8)
     throw Error(reason)
  }
  if(input.party!==party || input.from!==station+(entering?'.street.0':'.hall.0') ||
     input.to!==station+(entering?'.hall.0':'.street.0'))throw Error(reason)
  return guardedPassage(pair,raw,action,{party,revision:action.revision,
   authorized:true,routeClear:input.source.canCross&&input.target.canCross,
   ends:pair.ends.map(({portal:p},i)=>({site:p.site,anchor:p.id,edition:p.edition,
    floor:p.floor,units:p.units,door:(i===0)===entering?input.source:input.target}))})
 }
 function begin(input){
  const ticket=crossing.begin(input)
  if(!ticket.ok)return ticket
  try{
   const home=!committed||committed.phase==='home'
   if(input.from!==station+(home?'.street.0':'.hall.0'))throw Error(reason)
   const event=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
   const action={type:home?'enter':'leave',site:home?'street':'hall',party,
    revision:committed?.revision??0,event,outside,inside}
   const staged=observe(input,action,committed?JSON.stringify(committed):null)
   pending={ticket:ticket.ticket,staged,action}
   return ticket
  }catch{
   crossing.cancel(ticket.ticket)
   return {ok:false,reason}
  }
 }
 function cancel(ticket){
  if(pending?.ticket===ticket)pending=null
  return crossing.cancel(ticket)
 }
 function finish(ticket,input){
  if(!pending||pending.ticket!==ticket)return {ok:false,reason,restore:null}
  const {staged,action}=pending
  let arrival
  try{
   arrival=observe(input,{...action,type:'receive',revision:staged.revision,
     site:action.site==='street'?'hall':'street'},JSON.stringify(staged))
  }catch{return {...cancel(ticket),reason}}
  pending=null
  const result=crossing.finish(ticket,input)
  if(result.ok)committed=arrival
  return result
 }
 return Object.freeze({begin,cancel,finish,status:()=>({phase:committed?.phase??'home',revision:committed?.revision??0})})
}
