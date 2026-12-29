import { Frame, pen, tone } from './kit.mjs'
import { terrain } from '../geography/terrain.mjs'
import { rng } from '../generation/random.mjs'

const tau = 2 * Math.PI
const brass = '#edb353', oak = '#543629'
const level = new Frame(0,0,0)

function pave(k,w,points,width,layer) {
  const {face,line}=pen(k,level)
  const r=rng(points[0])
  const pigment=w.kind==='forge'?'#957a68':w.kind==='port'?'#c6a277':'#caab78'
  for(let i=1;i<points.length;i++) {
    const [x,z]=points[i-1],[u,v]=points[i]
    const a=Math.atan2(v-z,u-x),L=Math.hypot(u-x,v-z)
    const f=new Frame(x,0,z,a)
    const P=(s,t)=>{
      const [X,,Z]=f.P(s,0,t)
      return [X,terrain(w,X,Z)+(w.wave?.20:.10)+layer*.005,Z]
    }
    // Thin strips conform to the graded path. Wider lanes have a stone curb.
    const n=Math.ceil(L/(w.wave?1.5:2.6)),cols=Math.ceil(width/(w.wave?2:3.2))
    for(let j=0;j<n;j++){
      const left=j*L/n,right=(j+1)*L/n
      for(let m=0;m<cols;m++) {
        const p=-width/2+m*width/cols,q=p+width/cols
        const tile=[P(left,p),P(left,q-.021),P(right-.018,q-.021),P(right-.018,p)]
        face(tile,pigment,r.range(.81,1.16),w.wave?'paving':'wood')
      }
      if(width>=7)for(const s of [-1,1]){
        line(P(left,s*width/2),P(right,s*width/2),.26,'#77543f',r.range(.86,1.26))
      }
    }
  }
}

function cottage(k,w,b) {
  const F=new Frame(b.origin[0],b.base,b.origin[1],b.turn)
  const {face,line,box,vase,wheel}=pen(k,F)
  const r=rng(w.seed+b.id)
  const elf=b.tradition==='elven',stone=b.tradition==='dwarven'
  const a=b.w/2,d=b.d/2,h=b.h,high=h+(elf?10:stone?4:6)
  const wall=stone?r.pick(['#9a7864','#806967','#bc9470']):r.pick(['#ffdfa1','#f3c485','#edd4a6','#f4e3bb'])
  const trim=elf?'#346255':stone?'#473e48':'#653724'
  box(0,-3,0,b.w,3,b.d,'#846c5a')
  box(0,0,0,b.w,h,b.d,wall)
  for(const s of [-1,1]){
    for(const t of [-1,1])box(s*a,.0,t*d,.42,h,.42,trim)
    box(0,h-.22,s*d,b.w+.5,.45,.46,trim)
    box(s*a,h-.22,0,.48,.45,b.d,trim)
    for(let u=-d+3;u<d-1;u+=5){
      box(s*a,3.15,u,.26,3.8,2.74,trim)
      const pane=[[a+.155,3.55,u-1],[a+.155,6.58,u-1],[a+.155,6.58,u+1],[a+.155,3.55,u+1]]
      face(pane.map(([x,y,z])=>[x*s,y,z]),'#ffca72',1.4,'glow')
      box(s*(a+.21),3.5,u,.12,3.1,.12,trim)
    }
    const points=elf?[[0,high],[a*.36,h+4],[a*.74,h+.66],[a+1.2,h+.13]]:
      stone?[[0,high],[a*.5,high],[a+1,h]]:[[0,high],[a+1,h]]
    for(let j=1;j<points.length;j++){
      const [x,y]=points[j-1],[u,v]=points[j]
      const P=(f,z)=>[s*(x+(u-x)*f),y+(v-y)*f,z]
      face([P(0,-d-1),P(0,d+1),P(1,d+1),P(1,-d-1)],b.roof)
      for(const side of [-1,1]){
        const z=side*d
        face([P(0,z),P(1,z),[u*s,h,z],[x*s,h,z]],wall)
        line(P(0,z+side),P(1,z+side),.38,trim)
      }
      for(let t=-d;t<d+1;t+=2.05)line(P(0,t),P(1,t),.083,b.roof,1.44)
    }
    for(const t of [-1,1]) {
      const pane=[[a*.62-1,3.15,d+.24],[a*.62+1,3.15,d+.24],[a*.62+1,6.15,d+.24],[a*.62-1,6.15,d+.24]]
      face(pane.map(([x,y,z])=>[s*x,y,t*z]),'#ffca72',1.5,'glow')
      box(s*a*.62,2.85,t*d,2.68,3.65,.4,trim)
      box(s*a*.62,2.85,t*(d+.27),.14,3.59,.12,trim)
      box(s*a*.62,5,t*(d+.27),2.53,.14,.12,trim)
    }
  }
  box(0,high-.04,0,.42,.51,b.d+2.6,elf?brass:trim)
  if(elf)for(const z of [-d-1,d+1])vase(0,high,z,.43,0,2.79,brass,7)
  else {
    box(-a*.55,h,-d*.52,1.64,high-h+1.5,1.48,trim)
    box(-a*.55,high+1.25,-d*.52,1.98,.61,1.91,wall)
  }
  box(0,0,d,4.38,7,.46,trim)
  box(0,0,d+.28,3.75,6.6,.29,b.roof)
  box(0,3,d+.44,.14,3.6,.12,brass)
  if(!stone) {
    for(let j=-4;j<=4;j++){
      const x=j*1.27
      face([[x-.64,8,d],[x+.64,8,d],[x+.64,6.9,d+2.7],[x-.64,6.9,d+2.7]],j%2?wall:b.roof)
    }
    wheel(0,h+1.6,d+.21,1.15,8,trim,brass,brass)
  } else for(const s of [-1,1])box(s*2.52,0,d,.61,7.8,.9,'#514752')
}

function crossing(k,w) {
  const {length:L,width,y}=w.bridge
  const {box,face,line,vase}=pen(k,new Frame(0,y,0))
  const stone=w.kind==='forge',elf=w.kind==='canopy'
  const deck=stone?'#71616a':elf?'#915432':'#925835'
  const rail=stone?'#443c48':oak
  const n=Math.ceil(L/(stone?3.6:1.25)),step=L/n
  box(0,-1.12,0,L,.82,width,rail)
  for(let i=0;i<n;i++){
    box(-L/2+(i+.5)*step,-.36,0,step-.035,.38,width+.42,deck,.89+.22*Math.sin(i*2.6))
  }
  for(const s of [-1,1]){
    const z=s*6
    if(stone) {
      for(let i=0;i<=12;i++){
        const x=L*(i/12-.5),h=2.5+13*(x/(L/2))**2
        box(x,-h,z,L/11.95,h,1.1,deck)
        box(x,-h-.58,z,L/11.95,.65,1.43,'#b67e44')
      }
    }
    const posts=Math.ceil(L/5)
    for(let j=0;j<=posts;j++){
      const x=L*(j/posts-.5)
      box(x,0,z,.44,3.65,.44,rail)
      vase(x,3.65,z,.34,0,.52,brass,5)
      if(j===0)continue
      const prev=x-L/posts
      line([prev,3.3,z],[x,3.3,z],.32,rail)
      line([prev,.65,z],[x,.65,z],.24,rail)
      line([prev,.79,z],[x,3.1,z],.17,stone?brass:rail)
      line([prev,3.1,z],[x,.79,z],.16,stone?brass:rail)
    }
    const high=i=>[L*(i/36-.5),3.72+13.48*(1-Math.sin(i*Math.PI/36)),z]
    if(!stone)for(let j=0;j<36;j++){
      const a=high(j),b=high(j+1)
      line(a,b,elf?.32:.19,elf?brass:rail)
      if(j%3===0)line(a,[a[0],1,z],.135,rail)
    }
    for(const t of [-1,1]){
      const x=t*(L/2-2)
      box(x,-y,z,1.1,y+(stone?11:18),1.1,rail)
      for(const h of [2,7.5,10.4])box(x,h,z,1.59,.49,1.57,brass)
      vase(x,8,z,.84,.63,2.14,'#ffd87a',8)
      box(x,10.3,z,1.8,.34,1.8,rail)
      if(stone){
        vase(x,11,z,1.2,.42,4.6,deck,4)
        vase(x,15.6,z,.55,0,1.6,brass,4)
      }else{
        line([t*L/2,17.2,z],[x,17.2,z],.39,rail)
        vase(x,18,z,.47,0,2.1,brass,6)
        face([[x,17,z],[x+t*3,16,z],[x+t*1.6,14.5,z],[x,14.9,z]],elf?'#15654e':'#bd3721')
      }
    }
  }
}

export function streets(k,w){
  w.roads.forEach((q,i)=>{if(q.id!=='span')pave(k,w,q.points,q.width,i)})
  for(const b of w.buildings){
    if(b.landmark) {
      const {box}=pen(k,new Frame(b.origin[0],b.base,b.origin[1],b.turn))
      box(0,-4,0,b.w+.27,4,b.d+.27,'#665442')
      if(b.wing)box(0,-4,-b.d/2-6,16.15,4,12,'#665442')
    } else {
      cottage(k,w,b)
      pave(k,w,b.path,3.9,1)
    }
  }
  crossing(k,w)
}
