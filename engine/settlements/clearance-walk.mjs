import {validate} from './model.mjs'
import {clearance} from './clearance.mjs'
import {checkLandscape} from './landscape-model.mjs'

const maxStep=.26

// Per-visit state. Horizontal displacements and standing dimensions are in
// metres. A failed movement stops on the requested path before first contact.
export function standingWalk(world,{start,obstacles=[],closed=[],open=[],body,land,apertures}={}){
  validate(world)
  checkLandscape(land,world)
  const closures=new Set([...closed,...(land?.closed??[])])
  const nodes=new Map(world.nodes.map(n=>[n.id,n]))
  const opened=new Set(open)
  const {doors,sweep}=clearance(world,nodes,obstacles,closures,opened,body,land,apertures)
  if(!open.every(id=>doors.some(d=>d.id===id)) || !closed.every(id=>world.edges.some(e=>e.id===id)))
    throw new RangeError('Unknown door or closure')
  const origin=start??nodes.get(world.start)
  if(!origin||![origin.x,origin.y,origin.z].every(Number.isFinite))
    throw new RangeError('Choose a surveyed start')
  let pose=sweep(origin,0,0).pose
  if(!pose)throw new RangeError('Blocked or unsupported starting position')
  function nearby(){
    let best=null,range=2
    for(const d of doors){
      if(Math.abs(pose.y-d.y)>maxStep)continue
      const distance=Math.hypot(pose.x-d.x,pose.z-d.z)
      if(distance<=range){range=distance;best=d.id}
    }
    return best
  }
  function report(blocked=false){
    return {...pose,door:nearby(),open:[...opened],blocked}
  }
  function toggle(){
    const id=nearby()
    if(!id)return report(true)
    if(opened.has(id)){
      opened.delete(id)
      if(!sweep(pose,0,0).pose){
        opened.add(id)
        return report(true)
      }
    }else opened.add(id)
    return report()
  }
  function move(dx,dz){
    const length=Math.hypot(dx,dz)
    if(!Number.isFinite(dx)||!Number.isFinite(dz)||length>256)
      throw new RangeError('Use a finite displacement up to 256 metres')
    const result=sweep(pose,dx,dz)
    if(result.pose)pose=result.pose
    return report(result.blocked)
  }
  return {read:()=>report(),move,toggle}
}
