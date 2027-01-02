(()=>{
// Opening-local frame. The hinge is at (-width/2, 0) and swings into negative z.
// Stateless helpers only project explicit, validated inputs. No visit data or IO.
function requireOpening(condition) {
  if (!condition) throw new TypeError('Invalid opening inputs')
}
const openingPositive = n => Number.isFinite(n) && n > 0
const openingId = id => typeof id === 'string' && id.trim().length > 0

function openingState({
  open, blocked, occupied=false, atDoor=true, fraction=open ? 1 : 0,
  width, height, radius=0, bodyHeight=0, x=0, approachWidth=width
}) {
  requireOpening([open, blocked, occupied, atDoor].every(v => typeof v === 'boolean') &&
    [width, height, approachWidth].every(openingPositive) &&
    [radius, bodyHeight, x, fraction].every(Number.isFinite) &&
    radius >= 0 && bodyHeight >= 0 && fraction >= 0 && fraction <= 1)
  const angle = fraction * Math.PI / 2
  const pivot = Object.freeze({x:-width/2, z:0})
  const tip = Object.freeze({x:fraction === 1 ? pivot.x : pivot.x + width * Math.cos(angle),
    z:fraction === 0 ? 0 : -width * Math.sin(angle)})
  const reason = !atDoor ? 'Approach the door.' :
    fraction !== (open ? 1 : 0) ? 'Wait for the door to stop.' :
    !open ? 'Open the door.' :
    blocked ? 'Clear the blocked threshold.' :
    bodyHeight > height ? 'Insufficient headroom.' :
    Math.abs(x) + radius >= width/2 ? 'Body touches a jamb.' :
    Math.abs(x) + radius > approachWidth/2 ? 'Approach too narrow.' : ''
  return Object.freeze({open, blocked, occupied, atDoor, fraction, angle, pivot, tip,
    width, height, radius, bodyHeight, x, approachWidth,
    canCross:!reason, canClose:open && !occupied, action:open ? 'Close door' : 'Open door', reason})
}

// Interrupting a movement leaves the fraction where it was. The caller owns the
// clock, and supplies fresh sweep occupancy before every step in either direction.
function advanceLeaf(door, targetOpen, step) {
  const state=openingState(door)
  requireOpening(typeof targetOpen === 'boolean' && Number.isFinite(step) && step >= 0 && step <= 1)
  if (state.occupied || !step) return state
  const fraction=targetOpen ? Math.min(1,state.fraction+step) : Math.max(0,state.fraction-step)
  return openingState({...state,open:targetOpen,fraction})
}

// Minimum distance to the complete quarter-disc swept by the leaf.
// Project onto the quadrant first, then onto its curved boundary.
function sweepOccupied({x, z, radius=0}, {width}) {
  requireOpening([x,z,radius].every(Number.isFinite) && radius >= 0 && openingPositive(width))
  const dx=x+width/2, dz=-z
  const radial=Math.max(0, Math.hypot(Math.max(0,dx), Math.max(0,dz))-width)
  return Math.hypot(Math.min(0,dx), Math.min(0,dz), radial) <= radius
}

function roofCover({x,z,y=0}, {width,depth,height}) {
  requireOpening([x,z,y].every(Number.isFinite) && [width,depth,height].every(openingPositive))
  return Math.abs(x) <= width/2 && z >= 0 && z <= depth && y < height
}

function continuity({hour, weather, phase=0, reducedMotion=false}) {
  requireOpening(Number.isFinite(hour) && hour >= 0 && hour < 24 &&
    ['clear','rain','snow','fog'].includes(weather) && Number.isFinite(phase) &&
    typeof reducedMotion === 'boolean')
  return Object.freeze({hour, weather, phase, reducedMotion})
}

// All approaches share the sill centre. A closed approach holds only itself.
// The caller supplies candidates already cleared along their entire route.
function chooseApproach(door, approaches, canTravel) {
  const state=openingState(door)
  requireOpening(Array.isArray(approaches) && (canTravel === undefined || typeof canTravel === 'function'))
  const ids=new Set()
  for (const a of approaches) {
    requireOpening(openingId(a.id) && !ids.has(a.id) && openingPositive(a.width) && typeof a.blocked === 'boolean')
    ids.add(a.id)
  }
  if (!state.canCross) return {id:null,reason:state.reason}
  let reason='No open approach.'
  for (const a of approaches) {
    if (a.blocked) continue
    const check=openingState({...state, approachWidth:Math.min(a.width,state.approachWidth)})
    if (!check.canCross) { reason=check.reason; continue }
    if (canTravel && canTravel(a.id) !== true) { reason='Route failed the walk check.'; continue }
    return {id:a.id,reason:''}
  }
  return {id:null,reason}
}

// Both snapshots are read at their own anchors. Never transfer a pose to a
// destination or serialize a pending ticket. One controller per moving party.
function crossingSnapshot(input) {
  const {from,to,party,sourceRevision,targetRevision,source,target,pose}=input
  requireOpening([from,to,party,sourceRevision,targetRevision].every(openingId) && from !== to)
  const {x,y,z,yaw}=pose
  requireOpening([x,y,z,yaw].every(Number.isFinite))
  const start=openingState(source), end=openingState(target)
  const restore=Object.freeze({x,y,z,yaw})
  const key=JSON.stringify([from,to,party,sourceRevision,targetRevision,start,end,restore])
  return {key,restore,reason:start.reason || end.reason}
}

function createCrossing() {
  let pending=null
  function begin(input) {
    if (pending) return {ok:false,ticket:null,reason:'Crossing already pending.'}
    let snapshot
    try { snapshot=crossingSnapshot(input) } catch {
      return {ok:false,ticket:null,reason:'Invalid crossing.'}
    }
    if (snapshot.reason) return {ok:false,ticket:null,reason:snapshot.reason}
    const ticket=Object.freeze({})
    pending={ticket,snapshot}
    return {ok:true,ticket,reason:''}
  }
  function settle(ticket, input, cancelled) {
    if (!pending || pending.ticket !== ticket)
      return {ok:false,reason:'No matching pending crossing.',restore:null}
    const {key,restore}=pending.snapshot
    pending=null
    if (cancelled) return {ok:false,reason:'Crossing cancelled.',restore}
    let now
    try { now=crossingSnapshot(input) } catch {
      return {ok:false,reason:'Invalid crossing.',restore}
    }
    if (now.reason || now.key !== key)
      return {ok:false,reason:now.reason || 'Crossing changed.',restore}
    return {ok:true,reason:'',restore:null}
  }
  return Object.freeze({begin,finish:(ticket,input)=>settle(ticket,input,false),
    cancel:ticket=>settle(ticket,null,true)})
}

window.openingKit=Object.freeze({openingState,continuity,roofCover,sweepOccupied})
})();