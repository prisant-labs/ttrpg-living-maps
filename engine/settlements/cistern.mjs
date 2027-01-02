import {checkLandscape} from './landscape-model.mjs'
import {canopy,runoff} from './landscape-ecology.mjs'
import {weatherFront} from './weather-front.mjs'

// Litres of additional storage available at the start of one event.
// Rewinding and seeking always replay from that same initial level.
export function caskBudget(input,capacity,bypass=false){
  if(!Number.isFinite(input)||input<0||!Number.isFinite(capacity)||capacity<=0||
    typeof bypass!=='boolean')throw new RangeError('Invalid cask budget')
  const stored=bypass?0:Math.min(input,capacity)
  return {input,capacity,bypass,stored,outflow:input-stored,fill:stored/capacity}
}

const routes=new WeakMap()
function outlets(world,land,site){
  const previous=routes.get(land)
  if(previous?.site===site)return previous
  const nodes=new Map(world.nodes.map(p=>[p.id,p]))
  const roads=world.edges.map(edge=>({edge,a:nodes.get(edge.a),b:nodes.get(edge.b)}))
  // Solve the original and a second outlet together against the same
  // terrain. Only the selected building contributes candidate eaves.
  const roofs=world.sites.map(s=>canopy(s,world.nodes))
  const roof=roofs.find(r=>r.site.id===site)
  if(!roof)throw new RangeError('Unknown roof')
  const candidates=roof.eaves.map(p=>({...roof,eaves:[p]}))
  const [first,...rest]=runoff(land.terrain,land.water,
    [roof,...candidates,...roofs.filter(r=>r!==roof).map(r=>({...r,eaves:[]}))],roads,land.state)
  const choices=rest.slice(0,candidates.length).filter(r=>r.path.length>2&&r.path[0]!==first.path[0])
  const alternate=choices.find(r=>r.outlet===first.outlet)??choices[0]
  const set={site,check:JSON.stringify(first),first:structuredClone(first),alternate:structuredClone(alternate)}
  routes.set(land,set)
  return set
}

export function cistern(world,land,site,options={}){
  if(!land||!options||Object.getPrototypeOf(options)!==Object.prototype||
    Object.keys(options).some(k=>!['progress','capacity','bypass','front','alternate'].includes(k)))
    throw new TypeError('Expected a landscape and cask settings')
  checkLandscape(land,world)
  const {progress=1,capacity=200,bypass=false,front,alternate=false}=options
  if(!Number.isFinite(progress)||progress<0||progress>1||typeof alternate!=='boolean')
    throw new RangeError('Invalid cask seek')
  caskBudget(0,capacity,bypass)
  const found=land.drains.filter(d=>d.site===site)
  const paths=outlets(world,land,site)
  if(found.length!==1||JSON.stringify(found[0])!==paths.check)
    throw new RangeError('Changed roof drain')
  const drain=alternate?paths.alternate:paths.first
  // A direct drop into a channel has no dry mounting point.
  if(!drain||drain.path.length<2||drain.path.length===2&&drain.outlet==='channel')return null
  const event=weatherFront(world,land,front)?.display.drains.find(d=>d.site===site)??paths.first
  const budget=caskBudget(event.input*1000*progress,capacity,bypass)
  const path=drain.path.map(({x,y,z})=>({x,y,z}))
  const delivered=drain.outlet==='channel'?budget.outflow:0
  return {...budget,site,progress,alternate,outlet:drain.outlet,path,
    origin:path[0],cask:path[1],endpoint:path.at(-1),delivered,retained:budget.outflow-delivered}
}
