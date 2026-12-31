import {rng,mix} from '../../generation/random.mjs'
import {Frame} from '../../rendering-3d/kit.mjs'
import {brush} from './stone.mjs'
import {along} from './survey.mjs'

const tau=2*Math.PI
function cedar(k,x,y,z,h,r){
  const p=brush(k,new Frame(x,y,z))
  p.vase(0,0,0,h*.046,.12,h*.82,6,'#613b2d')
  if(r()<.28){
    for(const s of [1,-1,0]){
      const w=r.range(.14,.24)*h
      const u=s*.16*h,t=s===0?h*.72:h*.49
      p.timber([0,h*.22,0],[u,t,0],h*.043,'#58382c')
      p.vase(u,t-.07*h,0,w*.48,w,w*.75,7,'#ae602b')
      p.vase(u,t-.07*h+w*.75,0,w,w*.12,w*1.26,7,'#e9a34a')
    }
  }else{
    const green=r.pick(['#135552','#294e46','#246451','#255861'])
    for(let i=0;i<4;i++){
      p.vase(0,h*(.16+.16*i),0,h*(.24-.036*i),0,h*(.48-.039*i),7,green,.66+i*.23)
    }
  }
}

// Faceted basalt drums share the same irregular ring up the cliff, with
// coupled fractures, stepped talus, and a moss or shale crown.
function crag(b,x,z,r,rx,rz,base,top,green,far=false){
  const sides=far?6:8, angle=r()*tau
  const hue=r.pick(['#584d61','#786169','#70606c','#655562','#8a6964','#5f5561'])
  const dx=r.range(-.14,.14),dz=r.range(-.13,.13)
  const outline=Array.from({length:sides},(_,i)=>{
    const a=angle+(i+r.range(-.16,.16))*tau/sides
    return [Math.cos(a)*r.range(.84,1.06),Math.sin(a)*r.range(.86,1.08),r.range(-.06,.04)]
  })
  const row=(l,width)=>outline.map(([u,v,q])=>[x+rx*(u*width+dx*l),mix(base,top,l+q*l),z+rz*(v*width+dz*l)])
  let last=row(0,1.16)
  for(const [level,size,c,m] of (far?[[1,.6,hue,.91]]:[
    [.52,1,hue,.72],[.61,.88,hue,.91],[.935,.82,hue,1],[1,.72,green?'#7f8b4a':hue,1.22]])){
    const next=row(level,size)
    for(let i=0;i<sides;i++){
      const j=(i+1)%sides
      const tint=m*r.range(.85,1.13)
      b.face([last[i],next[i],last[j]],c,tint,'rock',[.74,1,.74])
      b.face([last[j],next[i],next[j]],c,tint,'rock',[.74,1,1])
    }
    last=next
  }
  b.face(last.reverse(),green?'#84934f':hue,1.13,'rock')
}
export function canyon(k,d){
  const b=brush(k), r=rng(d.profile+'/ravine')
  const pile=(x,z,w,deep,y,grass=false,base=-31)=>crag(b,x,z,r,w,deep,base,y,grass)
  // A ring of distant ridges frames the water when the visitor turns around.
  for(let i=0;i<51;i++){
    const a=i*tau/51
    crag(b,Math.cos(a)*328,30+Math.sin(a)*328,r,53,52,-42,r.range(38,144),false,true)
  }
  for(let i=0;i<35;i++){
    const x=-220+i*13
    const y=r.range(27,97)+(x>76?21:0)
    pile(x,-105-r()*38,26,27,y)
    pile(x,186+r()*42,28,31,r.range(13,39))
  }
  // The high, stepped cut behind the foundry and the crags flanking
  // the falls make a deep silhouette without screening the street.
  for(let x=-165;x<158;x+=9){
    const h=24+14*Math.cos(x/23)+r.range(3,24)
    pile(x,-72,13,13,h,true)
    if(x> -70&&x<95)pile(x,-63,7,6,r.range(12,24),true)
    if(r()<.63)cedar(k,x,h-2,-72,r.range(9,23),r)
  }
  b.box(3,-28,-70,180,48,29,'#655862')
  b.box(-96,-28,0,59,33,39,'#68535a')
  for(let i=0;i<13;i++){
    const x=r.range(-115,-78),z=r.range(-10,10),h=r.range(8,22)
    pile(x,z,8,7,h,true,2)
    if(i%2===0)cedar(k,x,h-1,z,r.range(9,19),r)
  }
  for(let i=0;i<16;i++){
    const z=-67+i*8,h=r.range(24,60)
    if(z<30)pile(105,z,16,10,h,true)
    else pile(102,z+27,9,6,15,true)
    if(i%2===0&&z<30)cedar(k,105,h-4,z,15,r)
    pile(-153,z,13,13,r.range(12,38),true)
  }
  for(let i=0;i<21;i++){
    const x=-165+i*16
    pile(x,148,17,13,r.range(4,19),true)
    if(i%2===1)cedar(k,x,8,145,r.range(11,18),r)
  }
  for(const s of [-1,1]){
    for(let i=0;i<10;i++){
      const x=s*r.range(111,142),z=r.range(92,140)
      pile(x,z,12,14,r.range(9,30),true)
    }
  }
  // The fall is cut into the upstream wall. Keep the interval clear for
  // the sheet of water at x=121, with spill shadows visible on both jambs.
  b.box(152,-30,46,55,88,183,'#665762')
  for(const z of [16,25,79,90])pile(104,z,9,9,z===16?38:17,true)
  for(let i=0;i<26;i++){
    const x=r.range(96,116),z=r.range(32,70)
    pile(x,z,6,6,r.range(-24,-18))
  }
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){
      const z=51+s*(22+i*10)
      pile(125,z,14,9,r.range(60,102),true)
    }
    for(let i=0;i<6;i++){
      const x=s*(105+i*20)
      pile(x,84,9,8,r.range(-1,16),true)
      if(x< -130||x>135)pile(x<0?Math.min(-157,x):x,16,14,13,r.range(2,27),true)
    }
  }
  // Ledges appear on the water side only. Never sprinkle props on a path.
  for(let i=0;i<33;i++){
    const x=r.range(-91,91),south=r()<.46
    const z=south?along(d.bank,x)-1:32
    const h=south&&x>d.split?10:0
    if(Math.abs(x+60)<11||Math.abs(x-70)<11||(!south&&Math.abs(x+37)<17))continue
    pile(x,z,5.8,4.1,r.range(-22,h-4),true)
  }
  // Close the exposed retaining edges without running soil through a room.
  for(const [x,z,u,v,y] of [[82,-55,82,30,20],[-66,-55,-66,-28,21],
    [-92,83,-92,128,8],[92,74,92,128,21],[-40,114,40,114,11]]){
    b.box((x+u)/2,-29,(z+v)/2,Math.max(.42,u-x),y+29,Math.max(.42,v-z),'#78626a')
  }
  for(let x=-88;x<92;x+=12){
    const h=x< -40?0:10
    pile(x,136,8,5.3,h+3,true)
    if(r()<.75)cedar(k,x,h,136,r.range(8,14),r)
  }
}
export function cascade(k,d){
  const b=brush(k), r=rng('quench-cut/flow'), y=d.water
  b.face([[-349,y,186],[124,y,186],[124,y,-102],[-349,y,-102]],'#227785',1,'water')
  // Long translucent-looking strata, cut into the flow instead of
  // ellipses. Each batch can animate without per-frame allocations.
  for(let n=0;n<490;n++){
    const x=r.range(-172,111), z=r.range(23,88), w=r.range(2,19), v=r.range(.09,.83)
    const t=y+.025+n*.00044
    b.face([[x-w,t,z],[x,t,z+v],[x+w*.34,t,z],[x,t,z-v*.21]],
      r.pick(['#409ba2','#398e9b','#266876','#238891','#75bdba']),1,'current')
  }
  for(let i=0;i<28;i++){
    const z=36+i*1.06,x=121-r()*1.3
    b.face([[x,59,z],[135,59,z],[135,59,z+1.12],[x,59,z+1.12]],'#95d5de',1,'water')
    b.face([[x,59,z],[x,59,z+1.12],[x-1.5,1,z+1.13],[x-1.5,1,z]],'#9bdbe1',r.range(.72,1.1),'water')
    b.face([[x-1.5,1,z],[x-1.5,1,z+1.12],[x-6,y,z+1.22],[x-6,y,z]],'#cfece7',r.range(.7,1.1),'water')
    for(let j=0;j<9;j++){
      const h=r.range(1,57),l=r.range(1,7)
      b.face([[x-2,h,z],[x-2,h,z+.28],[x-2.23,h-l,z+.1]],'#e9faf5',1,'ribbon')
    }
  }
  for(let i=0;i<99;i++){
    const x=r.range(106,119),z=r.range(33,69),w=r.range(.4,3.8)
    b.face([[x-w,y,z],[x,y+w*1.17,z-w],[x+w,y,z],[x,y+.4,z+w]],'#ddf4ee',r.range(.78,1.18),'spume')
  }
  for(const south of [false,true])for(let i=0;i<250;i++){
    const x=r.range(-91,91),z=south?along(d.bank,x)-r.range(.2,2.75):30+r.range(.2,3.1)
    const w=r.range(.22,2.6)
    b.face([[x-w,y+.34,z],[x,y+.48,z+.44],[x+w,y+.34,z]],'#b3e2d9',1,'spume')
  }
}

export function update(group,seconds,weather){
  const t=seconds*(weather==='rain'?1.44:1)
  for(const mesh of group.children){
    if(mesh.name==='current')mesh.position.x=6*Math.sin(-t*.68)
    if(mesh.name==='ribbon')mesh.position.y=-(t*14%6)
    if(mesh.name==='hammer mill')mesh.rotation.z=-t*.26
    if(mesh.name==='spume')mesh.position.y=Math.sin(t*3)*.11
  }
}
