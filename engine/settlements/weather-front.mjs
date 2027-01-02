import {clamp,rng,smooth} from '../generation/random.mjs'
import {checkLandscape} from './landscape-model.mjs'
import {canopy} from './landscape-ecology.mjs'

// A thirty-second illustration. A seek is a pure function of the current
// survey and progress. Never accumulate frames, route rights or game time.
export function weatherFront(world,land,progress){
  if(progress===undefined)return null
  if(!Number.isFinite(progress)||progress<0||progress>1)throw new RangeError('Expected front progress from 0 to 1')
  if(!land)throw new TypeError('Missing landscape')
  checkLandscape(land,world)
  if(!world.water.length)return null
  const {west,east,north,south}=world.bounds
  const {wind,season,melt,seed}=land.state
  const speed=Math.hypot(wind.x,wind.z)
  const dx=speed?wind.x/speed:1,dz=speed?wind.z/speed:0
  const span=Math.abs(dx)*(east-west)+Math.abs(dz)*(south-north)
  const cx=(west+east)/2,cz=(north+south)/2
  function strength(x,z){
    const distance=((x-cx)*dx+(z-cz)*dz)/span
    return smooth(.29,.03,Math.abs(distance-(progress-.5)*1.6))
  }
  function sample(x,z,y){
    if(![x,z,y].every(Number.isFinite))throw new TypeError('Expected a finite weather position')
    const {sheltered,exposure,snow}=land.field(x,z,y)
    const cloud=strength(x,z),rain=sheltered?0:cloud
    const gust=exposure*(.2+.8*cloud)
    const wetness=sheltered?0:clamp(.8*rain+(season==='winter'?melt:0))*(1-.22*exposure)
    return {rain,brightness:1-.45*cloud,sheltered,wind:{x:dx*gust,z:dz*gust},wetness,snow}
  }
  // Roof-centre catchment for one illustrative event at this intensity.
  // Retain the surveyed paths, including basins and unconnected roofs.
  const sites=new Map(world.sites.map(s=>[s.id,s]))
  const drains=land.drains.map(d=>{
    const {x,z,w,d:depth}=sites.get(d.site)
    const input=w*depth*(strength(x,z)*.01+(season==='winter'?melt*.02:0))
    const delivered=d.outlet==='channel'?input:0
    return {...d,input,delivered,retained:input-delivered}
  })
  const plants=land.plants.map(p=>({...p,exposure:p.exposure*(.2+.8*strength(p.x,p.z))}))
  // Only the paint readers receive this projection. It has no walking API.
  const display={state:land.state,terrain:land.terrain,water:land.water,field:sample,drains,plants}
  return {progress,seconds:30*progress,sample,display,
    marks:rainMarks(world,land,sample,seed)}
}

// Shared rain symbols, not collision particles. Bound the whole stroke
// outside every rotated footprint plus the wider of porch and eave.
function rainMarks(world,land,sample,seed){
  const {west,east,north,south}=world.bounds
  const step=Math.max(east-west,south-north)/48
  const roofs=world.sites.map(s=>canopy(s,world.nodes))
  const random=rng('showers/'+seed),marks=[]
  for(let i=0;i<48;i++)for(let j=0;j<48;j++){
    const x=west+step*(i+random.range(.2,.8)),z=north+step*(j+random.range(.2,.8))
    if(x>=east||z>=south)continue
    const {ground,water}=land.at(x,z)
    if(ground===null&&water===null)continue
    const y=Math.max(ground??-Infinity,water??-Infinity)
    const {wind,rain}=sample(x,z,y)
    if(!rain)continue
    const length=step*.55*rain
    const u=wind.x*length,v=wind.z*length
    if(roofs.some(r=>r.distance(x,z)<=1+Math.hypot(u,v)))continue
    marks.push({x,z,y:y+.3,u,v,drop:length*1.25,rain})
  }
  return marks
}
