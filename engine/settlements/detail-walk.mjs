import {validate} from './model.mjs'
import {frame,roomLayout} from './detail-walk-layout.mjs'

// Metres. A standing pedestrian needs shoulder clearance, including on the
// far side of the door. These are conservative envelopes for the detailed kit.
const maxStep=.26
const near=(pos,box,clearance=0)=>Math.abs(pos.x-box.x)<box.w/2+clearance &&
  Math.abs(pos.z-box.z)<box.d/2+clearance

function segment(a,b,edge) {
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
  return {a,b,edge,len,along:dx/len,across:dz/len}
}

// Clip the complete displacement to a rectangle in its local axes. This
// catches a thin plate or a clipped corner between two valid foot samples.
function interval(a,b,x,z,w,d,r=0){
  let enter=0,leave=1
  for(const [start,delta,extent] of [[a.x-x,b.x-a.x,w/2+r],[a.z-z,b.z-a.z,d/2+r]]){
    if(Math.abs(delta)<1e-12){
      if(Math.abs(start)>extent)return null
    }else{
      const t=(-extent-start)/delta,u=(extent-start)/delta
      enter=Math.max(enter,Math.min(t,u))
      leave=Math.min(leave,Math.max(t,u))
      if(leave<enter)return null
    }
  }
  return [enter,leave]
}

function swept(a,b,box,radius,height){
  // The last riser approaches the landing with a shoulder radius larger
  // than one tread. Allow feet to step onto that specific supporting deck.
  if(box.landing&&Math.min(a.y,b.y)>=box.top-maxStep)return false
  if(Math.min(a.y,b.y)>=box.top||Math.max(a.y,b.y)+height<=box.bottom)return false
  const p=box.local(a.x,a.z),q=box.local(b.x,b.z)
  const span=interval(p,q,box.x,box.z,box.w,box.d,radius)
  if(!span)return false
  const y0=a.y+(b.y-a.y)*span[0],y1=a.y+(b.y-a.y)*span[1]
  return Math.min(y0,y1)<box.top&&Math.max(y0,y1)+height>box.bottom
}

// Correspond to the solid decks, rafters and chandelier in detail-props,
// and the lintel and covered porch in detail-city. Keep the stairwell open.
function overhead({site,local,stair,doors}){
  const {w,d,y}=site
  const pieces=[]
  function add(x,z,w,d,bottom,top){
    pieces.push({local,x,z,w,d,bottom:y+bottom,top:y+top})
  }
  for(const door of doors){
    const cross=door.side%2
    add(door.x,door.z,cross?.4:2,cross?2:.4,2.45,2.69)
    if((cross?d:w)>3.7){
      const dx=Math.sign(door.x)*Number(cross),dz=Math.sign(door.z)*Number(!cross)
      add(door.x+dx*.91,door.z+dz*.91,cross?.16:3.44,cross?3.44:.16,2.582,2.72)
    }
  }
  if(stair){
    const left=stair.x-stair.w/2,right=stair.x+stair.w/2
    add((left-w/2)/2,0,w/2+left,d,3.15,3.35)
    add((right+w/2)/2,0,w/2-right,d,3.15,3.35)
    for(const s of [-1,1]){
      add(stair.x,s*(d+stair.d)/4,stair.w,(d-stair.d)/2,3.15,3.35)
      if(s===-1)pieces.at(-1).landing=true
    }
    add(0,0,w,d,6.50,6.70)
  }else add(0,0,w,d,3.15,3.35)
  if(Math.min(w,d)>=4){
    for(const s of [-1,1]){
      add(0,s*d*.32,w,.19,2.895,3.145)
      if(stair)add(0,s*d*.32,w,.19,6.245,6.495)
    }
    add(0,0,1.44,1.44,2.487,3.16)
  }
  return pieces
}

// A movement increment can straddle a gap narrower than the sampling step.
// Combine exact intervals supported by compatible terrain and road surfaces.
function supported(world,roads,a,b,grade) {
  if(a.site||b.site||a.x===b.x&&a.z===b.z)return true
  const spans=[]
  const low=Math.min(a.y,b.y)-maxStep,high=Math.max(a.y,b.y)+maxStep
  for(const tile of world.land){
    const elevation=grade?grade(tile,a.x,a.z):tile.y
    if(elevation<low||elevation>high)continue
    if(near(a,tile)&&near(b,tile))return true
    if(!near(a,tile,.081))continue
    const s=interval(a,b,tile.x,tile.z,tile.w,tile.d)
    if(s)spans.push(s)
  }
  for(const road of roads){
    const {a:origin,b:end,along,across,len,edge}=road
    const project=p=>({x:(p.x-origin.x)*along+(p.z-origin.z)*across,
      z:(p.z-origin.z)*along-(p.x-origin.x)*across})
    const p=project(a),q=project(b)
    const s=interval(p,q,len/2,0,len+.002,edge.width)
    if(!s)continue
    const y=t=>origin.y+(end.y-origin.y)*(p.x+(q.x-p.x)*t)/len
    if(s.every(t=>y(t)>=low&&y(t)<=high))spans.push(s)
  }
  spans.sort((u,v)=>u[0]-v[0])
  let reach=0
  for(const [start,end] of spans){
    if(start>reach+1e-8)return false
    reach=Math.max(reach,end)
  }
  return reach>=1-1e-8
}

function ground(world,roads,closed,radius,height,grade) {
  const water=world.water.slice(1).map((b,i)=>segment(world.water[i],b))
  return (x,z,prior)=>{
    const point={x,z}
    let soil=-Infinity,road=-Infinity,bridge=false,ceiling=Infinity
    for(const tile of world.land) if(near(point,tile)) soil=Math.max(soil,grade?grade(tile,x,z):tile.y)
    for(const {a,b,len,along,across,edge} of roads){
      const u=(x-a.x)*along+(z-a.z)*across
      const v=Math.abs((z-a.z)*along-(x-a.x)*across)
      const half=edge.width/2, deck=edge.kind==='bridge', rail=deck||edge.kind==='stair'
      if(u < -radius || u > len+radius || v>half+radius+.13) continue
      const surface=a.y+(b.y-a.y)*Math.max(0,Math.min(1,u/len))
      if(deck&&surface>prior.y+maxStep){
        // The deck is 62 cm thick. The lower route may pass under an
        // elevated closure, but never acquire its elevation or cross a pier.
        const grade=Math.abs(b.y-a.y)/len
        ceiling=Math.min(ceiling,surface-.62-grade*radius)
        const count=Math.min(32,Math.ceil(len/3))
        for(let j=3;j<count;j+=3){
          if(Math.abs(u-j*len/count)<.38+radius&&Math.abs(v-half*.79)<.385+radius)return null
        }
        continue
      }
      if(closed.has(edge.id)) return null
      if(rail && v>half-radius-.12) return null
      if(v>half || u<-.001 || u>len+.001) continue
      road=Math.max(road,surface)
      if(deck) bridge=true
    }
    // Street and stair meshes have vertical skirts into their supporting
    // terrain. Follow the strip over the terrain and check the exit step.
    const y=bridge?road:Math.max(soil,road)
    if(!Number.isFinite(y)||Math.max(y,prior.y)+height>ceiling)return null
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

function interior(room,p,prior,radius) {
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
export function freeWalk(world,{start,obstacles=[],closed=[],open=[],body={},grade}={}){
  validate(world)
  const {radius=.29,height=1.8}=body
  if(!Number.isFinite(radius)||radius<.1||radius>.55||!Number.isFinite(height)||height<1||height>3.5)
    throw new RangeError('Invalid standing body')
  const wall=radius+.17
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
    if(('bottom' in o&&!Number.isFinite(o.bottom))||('top' in o&&!Number.isFinite(o.top))||
      (o.top??Infinity)<=(o.bottom??-Infinity))throw new RangeError('Invalid obstacle heights')
    return {local:frame(o),x:0,z:0,w:o.w,d:o.d,bottom:o.bottom??-Infinity,top:o.top??Infinity}
  })
  for(const room of rooms)if(room.doors.length)solids.push(...overhead(room))
  const roads=world.edges.filter(e=>e.kind!=='room').map(e=>segment(nodes.get(e.a),nodes.get(e.b),e))
  const opened=new Set(open), terrain=ground(world,roads,new Set(closed),radius,height,grade)
  const {west,east,north,south}=world.bounds
  function fit(x,z,prior){
    if(x<west+radius||x>east-radius||z<north+radius||z>south-radius)return null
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
        support=interior(room,p,prior,radius)
        if(!support)return null
      }
    }
    support??=terrain(x,z,prior)
    if(!support||Math.abs(support.y-prior.y)>maxStep)return null
    const next={x,z,...support}
    if(!supported(world,roads,prior,next,grade)||solids.some(o=>swept(prior,next,o,radius,height)))return null
    return next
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
