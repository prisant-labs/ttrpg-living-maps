import {clamp,noise,rng} from '../generation/random.mjs'
import {frame,roomLayout} from './detail-walk-layout.mjs'
import {obstacles} from './detail-edition.mjs'

// Approximate the detailed gable, with a separate low porch on wide bays.
export function canopy(site,nodes){
  const local=frame(site),angle=(site.angle??0)*Math.PI/180
  const c=Math.cos(angle),s=Math.sin(angle),y=site.y+site.floors*3.35
  const {w,d}=site,doors=roomLayout(site,nodes).doors
  const point=(u,v)=>({x:site.x+u*c-v*s,z:site.z+u*s+v*c,y})
  const eaves=[]
  for(const sign of [-1,1])for(const offset of [-.4,0,.4])
    eaves.push(w<=d?point(sign*(w/2+.47),d*offset):point(w*offset,sign*(d/2+.47)))
  function distance(x,z){
    const p=local(x,z)
    return Math.max(Math.abs(p.x)-w/2,Math.abs(p.z)-d/2)
  }
  function covers(x,z,height){
    if(height>y)return false
    const p=local(x,z)
    if(Math.abs(p.x)<=w/2+.47&&Math.abs(p.z)<=d/2+.47)return true
    if(height>site.y+2.7)return false
    return doors.some(door=>door.side%2
      ? d>3.7&&Math.abs(p.x-door.x)<=.97&&Math.abs(p.z)<=1.72
      : w>3.7&&Math.abs(p.z-door.z)<=.97&&Math.abs(p.x)<=1.72)
  }
  // Segment/rectangle separation on both local axes and the segment normal.
  // A corner-only test would let a short diagonal cut through a foundation.
  const halfX=(Math.abs(c)*w+Math.abs(s)*d)/2+.04
  const halfZ=(Math.abs(c)*d+Math.abs(s)*w)/2+.04
  function intersects(a,b){
    if(Math.max(a.x,b.x)<site.x-halfX||Math.min(a.x,b.x)>site.x+halfX||
      Math.max(a.z,b.z)<site.z-halfZ||Math.min(a.z,b.z)>site.z+halfZ)return false
    const p=local(a.x,a.z),q=local(b.x,b.z)
    const dx=q.x-p.x,dz=q.z-p.z
    return Math.abs(p.x+q.x)<=w+.04+Math.abs(dx)&&Math.abs(p.z+q.z)<=d+.04+Math.abs(dz)&&
      Math.abs(p.x*dz-p.z*dx)<=Math.abs(dz)*(w/2+.02)+Math.abs(dx)*(d/2+.02)
  }
  return {site,distance,covers,eaves,intersects}
}

export function climate(roofs,state){
  const {rain,season,melt,wind}=state
  const speed=Math.hypot(wind.x,wind.z),winter=season==='winter'
  const sheltered=(x,z,y=-Infinity)=>roofs.some(r=>r.covers(x,z,y))
  function field(x,z,y){
    const under=sheltered(x,z,y)
    let exposure=under?0:Math.min(speed,1)
    // Three upwind probes give buildings a short wind shadow.
    if(exposure)for(const d of [2,5,10]){
      if(sheltered(x-d*wind.x/speed,z-d*wind.z/speed,y)){
        exposure*=d/14
        break
      }
    }
    const snow=!under&&winter?(1-melt)*(.7+.3*noise(x/6,z/6))*(1-.35*exposure):0
    const wetness=under?0:clamp((rain?.8:0)+(winter?melt:0))*(1-.22*exposure)
    return {sheltered:under,exposure,snow,wetness}
  }
  return {field,sheltered}
}

// One illustrative weather event. Search backwards from the channel to
// resolve flats without cycles or forcing water uphill out of depressions.
export function runoff(terrain,water,roofs,roads,state){
  const {vertices,faces,locate}=terrain
  const depth=(state.rain?.01:0)+(state.season==='winter'?state.melt*.02:0)
  const links=vertices.map(()=>new Set()),next=new Map(),queue=[]
  for(const p of vertices){
    const level=water.surface(p.x,p.z).water
    if(level!==null&&p.y>=level){
      next.set(p,{x:p.x,z:p.z,y:level})
      queue.push(p)
    }
  }
  const clear=(a,b)=>!roofs.some(r=>r.intersects(a,b))
  for(const tri of faces)for(let i=0;i<3;i++){
    const p=tri[i],q=tri[(i+1)%3]
    if(!clear(p,q))continue
    if(q.y<=p.y)links[p.id].add(q)
    if(p.y<=q.y)links[q.id].add(p)
  }
  // Propagate across steep as well as flat terrain.
  const incoming=vertices.map(()=>[])
  for(const p of vertices)for(const q of links[p.id])incoming[q.id].push(p)
  for(let i=0;i<queue.length;i++){
    const p=queue[i]
    for(const q of incoming[p.id])if(!next.has(q)){next.set(q,p);queue.push(q)}
  }
  return roofs.map(({site,eaves})=>{
    const input=site.w*site.d*depth
    let best={path:[],outlet:'unmapped'}
    for(const origin of eaves){
      if(!clear(origin,origin))continue
      const {x,z}=origin,level=water.surface(x,z).water
      // Never hang a vertical downspout through a walking corridor.
      if(roads.some(({a,b,edge})=>distance(x,z,[[a.x,a.z],[b.x,b.z]])<edge.width/2+.32))continue
      if(level!==null&&level<=origin.y){
        best={path:[origin,{x,z,y:level}],outlet:'channel'}
        break
      }
      const hit=locate(x,z)
      if(!hit||hit.y>origin.y)continue
      const path=[origin,{x,z,y:hit.y}]
      let p=hit.tri.filter(q=>q.y<=hit.y+1e-9&&clear(origin,q)).sort((a,b)=>
        Number(next.has(b))-Number(next.has(a))||a.y-b.y)[0]
      let outlet='basin'
      while(p){
        path.push(p)
        if(p.id===undefined){outlet='channel';break}
        if(next.has(p))p=next.get(p)
        else p=[...links[p.id]].filter(q=>q.y<p.y).sort((a,b)=>a.y-b.y)[0]
      }
      best={path,outlet}
      if(outlet==='channel')break
    }
    const delivered=best.outlet==='channel'?input:0
    return {site:site.id,...best,input,delivered,retained:input-delivered}
  })
}

function distance(x,z,[a,b]){
  const dx=b[0]-a[0],dz=b[1]-a[1]
  const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1))
  return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)
}

// Low decorative ground cover only. The existing study still owns trees
// with solid trunks. Stable cell seeds prevent a roof edit reseeding a town.
export function planting(study,state,roads,roofs,terrain,water,field){
  const {world,props,plots=[]}=study,{west,east,north,south}=world.bounds
  const step=Math.max(3,(east-west)/42,(south-north)/42)
  const solids=obstacles(props)
  const plants=[]
  for(let i=0;i*step<east-west;i++)for(let j=0;j*step<south-north;j++){
    const random=rng([state.seed,i,j])
    const x=west+step*(i+random.range(.17,.83)),z=north+step*(j+random.range(.17,.83))
    const hit=terrain.locate(x,z)
    if(!hit||random()<.37||roofs.some(r=>r.distance(x,z)<1.4))continue
    if(roads.some(r=>distance(x,z,[[r.a.x,r.a.z],[r.b.x,r.b.z]])<r.edge.width/2+.85)||
      study.roads.some(r=>distance(x,z,[r.a,r.b])<r.width/2+.85)||
      solids.some(p=>Math.hypot(p.x-x,p.z-z)<Math.hypot(p.w,p.d)/2+1)||
      plots.some(({area})=>[0,1].every(k=>area.some(p=>p[k]<(k?z:x)+.7)&&area.some(p=>p[k]>(k?z:x)-.7)))||
      water.unsafe(x,z,-Infinity,.7))continue
    const y=hit.y,{exposure,snow}=field(x,z,y)
    const bank=water.unsafe(x,z,-Infinity,5)
    const variety=bank?'rush':exposure>.7?'sedge':'fern'
    const growth=state.season==='winter'?.28+.32*state.melt:state.season==='spring'?.8:1
    plants.push({x,y,z,variety,exposure,snow,height:random.range(.24,.57)*growth,phase:random()*Math.PI})
  }
  return plants
}
