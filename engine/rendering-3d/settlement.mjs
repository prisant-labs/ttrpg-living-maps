import { Frame, pen } from './kit.mjs'
import { streets } from './streets.mjs'
import { terrain } from '../geography/terrain.mjs'

const oak='#583628',gold='#f0b247',jade='#1e7969',pale='#ffebb7',iron='#423944'
const {PI,sin,cos}=Math
const polar=(a,r,y)=>[sin(a)*r,y,cos(a)*r]

function aerie(k,F) {
  const {vase,line,box,face}=pen(k,F)
  vase(0,-30,0,6.4,2.3,88,oak,10)
  for(let i=0;i<12;i++) {
    const a=i*PI/6
    const end=polar(a,14,56+i%3*4)
    line([0,18,0],end,1.7,oak)
    line(polar(a,2,14),polar(a,11.4,26),.67,gold)
    const [x,y,z]=end
    vase(x,y-5,z,7,11,6,'#32795a',7)
    vase(x,y+1,z,11,3,8,i%2?'#6c9b3d':'#86af4f',7)
    line([x,y-4,z],[x,y-12-i%5,z],.13,'#396335')
  }
  vase(0,25,0,10.7,12,1.7,oak,16)
  vase(0,26.7,0,12,12,.5,gold,16)
  vase(0,27.2,0,8,8,10,'#f4ca87',16)
  for(let i=0;i<16;i++){
    const a=i*PI/8
    line(polar(a,8,27),polar(a,8,38),.34,oak)
    line(polar(a,11.8,27),polar(a,11.8,30),.24,gold)
    line(polar(a,11.8,30),polar(a+PI/8,11.8,30),.19,gold)
    face([polar(a+.05,8.1,29),polar(a+.2,8.1,35.6),polar(a+.35,8.1,29)],'#ffd775',1.6,'glow')
    line(polar(a,11,36),polar(a,3,45),.21,gold)
  }
  vase(0,36,0,11,3,9,jade,16)
  vase(0,45,0,3,0,7,gold,16)
  for(const side of [-1,1])box(side*8,27,0,1.3,8,1.4,oak)
}

function bastion(k,F) {
  const {box,line,vase,face}=pen(k,F)
  const stone='#655564', copper='#c57132'
  box(0,-32,0,16,75,16,stone)
  for(const s of [-1,1]) {
    box(s*7,-23,8,3,72,3,iron)
    box(s*7,48,8,3.4,.62,3.5,copper)
    for(let i=0;i<9;i++)box(s*7,i*5,8,3.4,.4,3.4,'#98766c')
    line([s*6,29,9],[0,36,9],.97,copper)
    box(s*6,43,-6,3,6,3,iron)
  }
  for(let h=3;h<42;h+=11) {
    box(0,h,8.2,6,8,.3,iron)
    for(let i=-1;i<=1;i++) {
      const x=i*1.55
      face([[x-.43,h+.9,8.4],[x-.43,h+6,8.4],[x+.43,h+6,8.4],[x+.43,h+.9,8.4]],'#ff7b22',1.7,'glow')
    }
  }
  for(let j=0;j<4;j++)box(0,39+j*1.42,0,16+j,1,16+j,j%2?stone:copper)
  vase(0,44,0,8,5,5,iron,8)
  vase(0,49,0,5,5.7,1.5,copper,8)
  vase(0,50.5,0,4,2,4.2,'#ed5915',7)
  vase(0,51,0,2.6,0,7.5,gold,6)
}

function pier(k,F,s,clear=false) {
  const {box,vase,line}=pen(k,F)
  for(let i=-9;i<=9;i++)box(4*s,-.65,i*1.4,15,.63,1.31,i%2?'#936141':'#aa754e')
  for(const z of [-13,-5,5,13])for(const x of [-3*s,10*s]){
    vase(x,-7,z,.54,.44,9,oak,8)
    vase(x,1.43,z,.52,.52,.27,gold,8)
  }
  const v=clear?-6:0
  box(0,0,v,1.24,15,1.24,oak)
  line([0,13,v],[-8*s,16,v],.9,oak)
  line([0,7,v],[-7*s,15.6,v],.72,oak)
  line([-8*s,16,v],[-8*s,7,v],.1,iron)
  box(-8*s,4.5,v,2.35,2.5,2.4,'#b47632')
  for(let i=0;i<6;i++)box((4+i%2*2.5)*s,0,-10+Math.floor(i/2)*2.4,2.25,2.4,2.24,'#b9804f')
}

function boat(k,F,s) {
  const {box,vase,face,line}=pen(k,F)
  const width=t=>5.15*(1-.93*Math.pow(Math.abs(t),2.4))
  for(let j=0;j<20;j++){
    const a=j/10-1,b=a+.1
    const point=(t,q,y)=>[width(t)*q*(.88+.035*y),y,t*16]
    for(const q of [-1,1]){
      face([point(a,q,-1),point(a,q,4),point(b,q,4),point(b,q,-1)],'#743622')
      line(point(a,q,4),point(b,q,4),.33,gold)
    }
    face([point(a,-1,3.52),point(a,1,3.52),point(b,1,3.52),point(b,-1,3.52)],'#ba7c4b')
  }
  vase(0,2,0,.47,.21,33,oak,7)
  box(0,3.53,8,5.6,3.5,6.3,'#a45433')
  const point=(t,v)=>[(t-.5)*(19-v*7),9+21*v+1.3*Math.abs(t-.5),
    s*(3.6*sin(t*PI)*sin(.3+v*2.4)+1-t*3)]
  for(let i=0;i<16;i++)for(let j=0;j<7;j++){
    const t=i/16,v=j/7
    face([point(t,v),point(t+1/16,v),point(t+1/16,v+1/7),point(t,v+1/7)],i%5===1?'#b9402c':pale)
  }
  for(const t of [0,1]){
    line(point(t,0),[0,3.6,(t-.5)*26],.1,oak)
    line(point(t,1),[0,3.6,(t-.5)*19],.09,oak)
    line(point(0,t),point(1,t),.23,oak)
  }
  face([[0,35,0],[0,32,0],[6*s,34,0]],'#be312d')
}

// A high crossing links the crowns or parapets above the navigable gorge.
// Its walkway is distant scenery. The near bridge is the traversable route.
function gallery(k,w){
  const {line,box}=pen(k,new Frame(0,0,0))
  const [a,b]=w.features
  const forest=w.kind==='canopy', drop=forest?7:0
  const height=f=>terrain(w,...f.at)+(forest?27:44)
  const point=(t,j,h)=>[a.at[0]*(1-t)+b.at[0]*t,
    height(a)*(1-t)+height(b)*t+h-drop*sin(t*PI),a.at[1]+j]
  for(let i=0;i<32;i++){
    const u=i/32,v=(i+1)/32
    const [x,y,z]=point((u+v)/2,0,0)
    box(x,y-(forest?.44:2),z,(b.at[0]-a.at[0])/32+.03,forest?.6:2,5,forest?oak:iron)
    for(const j of [-2.2,2.2]){
      line(point(u,j,3),point(v,j,3),.23,gold)
      line(point(u,j,0),point(u,j,3),.16,forest?oak:'#b16531')
      if(!forest)line(point(u,j,-2-8*Math.pow(2*u-1,2)),point(u,j,0),1.7,'#6b5966')
    }
  }
}

export function settlement(k,w) {
  streets(k,w)
  for(const f of w.features){
    const [x,z]=f.at
    const frame=new Frame(x,terrain(w,x,z),z)
    if(f.kind==='nest')aerie(k,frame)
    if(f.kind==='tower')bastion(k,frame)
    if(f.kind==='wharf'){
      const dock=w.transit?.docks?.find(d=>d.side===f.side)
      pier(k,new Frame(x,dock?.y??2.4,z),f.side,!!dock)
    }
    if(f.kind==='sloop')boat(k,new Frame(x,w.river.water,z,.2*f.side),f.side)
  }
  if(w.kind!=='port'&&!w.transit)gallery(k,w)
}
