import {rng} from '../generation/random.mjs'

const cream=0xffe6ba, stone=0xa49285, slate=0x444453, oak=0x603528, pitch=0x362036
const gold=0xffbd52, deep=0x174655, glow=0xffbe4e
const paint={verdigris:0x248b84,clay:0xc54528,slate:0x456080}
const floor=3.35

// A shared eave line anchors three different silhouettes. The raised corners,
// lapped panels and stitched ridges retain the terraced port's roof construction.
function crown(g,site,h,random) {
  const {use,box,beam,face,lathe,tint}=g
  const w=site.w/2+.42,d=site.d/2+.42
  const leaf=site.culture==='elven', step=site.culture==='dwarven'
  const color=tint(paint[site.roof]??paint.slate,random.range(.81,1.11))
  const rise=Math.min(6,Math.min(w,d)*(leaf ? 1.17:step ? .55 : .85))
  use()
  box(deep,0,h+.1,0,w*2,.22,d*2)
  box(gold,0,h+.24,0,w*2+.02,.06,d*2+.02)
  use('roof')
  if(step) {
    for(let i=0;i<4;i++) {
      const y=h+.26+i*rise/4
      const W=w*2*(1-i*.145),D=d*2*(1-i*.18)
      box(tint(color,1-i*.065),0,y+rise/8,0,W,rise/4,D,W*.92,D*.9)
      box(i===3?gold:slate,0,y+.05,0,W+.04,.11,D+.04)
    }
    for(const s of [-1,1])for(const t of [-1,1]){
      box(stone,s*(w-.59),h+.68,t*(d-.59),.76,1.12,.76,.53,.53)
      box(gold,s*(w-.59),h+1.21,t*(d-.59),.71,.14,.71)
    }
    for (const s of [-1,1]) {
      const x=s*w*.26
      box(slate,x,h+rise+.62,0,.95,1,.98)
      box(stone,x,h+rise+1.1,0,1.18,.24,1.18)
    }
    return
  }
  if(leaf) {
    const ridge=w*(random()>.55?.53:.17)
    function surface(t,k,r,lift=0) {
      const W=w+(ridge-w)*t,D=d+(.12-d)*t
      const x=[-W,W,W,-W],z=[D,D,-D,-D],j=(k+1)%4
      const y=h+.27+rise*(.39*t+.61*t*t)+.5*(1-t)**5*(2*r-1)**4+lift
      return [x[k]*(1-r)+x[j]*r,y,z[k]*(1-r)+z[j]*r]
    }
    for(let k=0;k<4;k++)for(let j=0;j<6;j++){
      const a=j/6,b=(j+1)/6
      for(let i=0;i<6;i++){
        const r=i/6,s=(i+1)/6
        const A=surface(a,k,r,.04),B=surface(a,k,s,.04)
        face(tint(color,.77+.19*j/6+random()*.22),A,B,surface(b,k,s),surface(b,k,r))
        face(tint(color,.52),surface(a,k,r,j?-.01:-.52),surface(a,k,s,j?-.01:-.52),B,A)
      }
      beam(tint(color,1.4),surface(a,k,0,.04),surface(b,k,0,.04),.14)
    }
    box(deep,0,h+rise+.33,0,ridge*2+.5,.25,.49)
    for(const sign of [-1,1]){
      lathe(gold,sign*ridge,h+rise+.45,0,.18,0,1.25,6)
      for(const t of [-1,1])lathe(gold,w*sign,h+.69,d*t,.12,0,.64,6)
    }
    return
  }
  // Rounded cap, double brass hoops and a turret.
  function at(t,z){return [Math.sin(t)*w,h+.26+rise*Math.cos(t),z]}
  for(let i=0;i<12;i++) {
    const a=(i/12-.5)*Math.PI,b=((i+1)/12-.5)*Math.PI
    face(tint(color,random.range(.76,1.1)),at(a,d),at(b,d),at(b,-d),at(a,-d))
    for(const s of [-1,1]){
      face(tint(oak,1.35),[0,h+.25,s*d],at(a,s*d),at(b,s*d))
      beam(gold,at(a,s*d),at(b,s*d),.12)
      beam(deep,at(a,s*d*.55),at(b,s*d*.55),.12)
    }
  }
  const x=w*.34,y=h+rise
  lathe(oak,x,y-.5,0,.86,.72,1.54)
  lathe(gold,x,y+1,0,.92,.92,.13)
  lathe(color,x,y+1.11,0,1.1,.14,1.33)
  lathe(gold,x,y+2.42,0,.13,0,.73)
}

function facade(g,width,levels,opening,style,random){
  const {box,beam,use,tint}=g
  const block=style==='dwarven',trim=block?slate:oak
  const finish=block ? 0xb6a794 : style==='elven'?cream:0xe2a263
  const h=levels*floor
  use()
  if(opening) {
    const gap=Math.min(2.55,width*.64)
    for(const s of [-1,1]){
      box(finish,s*(width+gap)/4,h/2,-.16,(width-gap)/2,h,.32)
      box(trim,s*(gap/2+.105),1.55,.035,.24,3.1,.33)
      box(gold,s*(gap/2+.105),2.72,.055,.29,.13,.4)
      box(stone,s*(gap/2+.105),.32,.04,.37,.64,.4)
      box(deep,s*(gap/2+.28),2.44,.52,.29,.74,.29)
      beam(oak,[s*(gap/2+.28),2.89,0],[s*(gap/2+.28),2.89,.66],.11)
      use('glass')
      box(glow,s*(gap/2+.28),2.44,.52,.31,.52,.31)
      use()
    }
    box(finish,0,(h+2.9)/2,-.16,gap,h-2.9,.32)
    box(trim,0,3,.05,gap+.75,.27,.5)
    box(gold,0,3.16,.06,gap+.95,.09,.51)
  }else box(finish,0,h/2,-.16,width,h,.32)
  const bays=Math.max(1,Math.floor(width/2.47))
  for(let j=0;j<levels;j++){
    const y=j*floor
    if(j)box(trim,0,y,.055,width+.19,.22,.27)
    for(const sign of [-1,1]){
      box(trim,sign*(width/2-.09),y+floor/2,0,.25,floor,.32)
      box(stone,sign*(width/2-.09),y+.42,.02,.34,.84,.42)
    }
    for(let k=0;k<bays;k++){
      const x=width*((k+.5)/bays-.5)
      if(opening&&!j&&Math.abs(x)<2.25)continue
      const w=Math.min(width*.43,block?1.15:.95)
      box(trim,x,y+1.82,.045,w+.3,1.66,.22)
      use(random()<.6?'glass':'stone')
      box(random()<.88?0xffc574:0xff9552,x,y+1.82,.17,w,1.39,.05)
      use()
      box(trim,x,y+1.82,.218,.075,1.43,.05)
      box(trim,x,y+2.04,.218,w,.078,.05)
      box(block?stone:deep,x,y+.95,.19,w+.57,.16,.44)
      if(!block)for(const t of [-1,1])
        beam(oak,[x+t*.72,y+2.53,.08],[x,y+2.97,.08],.13)
    }
  }
}

// The open wall keeps its walking axis. Closed walls get a recessed fireplace,
// with carved panels, brass torch brackets, banners and filled bookcases.
function alcove(g,width,open,style,random){
  const {box,beam,face,lathe,use,tint}=g
  const wood=style==='dwarven'?0x473635:0x71391e
  const dye={elven:0x1e6257,dwarven:0x8c1f27,gnomish:0x264b70}[style]
  const bands=Math.min(10,Math.floor(width/2.45))
  use()
  for(let i=0;i<bands;i++){
    const x=((i+.5)/bands-.5)*width,w=width/bands-.1
    if(Math.abs(x)<2)continue
    box(wood,x,.63,-.385,w,1.25,.15)
    box(tint(wood,.73),x,.63,-.475,w-.28,.92,.05)
    box(gold,x,1.23,-.49,w,.04,.09)
    if(i%2){
      box(dye,x,2.29,-.39,1.33,1.83,.14)
      face(dye,[x-.66,1.38,-.46],[x+.66,1.38,-.46],[x,.97,-.46])
      box(gold,x,3.22,-.49,1.57,.074,.11)
      for(const s of [-1,1]){
        box(gold,x+s*.6,2.29,-.465,.035,1.82,.05)
        beam(gold,[x,2.92,-.48],[x+s*.36,2.24,-.48],.07)
        beam(gold,[x,1.54,-.48],[x+s*.36,2.24,-.48],.07)
      }
      lathe(gold,x,2.13,-.49,.12,.12,.22,6)
    }else{
      box(pitch,x,2.28,-.38,1.68,1.95,.09)
      for(let j=0;j<3;j++){
        const y=1.38+j*.56
        box(wood,x,y,-.55,1.75,.085,.51)
        for(let k=-3;k<=3;k++){
          const h=random.range(.19,.43),X=x+k*.21
          box(random.pick([0x29525c,0x893423,0xa17f3d,0x4b2834]),X,y+.05+h/2,-.57,.19,h,.31)
          box(gold,X,y+.14,-.73,.16,.035,.04)
        }
      }
    }
  }
  box(wood,0,3.25,-.47,width,.22,.35)
  for(const s of [-1,1]){
    const x=s*1.74
    box(deep,x,1.67,-.49,.26,3.34,.37)
    box(gold,x,2.76,-.5,.32,.11,.4)
    beam(wood,[x,2.52,-.47],[x+s*.77,3.22,-.47],.17)
    box(gold,x,2.1,-.72,.18,.12,.47)
    lathe(wood,x,2.11,-.87,.16,.27,.16,6)
    use('glass')
    lathe(glow,x,2.27,-.87,.15,.035,.47,7)
    use()
  }
  if(open)return
  box(stone,0,1.67,-.64,2.82,3.34,.6,2.19,.54)
  box(wood,0,1.79,-.97,3.21,.26,.68)
  box(pitch,0,.88,-.965,2.31,1.56,.18)
  box(slate,0,.145,-1.12,3,.29,1.15)
  for(const s of [-1,1])for(let j=0;j<4;j++)
    box(tint(stone,random.range(.62,1)),s*1.19,.47+j*.34,-1.02,.46,.327,.49)
  for(let i=-3;i<=3;i++){
    const x=i*.23
    lathe(wood,x,.31,-1.31,.18,.11,.22)
    use('glass')
    lathe(i%2?0xff5b0b:0xffac19,x,.47,-1.23,.21,.008,random.range(.36,.98),6)
    lathe(0xffef75,x,.47,-1.35,.11,0,.26,7)
    use()
  }
  box(gold,0,2.54,-.97,1.53,1.2,.11)
  box(dye,0,2.54,-1.04,1.39,1.09,.09)
  for(const s of [-1,1]){
    beam(gold,[.45*s,2.12,-1.11],[-.45*s,2.97,-1.11],.12)
    lathe(gold,s*.98,1.93,-1.05,.14,.067,.21)
    use('glass')
    lathe(glow,s*.98,2.14,-1.05,.07,0,.23)
    use()
  }
}

// Keep the middle of each open room empty. Furnish only corners so every
// center-to-door segment remains usable in a room with multiple entrances.
function furnish(g,site) {
  const {box,lathe,use}=g,x=site.w*.31,z=site.d*.31
  use()
  const boards=Math.min(90,Math.ceil(site.w/.41))
  box(oak,0,3.55,0,site.w,.2,site.d)
  for(const s of [-1,1]){
    box(deep,0,3.34,s*site.d*.23,site.w,.32,.33)
    box(oak,s*site.w*.24,3.39,0,.28,.2,site.d)
  }
  for(let i=0;i<boards;i++)
    box(i%3===0?0x8d5433:0xab7045,site.w*((i+.5)/boards-.5),-.046,0,site.w/boards-.014,.1,site.d)
  box(0x9e2735,0,.02,0,site.w*.54,.028,site.d*.44)
  for(const sign of [-1,1]){
    box(gold,sign*site.w*.25,.036,0,.065,.01,site.d*.44)
    box(gold,0,.036,sign*site.d*.196,site.w*.54,.01,.065)
  }
  if(Math.min(site.w,site.d)>5){
    for(const s of [-1,1]){
      lathe(oak,x*s,0,z,.56,.23,.77)
      lathe(0xc58c52,x*s,.77,z,.96,.96,.13,12)
      lathe(gold,x*s,.9,z,.17,.09,.36)
      lathe(stone,x*s-.51,.9,z,.13,.16,.21)
      for(const t of [-1,1]){
        lathe(oak,s*x,0,-z+t*.59,.48,.48,1.2,10)
        for(const y of [.12,.87])lathe(slate,s*x,y,-z+t*.59,.49,.49,.12,10)
      }
    }
  }
  lathe(deep,0,2.73,0,1.04,1.04,.14,12)
  lathe(gold,0,2.87,0,.77,.08,.43)
  use('glass')
  for(let i=0;i<8;i++)lathe(glow,.86*Math.cos(i*Math.PI/4),2.53,.86*Math.sin(i*Math.PI/4),.1,.13,.31,6)
}

export function buildings(g,world,bottom){
  const nodes=new Map(world.nodes.map(n=>[n.id,n]))
  for(const site of world.sites) {
    const {x,y,z,w,d,floors,angle=0}=site
    const random=rng(site.id),theta=-angle*Math.PI/180
    g.frame(x,y,z,theta)
    g.use()
    g.box(stone,0,(bottom-y)/2-.02,0,w,y-bottom,d)
    g.box(slate,0,-.16,0,w+.15,.29,d+.15)
    for(let side=0;side<4;side++){
      const a=theta+Math.PI*side/2
      const half=(side%2?w:d)/2
      const X=x+Math.sin(a)*half,Z=z+Math.cos(a)*half
      const open=site.doors.some(id=>{
        const node=nodes.get(id)
        return Math.hypot(node.x-X,node.z-Z)<.05
      })
      g.frame(X,y,Z,a)
      facade(g,side%2?d:w,floors,open,site.culture,random)
      if(site.doors.length && Math.min(w,d)>5)alcove(g,side%2?d:w,open,site.culture,random)
    }
    g.frame(x,y,z,theta)
    if(site.doors.length)furnish(g,site)
    crown(g,site,floors*floor,random)
  }
  g.frame(0,0,0)
}
