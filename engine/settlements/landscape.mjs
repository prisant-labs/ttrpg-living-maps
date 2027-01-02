import {waterStrips,wetRoad} from './water-strip.mjs'
import {route, validate} from './model.mjs'
import {frame} from './detail-walk-layout.mjs'
import {rng} from '../generation/random.mjs'
export {createLandscape,acceptsLandscape} from './landscape-model.mjs'

const clamp=n=>Math.max(0,Math.min(1,n))
const lerp=(a,b,t)=>a+(b-a)*t
const finite=(...xs)=>xs.every(Number.isFinite)
const policies={
  dry:   {rain:0, snow:0,melt:0},
  flood: {rain:32,snow:0,melt:0},
  frost: {rain:0, snow:12,melt:0},
  thaw:  {rain:4, snow:12,melt:9}
}

// Each budget is in litres per square metre for one illustrative event.
// Slopes change runoff, never the amount of water that went into the event.
export function surfaceBudget(season,sheltered=false,slope=0) {
  if(!Object.hasOwn(policies,season)||typeof sheltered!=='boolean'||!finite(slope)||slope<0)
    throw new RangeError('Invalid surface or season')
  const {rain,snow,melt}=policies[season]
  const cover=sheltered?rain+snow:0, liquid=sheltered?0:rain+melt
  const runoff=liquid*clamp(.34+2*slope)
  return {input:rain+snow,cover,stored:sheltered?0:snow-melt,runoff,absorbed:liquid-runoff}
}

function line(a,b){
  const x=b.x-a.x,z=b.z-a.z,length=Math.hypot(x,z)
  const u=x/length,v=z/length
  return {a,b,u,v,length,project(X,Z){
    const t=clamp(((X-a.x)*u+(Z-a.z)*v)/length)
    const x=lerp(a.x,b.x,t),z=lerp(a.z,b.z,t)
    return {x,z,y:lerp(a.y,b.y,t),distance:Math.hypot(X-x,Z-z),t}
  }}
}

function waterAt(segments,x,z){
  let nearest=null
  for(const e of segments){
    const p=e.project(x,z)
    if(!nearest||p.bank<nearest.bank)nearest=p
  }
  return nearest
}

export function seasonalVisit(input,{season='dry'}={}) {
  validate(input)
  if(typeof season!=='string'||!Object.hasOwn(policies,season))throw new TypeError('Unknown season')
  const world=structuredClone(input)
  const nodes=new Map(world.nodes.map(n=>[n.id,n]))
  const roads=world.edges.filter(e=>e.kind!=='room').map(e=>({
    ...line(nodes.get(e.a),nodes.get(e.b)),edge:e
  }))
  const river=waterStrips(world.water)
  // Find the first stage that covers a deck. Keep the previous 5 m cap.
  let lowest=Infinity
  if(season==='flood')for(const road of roads)if(road.edge.kind==='bridge'){
    for(const strip of river){
      if(!wetRoad(road,strip,Infinity,.29,0))continue
      let low=0,high=5
      for(let i=0;i<32;i++){
        const mid=(low+high)/2
        if(wetRoad(road,strip,mid,.29,0))high=mid
        else low=mid
      }
      lowest=Math.min(lowest,Math.round(high*1e6)/1e6)
    }
  }
  // Illustrative high-water drill. It cannot authorize a campaign tide or
  // create a watercourse on a dry survey. Ice is never a walking surface.
  const rise=!river.length?0:season==='flood'?
    Math.min(5,Number.isFinite(lowest)?Math.max(.25,lowest+.10):.60):season==='thaw'?.12:0
  for(const p of world.water)p.y+=rise
  validate(world)
  const closed=Object.freeze(roads.filter(r=>river.some(strip=>
    wetRoad(r,strip,0,.29,r.edge.kind==='bridge'?0:.15))).map(r=>r.edge.id))
  const roofs=world.sites.map(site=>({site,local:frame(site)}))
  const banks=[],patches=new Map(),tufts=[]
  // Small, single-plane bank patches leave all approach strips and
  // foundations alone. The ramp is lower at the channel edge.
  if(season!=='dry'&&river.length)for(const tile of world.land){
    if(banks.length>=96||tile.w<2||tile.d<2||tile.w>32||tile.d>32)continue
    const {x,z,w,d}=tile,r=Math.hypot(w,d)/2
    const wet=waterAt(river,x,z)
    if(wet.bank<0||wet.bank>r+4||tile.y<=wet.y)continue
    if(roads.some(e=>e.project(x,z).distance<=r+e.edge.width/2+.6))continue
    if(world.sites.some(s=>Math.hypot(x-s.x,z-s.z)<=r+Math.hypot(s.w,s.d)/2+.5))continue
    const dx=(wet.x-x)/wet.distance,dz=(wet.z-z)/wet.distance
    const slope=.18/(Math.abs(dx)*w+Math.abs(dz)*d)
    const patch={x,z,w,d,y:tile.y,dx,dz,slope}
    banks.push(patch)
    patches.set(tile,patch)
    const random=rng(world.id+'/'+x+'/'+z)
    for(let i=0;i<5;i++){
      const X=x+(random()-.5)*w*.86,Z=z+(random()-.5)*d*.86
      const y=grade(tile,X,Z)
      const water=waterAt(river,X,Z)
      if(water.bank>.3||water.y<y-.1)tufts.push({x:X,y,z:Z,size:.18+.23*random()})
    }
  }
  function grade(tile,x,z) {
    const patch=patches.get(tile)
    return patch?bankHeight(patch,x,z):tile.y
  }
  function at(x,z){
    if(!finite(x,z))throw new TypeError('Choose a finite position')
    const sheltered=roofs.some(({site,local})=>{
      const p=local(x,z)
      return Math.abs(p.x)<site.w/2&&Math.abs(p.z)<site.d/2
    })
    let soil=-Infinity,slope=0
    for(const tile of world.land){
      if(Math.abs(tile.x-x)>=tile.w/2||Math.abs(tile.z-z)>=tile.d/2)continue
      const y=grade(tile,x,z)
      if(y>soil){soil=y;slope=patches.get(tile)?.slope??0}
    }
    const water=waterAt(river,x,z)
    return {sheltered,water,soil:Number.isFinite(soil)?soil:null,ice:!!water&&water.bank<=0&&season==='frost',
      budget:surfaceBudget(season,sheltered,slope)}
  }
  const stage=river.length?'Water +'+rise.toFixed(2)+' m':'Dry survey'
  const summary=stage+' · '+(closed.length?closed.length+' closed links':'No seasonal closures')+
    (season==='frost'&&river.length?' · Ice cannot be crossed':'')
  function path(target=world.targets[0]){
    return target?route(world,target,closed).map(p=>({...p})):[]
  }
  return {world,season,closed,rise,banks,tufts,grade,at,path,summary}
}

export function bankHeight(patch,x,z) {
  return patch.y+.09-patch.slope*((x-patch.x)*patch.dx+(z-patch.z)*patch.dz)
}
