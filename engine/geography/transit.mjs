import { terrain } from './terrain.mjs'
import { harbor, harborWall } from './harbor.mjs'
import { sample } from '../settlements/walk.mjs'

// Travel state is local to a visit. Saving the survey never strands a rider
// between landings. Both cages run in unison, each with its own counterweight.
const heights = new WeakMap()
const depth = 4.75
export function transit(w) {
  if (w.kind === 'port') {
    const docks=w.features.filter(f=>f.kind==='wharf').map(({at:[x,z],side})=>{
      const bank=x+side*21
      const height=terrain(w,bank,z)
      return {x,z,side,bank,height,y:Math.max(2.85,height-.45)}
    })
    const t={kind:'quay',docks}
    if(w.wave===10)t.district=harbor(w,docks)
    return t
  }
  const lifts=w.features.filter(f=>['nest','tower'].includes(f.kind)).map(({at:[x,z],side})=>{
    const start=z+19
    return {x,z:start,side,low:terrain(w,x,start+depth)+.16}
  }).sort((a,b)=>a.x-b.x)
  const top=Math.max(...lifts.map(p=>p.low))+(w.kind==='canopy'?29:42)
  return {kind:'span',lifts,top,sag:w.kind==='canopy'?5.5:.45}
}

export const heightOf = w=>heights.get(w)??0
export function keepLanding(old,next) {
  if(old.transit?.lifts&&next.transit?.lifts&&old.kind===next.kind&&old.wave===next.wave){
    heights.set(next,heightOf(old)>=.5?1:0)
  }
}
// The sampler works in local units. Both this rail and its distance are feet.
function railY({x,z,low},top,fraction){
  if (!(top>low)) throw new RangeError('Lift needs an upper landing')
  return sample([{x,y:low,z},{x,y:top,z}], (top-low)*fraction, {vertical:true}).y
}
export const liftY = (w,lift)=>railY(lift,w.transit.top,heightOf(w))
export function liftAt(w,x,z){
  return w.transit?.lifts?.find(l=>Math.abs(x-l.x)<=depth&&Math.abs(z-l.z)<=depth)
}
// Closures apply to the destination on every tick, including after a pause.
// Leave the rider on the current deck and allow reversal towards an open stop.
export function moveLift(w,p,fraction,{blocked=[]}={}){
  if(!Number.isFinite(p?.x)||!Number.isFinite(p.z)||!Number.isFinite(p.eye)||
     (p.yaw!==undefined&&!Number.isFinite(p.yaw))) return p
  const lift=liftAt(w,p.x,p.z)
  if(!lift||!Number.isFinite(fraction)||fraction<0||fraction>1||fraction===heightOf(w)||
     !Array.isArray(blocked)||blocked.some(stop=>stop!=='upper'&&stop!=='lower')||
     blocked.includes(fraction>heightOf(w)?'upper':'lower')) return p
  const floor=deck(w,p.x,p.z,p.eye)
  if(!Number.isFinite(floor)||Math.abs(p.eye-floor-5.5)>.0001) return p
  const eye=railY(lift,w.transit.top,fraction)+5.5
  heights.set(w,fraction)
  return {...p,eye}
}

export function spanY(t,x){
  const [a,b]=t.lifts
  const u=Math.max(0,Math.min(1,(x-a.x-depth)/(b.x-a.x-2*depth)))
  return t.top-4*t.sag*u*(1-u)
}

export function dockY(p,u){
  return p.y+(p.height-p.y)*Math.min(1,Math.max(0,(u-10)/11))
}

// undefined returns control to terrain. null is a physical obstruction.
export function deck(w,x,z,eye){
  const t=w.transit
  if(!t)return
  if(t.kind==='quay'){
    if(t.district&&harborWall(t.district,x,z))return null
    for(const p of t.docks){
      const u=(x-p.x)*p.side, v=z-p.z
      if(u< -2.5 || u>21 || Math.abs(v)>(u>10?3.35:12))continue
      if(w.river.water>=dockY(p,u))return null
      if(Math.hypot(u,v+6)<1.55 || (u>2.25&&u<8.3&&v< -4))return null
      return dockY(p,u)
    }
  }else {
    const l=liftAt(w,x,z)
    if(l){
      if(Math.abs(z-l.z)>4 && Math.abs(x-l.x)>3.45)return null
      return liftY(w,l)
    }
    const [a,b]=t.lifts
    if(eye>t.top-t.sag && x>a.x && x<b.x && Math.abs(z-a.z)<2.42){
      return spanY(t,x)
    }
  }
}

export function transitName(w,p){
  const t=w.transit
  if(!t||!p)return ''
  if(liftAt(w,p.x,p.z))return heightOf(w)===1?'Upper landing':heightOf(w)===0?'Lift · street level':'Lift in motion'
  if(t.kind==='span'&&p.eye>=t.top-t.sag+5.49&&Math.abs(p.z-t.lifts[0].z)<2.42&&
     Math.abs(p.x)<Math.abs(t.lifts[0].x))return 'High crossing'
  if(t.kind==='quay'&&Number.isFinite(deck(w,p.x,p.z,p.eye)))return 'Quay · low water'
  return ''
}
