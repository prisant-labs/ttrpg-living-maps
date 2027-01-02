import * as T from 'three'
import {rng,clamp,mix,noise} from '../generation/random.mjs'
import {forge} from './scene-mesh.mjs'

export function footprint(world) {
  const {west,east,north,south}=world.bounds
  const ground=[...world.land,...world.water,...world.sites,...world.nodes].map(p=>p.y)
  const low=Math.min(...ground),high=Math.max(...ground,...world.sites.map(s=>s.y+s.floors*3.35+4))
  return {cx:(west+east)/2,cz:(north+south)/2,span:Math.max(12,east-west,south-north),
    y:(high+low)/2,low,high,bottom:low-6}
}

function distance(x,z,a,b) {
  const dx=b.x-a.x,dz=b.z-a.z
  const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz))
  return Math.hypot(x-a.x-t*dx,z-a.z-t*dz)
}

// Every path uses its own local +Z from start to end. Walls follow the
// actual grade. The stair risers follow that grade at discrete treads.
function road(g,edge,a,b,bottom) {
  const {frame,box,face,beam,use,lathe,tint}=g
  const len=Math.hypot(b.x-a.x,b.z-a.z)
  frame(a.x,a.y,a.z,Math.atan2(b.x-a.x,b.z-a.z))
  const h=b.y-a.y,half=edge.width/2,stone=0x857766
  const bridge=edge.kind==='bridge',stair=edge.kind==='stair'
  const n=stair?Math.max(1,Math.min(120,Math.ceil(Math.abs(h)/.19))):Math.min(56,Math.ceil(len/1.25))
  use('road')
  for(let j=0;j<n;j++){
    const l=j*len/n,r=(j+1)*len/n
    const y=stair?h*(j+.5)/n:h*j/n, Y=stair?y:h*(j+1)/n
    const color=tint(bridge?0xbb8050:0xd2b387,.92+.08*Math.cos(j*2))
    face(color,[-half,y,l],[-half,Y,r],[half,Y,r],[half,y,l])
    if(stair){
      const z=h<0?r:l
      face(stone,[-half,y,z],[half,y,z],[half,y-Math.abs(h)/n,z],[-half,y-Math.abs(h)/n,z])
      box(0xf0d09f,0,y+.005,z,2*half,.03,.06)
    }
  }
  for(const sign of [-1,1]) {
    const x=sign*half,u=bridge?-.62:bottom-a.y
    face(stone,[x,0,0],[x,h,len],[x,bridge?u+h:u,len],[x,u,0])
    if(bridge||stair){
      const count=Math.min(32,Math.ceil(len/3))
      for(let j=0;j<=count;j++) {
        const y=h*j/count,z=len*j/count
        box(0x614638,x,y+.52,z,.23,1.26,.23)
        box(0xdc9b4c,x,y+1.14,z,.32,.13,.32)
        if(bridge && j%3===0 && j && j<count)
          box(0x866352,x*.79,(bottom-a.y+y)/2,z,.77,y+a.y-bottom,.76)
        if(j===0||j===count){
          use('glass')
          lathe(0xffbd44,x,y+1.21,z,.12,.14,.32,6)
          use('road')
          lathe(0x454342,x,y+1.53,z,.25,0,.19,6)
        }
      }
      for (const y of [.47,1.01]) beam(0x704235,[x,y,0],[x,y+h,len],.13)
    } else beam(0x998770,[x,0,0],[x,h,len],.11)
  }
  if(bridge)face(0x765b49,[-half,-.62,0],[half,-.62,0],[half,h-.62,len],[-half,h-.62,len])
  frame(0,0,0)
}

function barrier(root,edge,a,b){
  const group=new T.Group()
  group.name='Closure '+edge.id
  const g=forge(group)
  const half=edge.width/2,length=Math.hypot(b.x-a.x,b.z-a.z)
  g.frame(a.x,a.y,a.z,Math.atan2(b.x-a.x,b.z-a.z))
  g.use()
  for(const [z,y] of [[0,0],[length,b.y-a.y]]){
    for(const side of [-1,1]){
      g.beam(0xae2915,[-half,y+.82+side*.52,z],[half,y+.82-side*.52,z],.24)
      g.box(0x602c20,side*half,y+.69,z,.22,1.62,.22)
    }
    g.box(0xffda76,0,y+.82,z,.45,.45,.36)
  }
  g.finish()
  root.add(group)
  return group
}

export function landscape(g,root,world,{bottom,span},planting=true) {
  const nodes=new Map(world.nodes.map(n=>[n.id,n]))
  const roads=world.edges.filter(e=>e.kind!=='room').map(e=>[e,nodes.get(e.a),nodes.get(e.b)])
  const clear=(x,z)=>!world.sites.some(s=>Math.hypot(x-s.x,z-s.z)<Math.hypot(s.w,s.d)/2+2.8)
    && !roads.some(([e,a,b])=>distance(x,z,a,b)<e.width/2+3)
    && !world.water.some((p,i)=>i&&distance(x,z,p,world.water[i-1])<p.width/2+1)
  const barriers=new Map()
  const {frame,box,face,lathe,tint,use}=g
  let trees=0,attempts=0
  for(const {x,y,z,w,d} of world.land){
    const random=rng([x,y,z]),height=y-bottom
    frame(x,y,z)
    use('terrain')
    // Leave the top open. Repeating the grass face underneath the turf caused
    // almost coincident depth samples to flicker at long viewing distances.
    const corners=[[-w/2,d/2],[w/2,d/2],[w/2,-d/2],[-w/2,-d/2]]
    const ledge=tint(0x958377,.82+noise(x,z)*.28)
    for(let j=0;j<4;j++){
      const [a,b]=corners[j],[c,d]=corners[(j+1)%4]
      const tone=tint(ledge,.9+.2*random())
      const cap=-(.47+.42*random())
      face(0x778046,[a,cap,b],[c,cap,d],[c,-.103,d],[a,-.103,b])
      face(tone,[a,-height,b],[c,-height,d],[c,cap,d],[a,cap,b])
      if(world.land.length<30){
        const length=Math.hypot(c-a,d-b)
        const count=Math.min(25,Math.floor(length/2.6))
        const phi=Math.atan2(c-a,d-b)
        for(let k=0;k<count;k++){
          const t=(k+.5)/count
          frame(x+mix(a,c,t),y,z+mix(b,d,t),phi)
          box(tint(ledge,random.range(.92,1.18)),0,-.46,0,.32,.64,length/count-.035)
          if(!(k%3))box(tint(ledge,.74),0,-height/2-.15,0,.39,height-.3,.6)
        }
        frame(x,y,z)
      }
    }
    use('grass')
    const cells=world.land.length>90?2:8
    for(let i=0;i<cells;i++)for(let j=0;j<cells;j++){
      const a=i*w/cells-w/2,b=j*d/cells-d/2,c=a+w/cells,v=b+d/cells
      const hue=noise((x+a)/26,(z+b)/30)
      const top=p=>[p[0],-.103,p[1]]
      face(tint(hue<.3?0x8d9a53:0x98a75e,.74+.49*hue),top([a,b]),top([a,v]),top([c,v]),top([c,b]))
    }
    const count=planting?w*d/Math.max(25,span*span/1250):0
    for(let i=0;i<count && trees<360 && attempts<2600;i++) {
      attempts++
      const a=w*random()-.5*w,b=d*random()-.5*d
      if(!clear(x+a,z+b)||noise((x+a)/21,(z+b)/24)<.39)continue
      const h=random.range(3.4,8.75)
      const leaf=random.pick([0x1c4b38,0x407448,0x819137,0xb5802c,0x396b53])
      use('trees')
      lathe(0x5f3722,a,-.13,b,.2,.1,h*.62,5)
      for(let k=0;k<3;k++)lathe(tint(leaf,1+k*.19),a,h*(.2+.2*k),b,h*(.28-.046*k),0,h*.49,7)
      trees++
    }
  }
  for(const [edge,a,b] of roads) {
    road(g,edge,a,b,bottom)
    if(edge.kind==='bridge') barriers.set(edge.id,barrier(root,edge,a,b))
  }
  frame(0,0,0)
  return barriers
}

// A joined river strip follows elevation, direction, and width at each sample.
// The pale crests are fixed facets of the water rather than a reflection buffer.
export function water(g,samples) {
  if(!samples.length)return
  const {face,use,tint}=g
  use('water')
  const rows=samples.map(({x,y,z,width},i)=>{
    const a=samples[Math.max(0,i-1)],b=samples[Math.min(samples.length-1,i+1)]
    const phi=Math.atan2(b.x-a.x,b.z-a.z)
    return t=>[x+width*t*Math.cos(phi),y,z-width*t*Math.sin(phi)]
  })
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i]
    for(let j=-4;j<4;j++){
      const l=j/8,r=(j+1)/8
      const color=j===-4||j===3?0x459f91:0x277e85
      face(tint(color,.9+noise(i*.6,j*.8)*.2),a(l),b(l),b(r),a(r))
    }
    const point=(t,k)=>a(t).map((v,j)=>mix(v,b(t)[j],k)+(j===1?.04:0))
    const rand=rng('crests'+i)
    for(let j=0;j<30;j++){
      const k=rand.range(.01,.93),t=rand.range(-.46,.4)
      face(j%4?0x60beb3:0xb6e6c9,point(t,k),point(t+.08,k),point(t+.06,k+.007))
    }
  }
}
