import {ashbell} from './settlements.mjs'
import {validate} from '../engine/settlements/model.mjs'

// An independent copy. The valley's two crossing choices remain available,
// but both entry nodes and normals now turn with the hall, including its stair.
export function angledHall(){
  const world=ashbell()
  world.id='angled-hall'
  world.name='Ashbell Vale · Turned hall'
  const site=world.sites.find(s=>s.id==='guild')
  site.angle=14
  const a=site.angle*Math.PI/180
  for(const id of site.doors){
    const node=world.nodes.find(n=>n.id===id)
    const x=node.x-site.x,z=node.z-site.z
    node.x=site.x+x*Math.cos(a)-z*Math.sin(a)
    node.z=site.z+x*Math.sin(a)+z*Math.cos(a)
  }
  return validate(world)
}
