import {checkStudy,fitsStudy,preview} from './detail-edition.mjs'
import {open,validate} from './model.mjs'
import {channel} from './landscape-water.mjs'
import {grade} from './landscape-ground.mjs'
import {canopy,climate,planting,runoff} from './landscape-ecology.mjs'
import {waterStrips,wetRoad} from './water-strip.mjs'

const surveys=new WeakMap()
export function checkLandscape(land,world){
  if(land!=null && surveys.get(land)!==JSON.stringify(world))
    throw new TypeError('Landscape does not match the survey')
}

const defaults={enabled:false,season:'summer',melt:0,rain:false,tide:0,wind:{x:1,z:0},seed:17}
const plain=o=>o&&Object.getPrototypeOf(o)===Object.prototype
function settings(input){
  const s={...defaults,...input}
  if(!plain(input)||Object.keys(input).some(k=>!Object.hasOwn(defaults,k))||
    typeof s.enabled!=='boolean'||typeof s.rain!=='boolean'||!Number.isSafeInteger(s.seed)||
    !['spring','summer','autumn','winter'].includes(s.season)||
    !Number.isFinite(s.tide)||s.tide<0||s.tide>10||
    !Number.isFinite(s.melt)||s.melt<0||s.melt>1||
    !plain(s.wind)||Object.keys(s.wind).length!==2||
    ![s.wind.x,s.wind.z].every(v=>Number.isFinite(v)&&Math.abs(v)<=1))
    throw new TypeError('Invalid landscape settings')
  return Object.freeze({...s,wind:Object.freeze({...s.wind})})
}

function network(world){
  const nodes=new Map(world.nodes.map(n=>[n.id,n]))
  return world.edges.map(edge=>{
    const a=nodes.get(edge.a),b=nodes.get(edge.b)
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
    return {edge,a,b,length,along:p=>((p.x-a.x)*dx+(p.z-a.z)*dz)/length,
      across:p=>((p.x-a.x)*dz-(p.z-a.z)*dx)/length}
  })
}

// Optional, per-visit derivation. Never project a relative drawing implicitly.
export function createLandscape(input,options={}){
  const state=settings(options)
  if(!state.enabled)return null
  const study=structuredClone(Object.hasOwn(input,'runtime')?checkStudy(input):preview(validate(input)))
  const {world}=study
  if(!fitsStudy(world)||world.water.length>128)throw new RangeError('Outside landscape budget')
  const roads=network(world),roofs=world.sites.map(s=>canopy(s,world.nodes))
  const water=channel(world.water,state.tide,state.season==='winter'?1-state.melt:0)
  const terrain=grade(world,roads,roofs,water)
  const {field,sheltered}=climate(roofs,state)
  const hazards=water.hazards(roads)
  // Respect the released road margin as well as the actual rendered facets.
  const strips=waterStrips(world.water)
  const closed=Object.freeze(roads.filter(road=>road.edge.kind!=='room' &&
    (hazards.some(h=>h.id===road.edge.id&&h.closed)||
      strips.some(strip=>wetRoad(road,strip,state.tide,.29,road.edge.kind==='bridge'?0:.15))))
    .map(road=>road.edge.id))
  const drains=runoff(terrain,water,roofs,roads,state)
  if(drains.reduce((sum,d)=>sum+d.path.length,0)>6000)
    throw new RangeError('Runoff exceeds landscape budget')
  const plants=planting(study,state,roads,roofs,terrain,water,field)
  function at(x,z){
    if(![x,z].every(Number.isFinite))throw new TypeError('Invalid landscape location')
    const ground=terrain.locate(x,z)?.y??null
    const surface=water.surface(x,z)
    return {ground,...surface,...field(x,z,ground??surface.water??-Infinity)}
  }
  // Caller supplies the accepted outdoor road height after rail, obstacle
  // and closure tests. Ice is visual and never provides support.
  function support(x,z,roadY=-Infinity,bridge=false,radius=.29){
    if(![x,z,radius].every(Number.isFinite)||radius<0||
      !(Number.isFinite(roadY)||roadY===-Infinity))return null
    const soil=terrain.locate(x,z)?.y??-Infinity
    const y=bridge?roadY:Math.max(soil,roadY)
    if(!Number.isFinite(y)||water.unsafe(x,z,y,radius))return null
    const p={x,y,z}
    if(strips.some(strip=>wetRoad({a:p,b:p},strip,state.tide,radius,bridge?0:.15)))return null
    return y
  }
  const land=Object.freeze({state,terrain,water,hazards,closed,plants,drains,at,field,sheltered,support})
  surveys.set(land,JSON.stringify(world))
  return land
}

// A successful read permits review on a copy only. Check tide separately
// from ground and shelter so dry settlements can still preview the latter.
export function acceptsLandscape(text,feature){
  try{
    if(typeof text!=='string'||text.length>2_000_000)return false
    const data=JSON.parse(text)
    const land=createLandscape(data?.runtime?checkStudy(data):open(text),{enabled:true})
    if(feature==='terrain')return land.terrain.faces.length>0
    if(feature==='shelter')return land.drains.some(d=>d.path.length>0)
    if(feature==='ecology')return land.plants.length>0
    if(feature==='drainage')return land.drains.some(d=>d.outlet==='channel')
    if(feature==='water')return land.water.facets.length>0
    if(feature==='wet-routes')return land.hazards.some(h=>h.clearance>0&&h.clearance<=10)
    return false
  }catch{return false}
}
