import {Frame,pen,tone} from '../../rendering-3d/kit.mjs'
import {rng,mix} from '../../generation/random.mjs'
import {along,grade} from './survey.mjs'

const rock='#665661', granite='#98847a',cap='#c5a47d', oak='#573634',ink='#34303e',brass='#d59747'
export const world=new Frame(0,0,0)
export function brush(k,F=world,name='stone'){
  const {line,face,box}=pen(k,F)
  const vase=(x,y,z,r,s,h,n,c,m=1)=>k.drum(name,F,[x,y,z],r,s,h,n,tone(c,m))
  const poly=(pts,c,m=1)=>face(pts,c,m,name,[.84,.91,1,1])
  function timber(a,b,w,c,h=w){
    const up=Math.abs(a[2]-b[2])>Math.abs(a[0]-b[0])?[1,0,0]:[0,0,1]
    k.beam(name,F,a,b,w,h,tone(c),up)
  }
  return {line,face,box,vase,poly,timber}
}
function slab(b,p){
  const {x,z,u,v,y,end,kind}=p
  const h=(a,c)=>grade(p,a,c)
  const deck=kind==='span'||kind==='bridge'
  const c=deck?oak:kind==='foundation'?granite:kind==='ramp'?'#b59983':'#baa68c'
  const pts=[[x,h(x,v),v],[u,h(u,v),v],[u,h(u,z),z],[x,h(x,z),z]]
  const base=pts.map(([a,y,c])=>[a,deck?y-.94:-26,c])
  if(kind!=='steps')b.poly(pts,c)
  if(deck)b.poly([...base].reverse(),ink)
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    if(kind!=='steps'||(p.axis==='x'?i%2===0:i%2===1))b.poly([base[i],base[j],pts[j],pts[i]],deck?oak:rock)
  }
  if(kind==='steps'){
    const across=p.axis==='x', n=16
    for(let i=0;i<n;i++){
      const a=across?x+i*(u-x)/n:x,c=across?z:z+i*(v-z)/n
      const w=across?(u-x)/n:u-x,d=across?v-z:(v-z)/n
      const top=mix(y,end,(i+.5)/n)
      b.box(a+w/2,-.3,c+d/2,w,top+.32,d,granite)
      b.box(a+w/2,top-.12,c+d/2,w+.05,.15,d+.05,i%4===0?'#f1c888':cap)
    }
  }
}

// Dressed stone, with staggered joints. A wall grows downward from the
// cap, so the same treatment works at a quay and along a short terrace.
function masonry(k,x,z,u,v,top,base){
  const length=Math.hypot(u-x,v-z)
  if(length<.1)return
  const p=brush(k,new Frame(x,top,z,Math.atan2(v-z,u-x))),r=rng([x,z,u,v])
  for(let row=0;row<Math.min(9,Math.ceil((top-base)/2));row++){
    let a=0
    while(a<length){
      let w=Math.min(r.range(3.4,6.8),length-a)
      if(length-a-w<1.8)w=length-a
      const y=-2*row-2
      p.box(a+w/2,y,.01,w-.055,1.93,row>3?.24:.32,row<2?'#9e8674':'#827070',r.range(.76,1.12))
      a+=w
    }
  }
  p.box(length/2,-.48,0,length,.48,.53,cap)
}
function railing(k,e){
  const {x,z,u,v,y,end}=e
  if(e.style==='wall')return
  const L=Math.hypot(u-x,v-z),n=Math.max(1,Math.ceil(L/7))
  const {box,timber,vase}=brush(k,new Frame(x,y,z,Math.atan2(v-z,u-x)))
  for(let i=0;i<=n;i++){
    const a=i*L/n,h=(end-y)*i/n,lamp=i===0&&L>26
    box(a,h-.2,0,.39,lamp?6.6:3.36,.39,oak)
    box(a,h-.12,0,.61,.56,.61,ink)
    box(a,h+2.85,0,.54,.36,.54,brass)
    if(lamp){
      box(a,h+5.56,0,.96,.3,.96,ink)
      box(a,h+5.84,0,.76,1.1,.76,'#ffce72',1.4)
      vase(a,h+6.9,0,.94,.18,.7,4,'#28776c')
      vase(a,h+7.4,0,.15,.03,.56,6,brass)
    }
    if(i<n){
      const t=(i+1)*L/n,q=(end-y)*(i+1)/n
      if(L/n>3)timber([a,h+.48,0],[t,q+2.54,0],.13,oak)
    }
  }
  for(const h of [.6,2.7])timber([0,h,0],[L,end-y+h,0],.22,oak,.32)
}
function viaduct(k,p){
  const {x,z,u,v,y}=p,w=u-x,mid=(x+u)/2
  const b=brush(k), r=rng(p.id)
  for(let i=z;i<v-.1;i+=1.22){
    const end=Math.min(v,i+1.22)
    b.box(mid,y-.17,(i+end)/2,w+.17,.19,end-i-.055,'#ae7051',r.range(.76,1.1))
    for(const side of [-1,1])b.box(mid+side*(w/2-.8),y+.012,(i+end)/2,.16,.04,.16,ink)
  }
  // Above the street the soffit is flat and all braces stop before the road.
  // The haunches over the river are stone, with bronze ribs between them.
  const start=30,end=v,run=end-start
  for(const side of [-1,1]){
    const a=mid+side*(w/2-.6)
    b.box(a,y-1.33,(z+v)/2,.52,.57,v-z,oak)
    if(y>0){
      for(const f of [-10,11]){
        b.box(a,0,f,.91,9.3,.91,oak)
        b.box(a,0,f,1.56,1.5,1.56,granite)
        b.box(a,7.9,f,1.36,.43,1.36,brass)
      }
    }
    for(let i=0;i<12;i++){
      const curve=t=>[a,y-1.5-13*(2*t-1)**2,start+t*run]
      const l=curve(i/12),q=curve((i+1)/12)
      b.timber(l,q,1.2,granite,1.65)
      b.timber([l[0]+side*.65,l[1],l[2]],[q[0]+side*.65,q[1],q[2]],.18,brass,.31)
      if(i%2===1)b.box(a,l[1],l[2],.6,y-1.1-l[1],.67,oak)
    }
  }
}

function pavers(k,d){
  const r=rng(d.profile+'/cobbles')
  for(const road of d.roads){
    const {points,width,id}=road
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i]
      if(id==='kiln'&&x===d.split-10)continue
      const y=id==='kiln'?x<d.split?0:10:road.y
      const length=Math.hypot(u-x,v-z)
      const b=brush(k,new Frame(x,y,z,Math.atan2(v-z,u-x)))
      const offset=.018+.003*d.roads.indexOf(road)
      const rows=Math.ceil(width/2.45),h=width/rows
      for(let j=0;j<rows;j++){
        let a=0
        while(a<length){
          const w=Math.min(length-a,r.range(2.2,5))
          const t=j*h-width/2
          if(w>.1)b.poly([[a,offset,t+h-.06],[a+w-.06,offset,t+h-.06],
            [a+w-.06,offset,t],[a,offset,t]],'#e1c4a0',r.range(.84,1.09))
          a+=w
        }
      }
      for(const side of [-1,1])b.box(length/2,offset,width/2*side,length,.04,.21,'#a77754')
    }
  }
}
export function stonework(k,d){
  const b=brush(k)
  for(const p of d.pads){
    if(p.kind==='quay')continue
    slab(b,p)
    if(p.kind==='span'||p.kind==='bridge')viaduct(k,p)
  }
  // Curved quay, split at the stair retaining wall.
  const stair=d.flights.find(p=>p.id==='kiln-stair')
  const cuts=[...d.bank.map(p=>p[0]),d.split].sort((a,b)=>a-b)
  for(let i=1;i<cuts.length;i++){
    const x=cuts[i-1],u=cuts[i],z=along(d.bank,x),v=along(d.bank,u)
    const y=x<d.split?0:10
    const step=x===d.split
    const end=step?stair.z:114
    b.poly([[x,y,end],[u,y,end],[u,y,v],[x,y,z]],'#bba18c')
    if(step)b.poly([[x,y,114],[u,y,114],[u,y,stair.v],[x,y,stair.v]],'#bba18c')
    b.poly([[u,-28,v],[x,-28,z],[x,y,z],[u,y,v]],rock)
    masonry(k,u,v,x,z,y,-26)
  }
  const j=d.split
  for(const [a,c] of [[along(d.bank,j),stair.z],[stair.v,114]])
    b.poly([[j,-26,c],[j,-26,a],[j,10,a],[j,10,c]],rock)
  // The stair replaces a strip of the upper quay. The neighbouring stone
  // face stops at each cheek so no triangles bridge the open stair well.
  for(const [x,z,u,v,y] of [[-66,30,82,30,0],[-66,-14,-18,-14,10],[18,-14,82,-14,10],
    [30,4,54,4,10],[30,-14,30,4,10],[54,4,54,-14,10],[-66,20,-126,20,0],[-66,-20,-126,-20,5]]){
    masonry(k,x,z,u,v,y,y===0?-25:0)
  }
  b.box(0,-25,116,80,35.4,4,rock)
  for(const e of d.edges)railing(k,e)
  pavers(k,d)
  const {x,z}=d.handle
  function tile(t,r){return [x+r*Math.cos(t*Math.PI/6),10.095,z+r*Math.sin(t*Math.PI/6)]}
  for(let i=0;i<12;i++){
    for(const [a,c,color] of [[0,3.1,granite],[3.1,3.45,brass],[3.45,5,i%2?'#e8c089':'#206761'],[5,5.22,oak]]){
      const pts=[tile(i,a),tile(i+1,a),tile(i+1,c),tile(i,c)]
      if(!a)pts.shift()
      b.face(pts,color)
    }
  }
  // Break up the returning ramp with dressed stone and bonded buttresses.
  masonry(k,-40,118,40,118,10.4,0)
  for(let a=-38;a<=38;a+=7)b.box(a,0,117.75,.77,10.35,1.24,'#aa866a')
  for(let i=0;i<10;i++){
    const x=-123+6*i
    b.box(x,-23,28.52,1.9,23+(-x-66)/12,1.5,rock)
    b.box(x,(-x-66)/12-1.4,28.5,2.55,.73,1.98,cap)
    b.timber([x,-6,29],[x+2.8,(-x-66)/12-1,29],.55,oak)
  }
  // Fill the retaining breast cut into the east cliff. The supporting
  // piers are behind the wall line at the end of the lower street.
  for(const z of [-8,1,10,19,28]){
    b.box(82,0,z,1.15,16,1.04,granite)
    b.box(82,12.47,z,1.67,.48,1.31,cap)
  }
  for(const z of [-4,5,14,23])for(let i=0;i<9;i++){
    const a=t=>[81.55,8+4*Math.sin(t*Math.PI/9),z+4*Math.cos(t*Math.PI/9)]
    b.timber(a(i),a(i+1),.74,cap,.88)
  }
}
