import {waterStrips,wetRoad} from './water-strip.mjs'
import {geometry} from './clearance-geometry.mjs'

const eps=1e-9,step=.26
const mix=(a,b,t)=>a+(b-a)*t
const clamp=(v,max=1)=>Math.max(0,Math.min(max,v))

// Clip one whole displacement, parameterized by t in [0,1], to a rectangle.
// A point query (including spawn and re-closing a door) uses the same path.
function clip(shape,a,b){
  let lo=0,hi=1
  for(const [v,d,r] of [[a.x-shape.x,b.x-a.x,shape.rx],[a.z-shape.z,b.z-a.z,shape.rz]]){
    // Use the same tolerance when moving and when reopening the returned
    // pose. A shallow graze can leave less than one nanometre along an axis.
    const extent=shape.floor?r:r+eps
    if(Math.abs(d)<eps){
      if(Math.abs(v)>r+eps)return null
    }else{
      const p=(-extent-v)/d,q=(extent-v)/d
      lo=Math.max(lo,Math.min(p,q))
      hi=Math.min(hi,Math.max(p,q))
      if(lo>hi)return null
    }
  }
  if(shape.stairs&&Math.abs(a.z-b.z)<eps){
    const {len,y,rise}=shape.stairs
    if(Math.abs(a.z)<eps||Math.abs(a.z-len)<eps)
      return {shape,lo,hi,at:()=>a.z<len/2?y:y+rise}
  }
  const offset=shape.grade?t=>shape.grade*clamp(mix(a.z,b.z,t),shape.run??Infinity):()=>0
  return {shape,lo,hi,offset,at:t=>shape.y+offset(t)}
}

function intervals(shapes,land,opened,from,to){
  const parts=land?land.terrain.trace(from,to):[],cuts=new Set([0,1])
  for(const shape of shapes){
    if(shape.door&&opened.has(shape.door))continue
    const a=shape.local(from.x,from.z),b=shape.local(to.x,to.z)
    const part=clip(shape,a,b)
    if(!part)continue
    parts.push(part)
    if(shape.grade&&shape.run&&a.z!==b.z){
      cuts.add(clamp(-a.z/(b.z-a.z)))
      cuts.add(clamp((shape.run-a.z)/(b.z-a.z)))
    }
  }
  for(const part of parts){
    cuts.add(part.lo)
    cuts.add(part.hi)
  }
  // A pair of overlapping grades can exchange which is uppermost between
  // feature boundaries. Heights are affine inside each resulting interval.
  const floors=parts.filter(p=>p.shape.floor)
  for(const p of floors)if(p.shape.grade)for(const q of floors){
    const l=Math.max(p.lo,q.lo),r=Math.min(p.hi,q.hi)
    if(l>=r)continue
    const a=p.at(l)-q.at(l),b=p.at(r)-q.at(r)
    if(a*b<0)cuts.add(mix(l,r,a/(a-b)))
  }
  return {parts,cuts:[...cuts].sort((x,y)=>x-y)}
}

function support(active,prior,l,t){
  let ground,deck,room
  for(const p of active){
    const s=p.shape
    if(!s.floor)continue
    if(s.site){
      if(room&&room.shape.site!==s.site)return null
      if(s.level&&Math.abs(p.at(l)-prior.y)>step+eps)continue
      if(!room||p.at(t)>room.at(t))room=p
    }else if(s.bridge){
      if(Math.abs(p.at(l)-prior.y)<=step+eps&&(!deck||p.at(t)>deck.at(t)))deck=p
    }else if(!ground||p.at(t)>ground.at(t))ground=p
  }
  const floor=room??(deck&&(!ground||deck.at(t)>=ground.at(t))?deck:ground)
  if(!floor||Math.abs(floor.at(l)-prior.y)>step+eps)return null
  // Retain the original .26 m rise per .08 m of continuous grade, even
  // when an entire near-vertical link fits inside one displacement.
  if(Math.abs(floor.shape.grade??0)>.26/.08)return null
  return floor
}

// Find the first overlap of the standing interval and each active solid.
// Relative vertical motion is linear here, so testing the starting side and
// solving its entry time also catches a thin slab crossed entirely in one go.
function firstHit(active,floor,l,r,height){
  let hit=Infinity
  for(const p of active){
    const s=p.shape
    const {bridge,site,tread}=floor.shape
    if(s.floor || (bridge&&(s.slab===bridge||s.pier===bridge)))continue
    if(tread&&site===s.landing)continue
    // An adjoining approach can meet the slab within one step of its top
    // before the centre reaches the abutment. Its underside remains solid.
    const low=s.low-height
    const high=s.high-(s.slab||s.ledge?step:0)
    const a=floor.at(l)-p.offset(l),b=floor.at(r)-p.offset(r)
    if(a<=low+eps){
      if(b>low+eps)hit=Math.min(hit,mix(l,r,clamp((low-a)/(b-a))))
    }else if(a>=high-eps){
      if(b<high-eps)hit=Math.min(hit,mix(l,r,clamp((high-a)/(b-a))))
    }else return l
  }
  return hit
}

export function clearance(world,nodes,obstacles,closed,opened,body={radius:.29,height:1.8},land,apertures){
  const {radius,height}=body??{}
  if(![radius,height].every(n=>Number.isFinite(n)&&n>0))throw new RangeError('Invalid standing body')
  const {shapes,doors}=geometry(world,nodes,obstacles,closed,radius,land,apertures)
  const strips=waterStrips(world.water)
  const {west,east,north,south}=world.bounds
  const inside=p=>p.x>=west+radius&&p.x<=east-radius&&p.z>=north+radius&&p.z<=south-radius
  function sweep(from,dx,dz){
    const to={x:from.x+dx,z:from.z+dz}
    const {parts,cuts}=intervals(shapes,land,opened,from,to)
    let pose=null
    const point=(floor,t)=>({x:from.x+dx*t,z:from.z+dz*t,y:floor.at(t),
      site:floor.shape.site??null,level:floor.shape.level??0})
    const back=1e-8/Math.max(1,Math.hypot(dx,dz))
    let safe=null
    for(let i=1;i<cuts.length;i++){
      const l=cuts[i-1],r=cuts[i],mid=(l+r)/2
      if(r-l<1e-13)continue
      const active=parts.filter(p=>p.lo<=mid&&mid<=p.hi)
      const floor=support(active,pose??from,l,mid)
      if(!floor)return {pose:safe,blocked:true}
      let hit=firstHit(active,floor,l,r,height)
      if(strips.length){
        // Use the actual ends and flare of each reach, never rounded caps.
        // A prefix intersects as soon as any point along it becomes unsafe.
        const a=point(floor,l),margin=floor.shape.bridge?0:.15
        function wet(t){
          const b=point(floor,t)
          if(strips.some(strip=>wetRoad({a,b},strip,land?.state.tide??0,radius,margin)))return true
          return land?.water.hazards([{edge:{},a,b}],radius).some(h=>h.closed)
        }
        if(wet(r)){
          let dry=l,high=r
          for(let j=0;j<38;j++){
            const t=(dry+high)/2
            if(wet(t))high=t
            else dry=t
          }
          hit=Math.min(hit,high)
        }
      }
      if(!inside(point(floor,r))){
        if(!inside(point(floor,l)))return {pose:safe,blocked:true}
        if(dx)hit=Math.min(hit,((dx>0?east-radius:west+radius)-from.x)/dx)
        if(dz)hit=Math.min(hit,((dz>0?south-radius:north+radius)-from.z)/dz)
      }
      if(hit<=r)return {pose:hit-l>back?point(floor,hit-back):safe,blocked:true}
      pose=point(floor,r)
      if(r-l>back)safe=point(floor,r-back)
    }
    // Reconcile exact boundaries such as a door centre or a stair endpoint.
    // A blocked endpoint must also be safe to reopen as a fresh start.
    if(dx||dz){
      const end=sweep({...to,y:pose.y},0,0)
      if(end.blocked)return {pose:safe,blocked:true}
      return end
    }
    return {pose,blocked:false}
  }
  function advance(from,dx,dz){
    const result=sweep(from,dx,dz)
    // At nearly tangent contact, rounding in a rotated frame can put the
    // candidate back on a blocker. Only expose a pose we can re-enter.
    if(result.blocked&&result.pose)result.pose=sweep(result.pose,0,0).pose
    return result
  }
  return {doors,sweep:advance}
}
