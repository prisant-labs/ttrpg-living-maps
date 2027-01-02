import {frame} from './detail-walk-layout.mjs'
import {channel} from './landscape-water.mjs'

// A read-only query on explicit metre-scale slices. Floor elevations are
// tops and solid elevations are bases. A geometric line is never a reveal.
const eps=1e-8
// Upper bound of the two supported standing walkers, in metres.
const standingHeight=2.1
const finite=x=>Number.isFinite(x)&&Math.abs(x)<=5000
const span=x=>finite(x)&&x>=.01
const id=x=>typeof x==='string'&&/^[a-zA-Z][\w-]{0,63}$/.test(x)
const point=p=>p&&finite(p.x)&&finite(p.z)
const list=(a,n)=>Array.isArray(a)&&a.length<=n&&Object.keys(a).length===a.length
const record=o=>o&&Object.getPrototypeOf(o)===Object.prototype
const exact=(o,keys)=>record(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))
function need(ok,reason='Invalid cavern layout'){
  if(!ok)throw new TypeError(reason)
}
const optional=(obj,required,allowed)=>record(obj)&&required.every(k=>Object.hasOwn(obj,k))&&
  Object.keys(obj).every(k=>required.includes(k)||allowed.includes(k))
// Metres of vertical rise per world metre east and south. Keep a snapshot
// of the two measured gradients and limit these planes to 45 degrees.
function grade(source){
  if(!Object.hasOwn(source,'grade'))return {x:0,z:0}
  const g=source.grade
  need(exact(g,['x','z'])&&point(g)&&Math.hypot(g.x,g.z)<=1,'Invalid survey grade')
  return {x:g.x,z:g.z}
}
function box(source,floor){
  const {x,z,y,w,d,angle=0}=source
  need(point(source)&&finite(y)&&span(w)&&span(d)&&finite(angle))
  const height=floor?source.thickness:source.h
  need(span(height))
  need(floor||!Object.hasOwn(source,'grade'),'Only floor slabs support grades')
  const g=grade(source)
  const lift=p=>g.x*(p.x-x)+g.z*(p.z-z)
  return {local:frame({x,z,angle}),w,d,low:floor?y-height:y,high:floor?y:y+height,lift,grade:g}
}
function contains(rect,p,r=0){
  const a=rect.local(p.x,p.z)
  return Math.abs(a.x)+r<=rect.w/2+eps&&Math.abs(a.z)+r<=rect.d/2+eps
}

// Clip a continuous segment in each box's own axes. Expanding these
// half-widths by the body radius protects even a thin, oblique obstruction.
function interval(rect,from,to,r=0,vertical=false){
  const a=rect.local(from.x,from.z),b=rect.local(to.x,to.z)
  const planes=[[a.x,b.x,-rect.w/2-r,rect.w/2+r],[a.z,b.z,-rect.d/2-r,rect.d/2+r]]
  if(vertical)planes.push([from.y-rect.lift(from),to.y-rect.lift(to),rect.low,rect.high])
  let enter=0,leave=1
  for(const [u,v,lo,hi] of planes){
    if(Math.abs(v-u)<eps){
      if(u<lo-eps||u>hi+eps)return null
    }else{
      const l=(lo-u)/(v-u),h=(hi-u)/(v-u)
      enter=Math.max(enter,Math.min(l,h))
      leave=Math.min(leave,Math.max(l,h))
      if(enter>leave+eps)return null
    }
  }
  return [enter,leave]
}

function obstructs(o,floor,a,b,radius,height){
  if(o===floor)return false
  const hit=interval(o,a,b,radius)
  if(!hit)return false
  // Compare the two planes along exactly the overlap interval. The
  // gradient difference bounds vertical variation across a circular body.
  const start=a.y-o.lift(a),end=b.y-o.lift(b)
  const [u,v]=hit.map(t=>start+t*(end-start))
  const margin=radius*Math.hypot(floor.grade.x-o.grade.x,floor.grade.z-o.grade.z)
  return Math.min(u,v)-margin<o.high-eps&&Math.max(u,v)+margin+height>o.low+eps
}

export function createCavern(layout,{sluices}={}){
  const {floors,solids=[],channels,sluices:keys}=layout
  need(list(floors,16)&&floors.length&&list(solids,128)&&list(channels,8)&&channels.length)
  need(list(keys,2)&&keys.length===2&&keys.every(id)&&new Set(keys).size===2)
  const pair=o=>exact(o,keys)
  need(pair(sluices)&&keys.every(k=>sluices[k]===0||sluices[k]===1),'Specify both sluice states')
  const levels=new Map()
  for(const f of floors){
    need(id(f.id)&&!levels.has(f.id))
    levels.set(f.id,box(f,true))
  }
  const slabs=[...levels.values()],walls=solids.map(s=>box(s,false))
  const obstructions=[...slabs,...walls]
  // A single projected column uses the highest water surface at each X/Z
  // across all elevations. Reject scoped feeds, including a scoped sample,
  // rather than accidentally flooding unrelated floors below a raised feed.
  const flows=channels.map(feed=>{
    need(optional(feed,['samples','rise'],['combine','cap','grade']),'Only projected channels are supported')
    const {samples,rise,combine='sum',cap=20}=feed
    need(['sum','max'].includes(combine)&&finite(cap)&&cap>=0&&cap<=20,'Invalid stage settings')
    need(pair(rise)&&keys.every(k=>Number.isFinite(rise[k])&&rise[k]>=0&&rise[k]<=10))
    need(list(samples,64)&&samples.length>=2&&samples.every(p=>optional(p,['x','z','y','width'],['activeWidth'])),
      'Expected projected channel samples')
    need(samples.every((p,i)=>
      point(p)&&finite(p.y)&&span(p.width)&&
      (!Object.hasOwn(p,'activeWidth')||span(p.activeWidth)&&p.activeWidth>=p.width)&&
      (!i||Math.hypot(p.x-samples[i-1].x,p.z-samples[i-1].z)>=.01)))
    const [a,b]=keys.map(k=>sluices[k]*rise[k])
    const stage=Math.min(cap,combine==='sum'?a+b:Math.max(a,b))
    const rows=samples.map(({x,y,z,width,activeWidth=width})=>({x,y,z,width:stage>0?activeWidth:width}))
    return channel(rows,stage,0,grade(feed))
  })
  function anchor(p){
    const floor=levels.get(p?.level)
    need(floor&&point(p)&&contains(floor,p),'Position requires a supported level')
    return {x:p.x,z:p.z,y:floor.high+floor.lift(p),level:p.level}
  }
  function at(p){
    const loc=anchor(p)
    let water=null,headroom=Infinity
    for(const flow of flows){
      const h=flow.surface(loc.x,loc.z).water
      if(h!==null&&(water===null||h>water))water=h
    }
    for(const obstacle of obstructions)if(contains(obstacle,loc)){
      const offset=obstacle.lift(loc)
      if(obstacle.high+offset>loc.y)headroom=Math.min(headroom,Math.max(0,obstacle.low+offset-loc.y))
    }
    return {...loc,water,depth:water===null?0:Math.max(0,water-loc.y),headroom,disclose:false}
  }
  function crossing(from,to,{radius=.29,height=1.8,maxDepth=.3}={}){
    const a=anchor(from),b=anchor(to)
    need(span(radius)&&span(height)&&finite(maxDepth)&&maxDepth>=0&&maxDepth<height,'Invalid standing clearance')
    const floor=levels.get(a.level)
    const hold=reason=>({ok:false,reason,depth:null,disclose:false})
    if(a.level!==b.level)return hold('A change of level needs a separate traversal')
    if(!contains(floor,a,radius)||!contains(floor,b,radius))return hold('Unsupported edge')
    for(const o of obstructions)if(obstructs(o,floor,a,b,radius,height))
      return hold('Clearance obstructed')
    let depth=0
    for(const flow of flows){
      const [hit]=flow.hazards([{a,b,edge:{kind:'street'}}],radius,floor.grade)
      if(hit)depth=Math.max(depth,-hit.clearance)
    }
    const ok=depth<=maxDepth+eps
    return {ok,reason:ok?'':'Water exceeds the supplied limit',depth,disclose:false}
  }
  function eye(p){
    const loc=anchor(p),height=Object.hasOwn(p,'eye')?p.eye:1.55
    need(span(height),'Invalid eye offset')
    return {...loc,height,y:loc.y+height}
  }
  function sight(from,to){
    const a=eye(from),b=eye(to)
    const hold=reason=>({visible:false,reason,disclose:false})
    if(a.height>standingHeight||b.height>standingHeight)return hold('Unsupported standing eye offset')
    // Disallow an eye raised through a solid even if the final ray is clear.
    if(a.y>=anchor(from).y+at(from).headroom||b.y>=anchor(to).y+at(to).headroom)
      return hold('Eye above available clearance')
    if(obstructions.some(o=>interval(o,a,b,0,true)))return hold('Solid in line of sight')
    // Only the surveyed air column above each floor can cover the ray.
    // An unrelated deck overhead cannot fill a gap in a lower survey.
    let end=0
    const spans=slabs.map(o=>interval({...o,low:o.high,high:Infinity},a,b,0,true))
      .filter(Boolean).sort((p,q)=>p[0]-q[0])
    for(const [lo,hi] of spans){
      if(lo>end+eps)return hold('Unsurveyed gap')
      end=Math.max(end,hi)
    }
    if(end<1-eps)return hold('Unsurveyed gap')
    return {visible:true,reason:'',disclose:false}
  }
  return Object.freeze({at,crossing,sight})
}
