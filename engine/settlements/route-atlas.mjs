import {open, validate, route} from './model.mjs'
import {length, sample} from './walk.mjs'
import {roomLayout} from './detail-walk-layout.mjs'
import {measuredRoom} from './measured-room.mjs'
import {checkStudy} from './detail-edition.mjs'

// Survey coordinates remain in world metres. Only the contents of a slice
// use building-local metres. No study notes, visit or player data in a plate.
function survey(input) {
  return input && Object.hasOwn(input,'runtime') ? checkStudy(input).world : validate(input)
}

function checkSelection(world,target,closed,site) {
  if(target!==null && !world.targets.includes(target))throw new RangeError('Unknown atlas destination')
  if(site!==undefined && !world.sites.some(s=>s.id===site))throw new RangeError('Unknown atlas building')
  const ids=new Set(world.edges.map(e=>e.id))
  if(!Array.isArray(closed) || closed.length>ids.size || new Set(closed).size!==closed.length ||
     !closed.every(id=>ids.has(id)))throw new RangeError('Unknown or repeated atlas closure')
}

function sliceReason(site) {
  if(!site)return 'No building selected for a floor study.'
  if(!site.doors.length)return 'Footprint only. No surveyed doorway.'
  if(Math.min(site.w,site.d)<2.6)return 'Footprint only. Too small for a detailed entrance.'
  return null
}

function slices(site,nodes,links,measured) {
  const reason=sliceReason(site)
  const inferred=measured===undefined
  if(reason && !inferred)throw new RangeError(reason)
  if(reason)return {reason,floors:[]}
  const {doors,stair,furniture}=inferred?roomLayout(site,nodes):measuredRoom(site,nodes,measured)
  const at=level=>furniture.filter(item=>item.level===level)
  const roomLinks=links.filter(link=>link.kind==='room' &&
    (site.doors.includes(link.a.id)||site.doors.includes(link.b.id)))
  const floors=[{level:0,y:site.y,inferred,doors,furniture:at(0),stair,links:roomLinks}]
  if(stair)floors.push({level:1,y:site.y+stair.h,inferred,doors:[],furniture:at(1),stair,links:[]})
  return {floors,reason:site.floors>floors.length ?
    'Additional storeys have no supported floor layout.' : null}
}

function measure(path,links) {
  const pair=(a,b)=>a<b?a+':'+b:b+':'+a
  const byPair=new Map(links.map(link=>[pair(link.a.id,link.b.id),link]))
  let metres=0,ascent=0,descent=0
  const stops=path.map((node,i)=>{
    if(!i)return {node,metres}
    const previous=path[i-1], link=byPair.get(pair(previous.id,node.id))
    const span=length([previous,node]),rise=node.y-previous.y
    metres+=span
    ascent+=Math.max(0,rise)
    descent+=Math.max(0,-rise)
    link.onRoute=true
    return {node,metres,span,rise,kind:link.kind,edge:link.id}
  })
  // Fixed bound on symbols even on long, folded paths.
  const interval=metres ? niceDistance(metres/6) : null
  const marks=[]
  for(let i=1;interval && i*interval<metres-1e-8;i++){
    marks.push({metres:i*interval,...sample(path,i*interval)})
  }
  return {metres:path.length?metres:null,ascent,descent,stops,interval,marks}
}

// Largest 1, 2 or 5 times a power of ten that fits the available span.
export function niceDistance(span) {
  const unit=10**Math.floor(Math.log10(span))
  return (span>=5*unit?5:span>=2*unit?2:1)*unit
}

export function floorAtlas(input,options={}) {
  const world=survey(input)
  const {target=world.targets[0]??null,closed=[],site}=options
  checkSelection(world,target,closed,site)
  const {avoid=[],hold=false}=options
  checkSelection(world,target,avoid,site)
  if(typeof hold!=='boolean')throw new TypeError('Expected a route decision')
  const path=target===null||hold?[]:route(world,target,[...new Set([...closed,...avoid])])
  const nodes=new Map(world.nodes.map(n=>[n.id,{...n}]))
  const blocked=new Set(closed)
  const links=world.edges.map(({id,a,b,kind,width})=>({
    id,a:nodes.get(a),b:nodes.get(b),kind,width,closed:blocked.has(id),onRoute:false
  }))
  // Resolve even disconnected destinations by the actual room link. Never
  // borrow a building merely because a path passed its door.
  const rooms=links.filter(e=>e.kind==='room' && (e.a.id===target||e.b.id===target))
  const sites=world.sites.map(s=>({...s,doors:[...s.doors]}))
  const selected=sites.find(s=>site!==undefined ? s.id===site :
    s.doors.some(id=>rooms.some(e=>e.a.id===id||e.b.id===id)))
  const journey=measure(path.map(n=>nodes.get(n.id)),links)
  const status=target===null?'survey':path.length?'reachable':'blocked'
  return {name:world.name,bounds:{...world.bounds},water:world.water.map(p=>({...p})),sites,links,
    start:nodes.get(world.start),target:nodes.get(target),status,journey,selected,
    ...slices(selected,world.nodes,links,options.measured)}
}

// For separate opt-in policy entries. A floor proposal does not certify
// connectivity. A route can end outdoors. Reject raw relative projections.
export function atlasEligibility(text) {
  const input=JSON.parse(text)
  const world=input && Object.hasOwn(input,'runtime') ? checkStudy(input).world : open(text)
  const reached=new Set([world.start])
  const adjacent=new Map(world.nodes.map(n=>[n.id,[]]))
  for(const {a,b} of world.edges){
    adjacent.get(a).push(b)
    adjacent.get(b).push(a)
  }
  for(const id of reached)for(const next of adjacent.get(id)??[])reached.add(next)
  return {
    floors:world.sites.some(s=>!sliceReason(s)),
    route:world.targets.some(id=>id!==world.start && reached.has(id))
  }
}
