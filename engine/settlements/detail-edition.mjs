import {validate, route} from './model.mjs'
import {fromDistrict} from './district.mjs'

// The saved survey remains version 1. A study holds additional, optional display
// data and a runtime requirement. It never owns a party, a visit or a player copy.
export const runtime='settlement-study/1.0.0'
export const profiles=Object.freeze({
  illustrated:{architecture:true,finish:'illustrated'},
  painted:{architecture:true,finish:'miniature'},
  miniature:{}, surfaces:{materials:true}, buildings:{architecture:true},
  light:{environment:true}, full:{materials:true,architecture:true,environment:true},
  lite:{materials:true,architecture:true,environment:true,lite:true}
})
export const dimensions=Object.freeze({well:[2,2],stall:[3,2.1],tree:[.55,.55],cart:[2.2,1.4],hay:[1.6,1.4],board:[2,.5]})
const requireThat=(b,msg)=>{if(!b)throw new TypeError(msg)}
const exact=(o,keys)=>o && Object.getPrototypeOf(o)===Object.prototype &&
  keys.length===Object.keys(o).length && keys.every(k=>Object.hasOwn(o,k))
const bounded=(x,limit)=>Number.isFinite(x)&&Math.abs(x)<=limit

export function checkStudy(study) {
  const keys=['runtime','world','props','roads','notes']
  requireThat((exact(study,keys)||exact(study,[...keys,'plots']))&&study.runtime===runtime,'Unsupported study edition')
  if(Object.hasOwn(study,'plots'))requireThat(Array.isArray(study.plots)&&study.plots.length<=64&&study.plots.every(p=>
    exact(p,['grain','area'])&&typeof p.grain==='boolean'&&Array.isArray(p.area)&&p.area.length===4&&
    p.area.every(v=>Array.isArray(v)&&v.length===2&&v.every(n=>bounded(n,5000)))),'Invalid cultivated area')
  const {world,props,roads,notes}=study
  validate(world)
  requireThat(Array.isArray(notes)&&notes.length<=32&&notes.every(s=>typeof s==='string'&&s.length<=500),'Invalid study notes')
  requireThat(Array.isArray(props)&&props.length<=350&&props.every(p=>
    exact(p,['kind','x','y','z','angle'])&&typeof p.kind==='string'&&Object.hasOwn(dimensions,p.kind)&&
    [p.x,p.y,p.z].every(v=>bounded(v,5000))&&bounded(p.angle,360)),'Invalid study props')
  requireThat(Array.isArray(roads)&&roads.length<=256&&roads.every(r=>
    exact(r,['a','b','width'])&&[r.a,r.b].every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>bounded(v,5000)))&&
    Math.hypot(r.a[0]-r.b[0],r.a[1]-r.b[1])>.01&&r.width>=.1&&bounded(r.width,50)),'Invalid ground markings')
  return study
}

export function preview(input) {
  if(input && Object.hasOwn(input,'runtime'))return checkStudy(input)
  let world=input, notes=[]
  if(input?.units==='relative' && !Object.hasOwn(input,'format') && !Object.hasOwn(input,'version')){
    const projection=fromDistrict(input)
    world=projection.world
    notes=['Footprint projection only. Preserve the source drawing.',projection.report.preview,
      'Omissions: '+JSON.stringify(projection.report.omitted).slice(0,460)]
  }
  return checkStudy({runtime,world,props:[],roads:[],notes})
}

export function fitsStudy(world){
  const weight=world.sites.reduce((n,s)=>n+s.floors*(1+(s.w+s.d)/24),0)
  return weight<=550&&world.edges.length<=180&&world.sites.length<=150&&
    world.sites.every(s=>Math.max(s.w,s.d)<=80 && (!s.doors.length||Math.min(s.w,s.d)>=2.6))
}

export function obstacles(props){
  return props.map(({x,y,z,angle,kind})=>({x,y,z,angle,w:dimensions[kind][0],d:dimensions[kind][1]}))
}

export function approach(world,target=world.targets[0]){
  if(!target)return []
  return route(world,target).map(n=>({...n}))
}
