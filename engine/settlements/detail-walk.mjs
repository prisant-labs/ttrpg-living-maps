import {validate} from './model.mjs'
import {frame,roomLayout} from './detail-walk-layout.mjs'

// Metres. A standing pedestrian needs shoulder clearance, including on the
// far side of the door. These are conservative envelopes for the detailed kit.
const radius=.29, wall=radius+.17, maxStep=.26
const near=(pos,box,clearance=0)=>Math.abs(pos.x-box.x)<box.w/2+clearance &&
  Math.abs(pos.z-box.z)<box.d/2+clearance

function segment(a,b,edge) {
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
  return {a,b,edge,len,along:dx/len,across:dz/len}
}

function ground(world,nodes,closed) {
  const roads=world.edges.filter(e=>e.kind!=='room').map(e=>segment(nodes.get(e.a),nodes.get(e.b),e))
  const water=world.water.slice(1).map((b,i)=>segment(world.water[i],b))
  return (x,z)=>{
    const point={x,z}
    let soil=-Infinity,road=-Infinity,bridge=false
    for(const tile of world.land) if(near(point,tile)) soil=Math.max(soil,tile.y)
    for(const {a,b,len,along,across,edge} of roads){
      const u=(x-a.x)*along+(z-a.z)*across
      const v=Math.abs((z-a.z)*along-(x-a.x)*across)
      const half=edge.width/2, deck=edge.kind==='bridge', rail=deck||edge.kind==='stair'
      if(u < -radius || u > len+radius || v>half+radius+.13) continue
      if(closed.has(edge.id)) return null
      if(rail && v>half-radius-.12) return null
      if(v>half || u<-.001 || u>len+.001) continue
      road=Math.max(road,a.y+(b.y-a.y)*Math.max(0,Math.min(1,u/len)))
      if(deck) bridge=true
    }
    // Street and stair meshes have vertical skirts into their supporting
    // terrain. Follow the strip over the terrain and check the exit step.
    const y=bridge?road:Math.max(soil,road)
    if(!Number.isFinite(y))return null
    for(const {a,b,len,along,across} of water){
      const t=Math.max(0,Math.min(1,((x-a.x)*along+(z-a.z)*across)/len))
      const level=a.y+(b.y-a.y)*t
      if(y>level+.15 || (bridge&&y>level))continue
      const width=a.width+(b.width-a.width)*t
      if(Math.hypot(x-a.x-t*(b.x-a.x),z-a.z-t*(b.z-a.z))<width/2+radius)return null
    }
    return {y,site:null,level:0}
  }
}

function interior(room,p,prior) {
  const {site,stair,furniture}=room
  let y=site.y,level=0
  if(stair){
    const above=prior.y-site.y>stair.h-maxStep
    const offset=Math.abs(p.x-stair.x)
    const centered=offset<=stair.w/2-radius-.10
    const end=stair.d/2
    if(Math.abs(p.z)<end && centered){
      const step=Math.ceil((end-p.z)*stair.steps/stair.d)
      y+=step*stair.h/stair.steps
    }else{
      if(near(p,stair,radius) && !(centered && (above?p.z<=-end:p.z>=end)))return null
      if(above){
        y+=stair.h
        level=1
      }
    }
  }
  if(furniture.some(f=>level===f.level && near(p,f,radius)))return null
  return {site:site.id,y,level}
}

// Per-visit state. The caller supplies horizontal displacements in world
// metres. Every query returns a copy and never changes the source survey.
export function freeWalk(world,{start,obstacles=[],closed=[],open=[]}={}){
  validate(world)
  const nodes=new Map(world.nodes.map(n=>[n.id,n]))
  const rooms=world.sites.map(site=>({
    site,local:frame(site),...roomLayout(site,world.nodes),
    extent:Math.hypot(site.w/2+wall,site.d/2+wall)
  }))
  const doors=rooms.flatMap(r=>r.doors.map(d=>nodes.get(d.id)))
  if(!open.every(id=>doors.some(d=>d.id===id)) || !closed.every(id=>world.edges.some(e=>e.id===id)))
    throw new RangeError('Unknown door or closure')
  const solids=obstacles.map(o=>{
    if(![o.x,o.z,o.w,o.d,o.angle??0].every(Number.isFinite)||o.w<=0||o.d<=0)
      throw new RangeError('Invalid obstacle')
    return {local:frame(o),w:o.w,d:o.d}
  })
  const opened=new Set(open), terrain=ground(world,nodes,new Set(closed))
  const {west,east,north,south}=world.bounds
  function fit(x,z,prior){
    if(x<west+radius||x>east-radius||z<north+radius||z>south-radius)return null
    for(const o of solids){
      const p=o.local(x,z)
      if(Math.abs(p.x)<o.w/2+radius && Math.abs(p.z)<o.d/2+radius)return null
    }
    let support
    for(const room of rooms){
      const {site,doors,extent}=room
      if(Math.abs(x-site.x)>extent||Math.abs(z-site.z)>extent)continue
      const p=room.local(x,z)
      const dx=Math.abs(p.x)-site.w/2,dz=Math.abs(p.z)-site.d/2
      if(dx>=wall||dz>=wall)continue
      if(!doors.length)return null
      if(Math.max(dx,dz)>-wall){
        // The door only opens the ground-storey wall on the correct side.
        if(prior.y>site.y+maxStep || !doors.some(d=>
          opened.has(d.id) && (d.side%2?
            Math.abs(p.x-d.x)<=wall && Math.abs(p.z)<1-radius :
            Math.abs(p.z-d.z)<=wall && Math.abs(p.x)<1-radius)))return null
      }
      if(dx<=0&&dz<=0){
        if(support)return null
        support=interior(room,p,prior)
        if(!support)return null
      }
    }
    support??=terrain(x,z)
    return support && Math.abs(support.y-prior.y)<=maxStep?{x,z,...support}:null
  }
  const origin=start??nodes.get(world.start)
  if(!origin||![origin.x,origin.y,origin.z].every(Number.isFinite))
    throw new RangeError('Choose a surveyed start')
  let pose=fit(origin.x,origin.z,origin)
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
      if(!fit(pose.x,pose.z,pose)){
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
    const steps=Math.ceil(length/.08)
    let blocked=false
    for(let i=0;i<steps;i++){
      const x=pose.x+dx/steps,z=pose.z+dz/steps
      let next=fit(x,z,pose)
      if(!next){
        blocked=true
        // Slide along a free axis where possible, without adding speed.
        if(dx && dz) next=fit(x,pose.z,pose) || fit(pose.x,z,pose)
        if(!next)break
      }
      pose=next
    }
    return report(blocked)
  }
  return {read:()=>report(),move,toggle}
}
