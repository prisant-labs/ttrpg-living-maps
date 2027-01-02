// Hand-written reference scene. Only the public Three.js package is imported.
// The caller supplies the survey plus a frozen camera and light rig for parity.
import * as T from 'three'

export function plainTown(world,rig) {
  const scene=new T.Scene()
  scene.background=new T.Color(0x98c5e1)
  scene.fog=rig.fog.clone()
  for(const source of rig.children.filter(s=>s.isLight)){
    const light=source.clone()
    scene.add(light)
    if(light.target)scene.add(light.target)
  }
  const cube=new T.BoxGeometry(), mats=new Map()
  function mesh(group,geometry,tint,x,y,z){
    if(!mats.has(tint))mats.set(tint,new T.MeshStandardMaterial({color:tint,roughness:.9}))
    const m=new T.Mesh(geometry,mats.get(tint))
    m.castShadow=m.receiveShadow=true
    m.position.set(x,y,z);group.add(m)
    return m
  }
  function box(group,tint,x,y,z,w,h,d){
    const m=mesh(group,cube,tint,x,y,z)
    m.scale.set(w,h,d)
    return m
  }
  for(const {x,y,z,w,d} of world.land)
    box(scene,0x9cab70,x,y-(y+6)/2,z,w,y+6,d)
  // Basic continuous ribbons for the river and sloping paths.
  function ribbon(a,b,width,color){
    const length=Math.hypot(b.x-a.x,b.z-a.z)
    const group=new T.Group();scene.add(group)
    group.position.set((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
    group.rotation.y=Math.atan2(b.x-a.x,b.z-a.z)
    const top=box(group,color,0,-.06,0,width,.16,Math.hypot(length,b.y-a.y))
    top.rotation.x=-Math.atan2(b.y-a.y,length)
    return group
  }
  for(let i=1;i<world.water.length;i++){
    const a=world.water[i-1],b=world.water[i]
    ribbon(a,b,(a.width+b.width)/2,0x438e9d)
  }
  const points=new Map(world.nodes.map(n=>[n.id,n]))
  for(const e of world.edges){
    const a=points.get(e.a),b=points.get(e.b)
    const deck=ribbon(a,b,e.width,e.kind==='bridge'?0xa46a40:0xd9b785)
    if(e.kind==='bridge'){
      const span=Math.hypot(b.x-a.x,b.z-a.z)
      for(const x of [-e.width/2,e.width/2]){
        box(deck,0x845436,x,1,0,.14,.13,span)
        for(let j=0;j<=6;j++)box(deck,0x755130,x,.5,span*(j/6-.5),.13,1,.13)
      }
    }
  }
  for(const site of world.sites){
    const {x,y,z,w,d,floors,roof}=site
    const g=new T.Group()
    g.position.set(x,y,z);g.rotation.y=-(site.angle||0)*Math.PI/180
    scene.add(g)
    const h=3.35*floors
    box(g,0xffe6ba,0,h/2,0,w,h,d)
    const peak=new T.ConeGeometry(1,1,4)
    peak.rotateY(Math.PI/4)
    const rise=Math.min(w,d)*.42
    const m=mesh(g,peak,
      {verdigris:0x248b84,clay:0xc54528,slate:0x456080}[roof],0,h+rise/2,0)
    m.scale.set((w+.7)/Math.SQRT2,rise,(d+.7)/Math.SQRT2)
    for(let i=0;i<4;i++){
      const wall=new T.Group();wall.rotation.y=i*Math.PI/2;g.add(wall)
      const width=i%2?d:w,depth=i%2?w:d,bays=Math.max(1,Math.floor(width/2.55))
      const door=site.doors.some(k=>{
        const p=points.get(k)
        return Math.abs((p.x-x)*Math.sin(g.rotation.y+wall.rotation.y)+(p.z-z)*Math.cos(g.rotation.y+wall.rotation.y)-depth/2)<.01
      })
      if(door)box(wall,0x734728,0,1.4,depth/2,2.5,2.8,.15)
      for(let f=0;f<floors;f++)for(let j=0;j<bays;j++){
        const dx=width*((j+.5)/bays-.5)
        if(f===0&&door&&Math.abs(dx)<1.95)continue
        box(wall,0x3f626a,dx,1.8+3.35*f,depth/2,1,1.38,.1)
      }
    }
  }
  return scene
}
