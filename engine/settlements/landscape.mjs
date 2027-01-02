import {route, validate} from './model.mjs'
import {frame} from './detail-walk-layout.mjs'
import {rng} from '../generation/random.mjs'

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

// Clip the entire walk segment to the sloped water strip expanded by the
// standing radius. Use both end discs as well, including on short bends.
function clearance(road,river,deck) {
  const {a,b,u,v,length}=river
  const along=p=>(p.x-a.x)*u+(p.z-a.z)*v
  const across=p=>(p.z-a.z)*u-(p.x-a.x)*v
  const margin=deck?0:.15
  const half=p=>lerp(a.width,b.width,along(p)/length)/2+.29
  let lo=0,hi=1
  for(const fn of [along,p=>length-along(p),p=>half(p)-across(p),p=>half(p)+across(p)]){
    const x=fn(road.a),y=fn(road.b)
    if(x<0&&y<0){lo=1;hi=0;break}
    if(x<0)lo=Math.max(lo,x/(x-y))
    if(y<0)hi=Math.min(hi,x/(x-y))
  }
  let gap=Infinity
  if(lo<=hi)for(const t of [lo,hi]){
    const d=lerp(along(road.a),along(road.b),t)
    gap=Math.min(gap,lerp(road.a.y,road.b.y,t)-lerp(a.y,b.y,d/length)-margin)
  }
  for(const [p,sign] of [[a,1],[b,-1]]){
    const x=p.x-road.a.x,z=p.z-road.a.z
    const centre=x*road.u+z*road.v
    const span2=(p.width/2+.29)**2-(x*road.v-z*road.u)**2
    if(span2<0)continue
    let low=Math.max(0,centre-Math.sqrt(span2)),high=Math.min(road.length,centre+Math.sqrt(span2))
    // A disc covers only the portion beyond this end, never a rising bank.
    const outward=q=>(sign===1?-along(q):along(q)-length)
    const start=outward(road.a),end=outward(road.b)
    if(start<0&&end<0)continue
    if(start<0)low=Math.max(low,road.length*start/(start-end))
    if(end<0)high=Math.min(high,road.length*start/(start-end))
    if(low<=high)gap=Math.min(gap,lerp(road.a.y,road.b.y,(road.b.y>road.a.y?low:high)/road.length)-p.y-margin)
  }
  return gap
}

function waterAt(segments,x,z){
  let nearest=null
  for(const e of segments){
    const p=e.project(x,z)
    const bank=p.distance-lerp(e.a.width,e.b.width,p.t)/2
    if(!nearest||bank<nearest.bank)nearest={...p,bank}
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
  const river=world.water.slice(1).map((p,i)=>line(world.water[i],p))
  let lowest=Infinity
  const gaps=roads.map(road=>{
    const deck=road.edge.kind==='bridge'
    let gap=Infinity
    for(const r of river)gap=Math.min(gap,clearance(road,r,deck))
    if(deck)lowest=Math.min(lowest,gap)
    return gap
  })
  // Illustrative high-water drill. It cannot authorize a campaign tide or
  // create a watercourse on a dry survey. Ice is never a walking surface.
  const rise=!river.length?0:season==='flood'?
    Math.min(5,Number.isFinite(lowest)?Math.max(.25,lowest+.10):.60):season==='thaw'?.12:0
  for(const p of world.water)p.y+=rise
  validate(world)
  const closed=Object.freeze(roads.filter((r,i)=>gaps[i]<=rise+1e-8).map(r=>r.edge.id))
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
