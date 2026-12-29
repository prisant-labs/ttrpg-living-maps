import { reopen } from '../generation/world.mjs'
import { surface } from './terrain.mjs'
import { deck } from './transit.mjs'

export const stormSite = w => w.wave===10 && w.kind==='port'

export function tide(w,flooded) {
  if (!stormSite(w) && flooded) throw Error('Storm tide requires Tidevault')
  if (typeof flooded!=='boolean') throw Error('Unknown water state')
  return {...w,river:{...w.river,water:flooded?6:0}}
}

// A state file preserves the validated dry survey and the tide separately.
// Never accept replacement terrain or route coordinates from the file.
export function saveMap(w) {
  return w.river.water>0?{format:'living-maps/tide',version:1,storm:true,map:tide(w,false)}:w
}
export function openMap(file) {
  if(file?.format!=='living-maps/tide')return reopen(file)
  if(file.version!==1||file.storm!==true)throw Error('Invalid tide record')
  return tide(reopen(file.map),true)
}

export function portPath(w,side=1) {
  if(!w.transit?.docks || ![-1,1].includes(side))return []
  const id=side===1?'east':'west'
  const road=key=>w.roads.find(r=>r.id===id+'-'+key).points
  const p=w.transit.docks.find(d=>d.side===side)
  const flooded=w.river.water>0
  const lane=road(flooded?'high':'bank')
  const end=lane.findIndex(q=>Math.abs(q[1]-p.z)<.01)
  if(end<0)throw Error('Missing pier intersection')
  const path=[[0,0]]
  if(flooded) path.push(...road('way').slice(0,2))
  path.push(...lane.slice(0,end+1))
  if(!flooded)path.push([p.x,p.z])
  return path
}

export function routeSafe(w,points) {
  return points.length>1 && points.every(([x,z],i)=>{
    const [u,v]=points[Math.max(0,i-1)]
    const count=Math.max(1,Math.ceil(Math.hypot(x-u,z-v)))
    for(let j=0;j<=count;j++){
      const a=x+(u-x)*j/count,b=z+(v-z)*j/count
      const h=deck(w,a,b,0)
      if(!Number.isFinite(h===undefined?surface(w,a,b):h))return false
    }
    return true
  })
}
