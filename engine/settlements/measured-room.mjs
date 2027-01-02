import {frame} from './detail-walk-layout.mjs'

// Optional floor survey, in site-local metres. Side order is south, east,
// north, west. An opening without a node id never changes the route graph.
const tolerance=1e-6
const kinds=['partition','bed','table','hearth','seat','counter','storage','fixture']
const overlaps=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2-tolerance &&
  Math.abs(a.z-b.z)<(a.d+b.d)/2-tolerance

function check(ok,what) {
  if(!ok)throw new RangeError('Invalid measured '+what)
}

function box({x,z,w,d},site) {
  check([x,z,w,d].every(Number.isFinite) && w>=.01 && d>=.01 &&
    Math.abs(x)+w/2<=site.w/2+tolerance && Math.abs(z)+d/2<=site.d/2+tolerance,'footprint')
  return {x,z,w,d}
}

function opening({id,side,offset,width},site) {
  check([0,1,2,3].includes(side) && Number.isFinite(offset) && Number.isFinite(width) &&
    width>=.1 && Math.abs(offset)+width/2<=(side%2?site.d:site.w)/2+tolerance,'opening')
  const x=side%2?(side===1?1:-1)*site.w/2:offset
  const z=side%2?offset:(side===0?1:-1)*site.d/2
  return {id,side,x,z,width}
}

function checkFlight({x,z,w,d,h,steps,direction='north'}) {
  check(direction==='north' && [x,z,w,d,h].every(Number.isFinite) && w>=.01 && w<=1000 &&
    d<=1000 && h>=.1 && h<=100 && Number.isInteger(steps) &&
    steps>=2 && steps<=128 && d/steps>=.01,'stair')
}

// A northbound flight. Each box gives the centre in plan and the height
// of the tread surface above the ground floor.
export function measuredTreads(stair) {
  checkFlight(stair)
  const {x,z,w,d,h,steps}=stair
  const run=d/steps
  return Array.from({length:steps},(_,i)=>({
    x,z:z+d/2-(i+.5)*run,w,d:run,y:(i+1)*h/steps
  }))
}

export function measuredRoom(site,nodes,spec) {
  check(site && site.floors>=2 && spec?.site===site.id &&
    Math.abs(site.w-spec.w)<=tolerance && Math.abs(site.d-spec.d)<=tolerance &&
    Number.isFinite(spec.w) && Number.isFinite(spec.d),'site')
  checkFlight(spec.stair)
  const {steps,h}=spec.stair
  const stair={...box(spec.stair,site),steps,h}
  // Reserve the end of the flight on the floor where the walker steps off.
  const landings=[1,-1].map(sign=>box({
    x:stair.x,z:stair.z+sign*(stair.d/2+.3),w:stair.w,d:.6
  },site))

  check(Array.isArray(spec.openings) && spec.openings.length<=32,'openings')
  const missing=new Set(site.doors), local=frame(site), doors=[], entries=[], routes=[]
  for(const raw of spec.openings){
    const door=opening(raw,site)
    const {id,x,z,side,width}=door
    if(id!==undefined){
      const node=nodes.find(n=>n.id===id)
      check(missing.delete(id) && node,'door identity')
      const p=local(node.x,node.z)
      check(Math.hypot(p.x-x,p.z-z)<=tolerance,'door position')
      // Survey v1 joins a wall midpoint directly to the building centre.
      // Even inactive room links must remain clear when a closure reopens.
      const line={x:x/2,z:z/2,w:Math.abs(x),d:Math.abs(z)}
      check(!overlaps(line,stair),'room link crosses stair')
      routes.push(line)
    }
    const entry=side%2?{x:x-Math.sign(x)*.2,z,w:.4,d:width}:
      {x,z:z-Math.sign(z)*.2,w:width,d:.4}
    check(!overlaps(entry,stair) && !entries.some(other=>overlaps(other,entry)),'door clearance')
    entries.push(entry)
    doors.push(door)
  }
  check(!missing.size,'missing survey door')
  check(Array.isArray(spec.furniture) && spec.furniture.length<=256,'furniture')
  const furniture=[]
  for(const item of spec.furniture){
    const {level,kind}=item
    check([0,1].includes(level) && kinds.includes(kind),'furnishing')
    const rect=box(item,site)
    check(!overlaps(rect,stair) && !overlaps(rect,landings[level]) &&
      (level || (!entries.some(entry=>overlaps(rect,entry)) && !routes.some(line=>overlaps(rect,line)))) &&
      !furniture.some(other=>other.level===level && overlaps(rect,other)),'furniture clearance')
    furniture.push({...rect,level,kind})
  }
  return {doors,stair,furniture}
}
