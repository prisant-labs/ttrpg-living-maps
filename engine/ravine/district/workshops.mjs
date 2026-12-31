import {Frame} from '../../rendering-3d/kit.mjs'
import {brush} from './stone.mjs'

const oak='#5b3429',char='#392833',pine='#276b68',copper='#c47b41',brass='#eeb958'
const palette=[
  ['#dcb678','#7d4534','#b95633'],['#e1c788','#23625a','#27837b'],
  ['#c98a57','#30485e','#47627b'],['#efc997','#702f30','#aa4440']
]
function shutter(b,x,h,z,w,height){
  b.box(x,h,z,w+.36,height+.36,.22,char)
  b.box(x,h+.05,z+.13,w-.25,height-.2,.08,'#ffcf77',1.17)
  for(const t of [-1,0,1])b.box(x+t*w*.49,h,z+.22,.14,height,.16,oak)
  b.box(x,h+height*.58,z+.22,w,.16,.15,oak)
  b.box(x,h-.24,z+.12,w+.84,.26,.74,copper)
  b.box(x,h+height,z+.05,w+.61,.32,.61,oak)
}
function stalls(b,l,a,d){
  // Hoods cantilever beyond the street face, but all hanging cloth and
  // diagonal braces clear the public route by eight feet.
  const w=Math.min(a-.52,6.2),out=d+3.63
  const silk=l.kind==='saw'?'#27736d':'#af4733'
  for(let i=0;i<7;i++){
    const u=w*(2*i/7-1),v=u+2*w/7,c=i%2?'#efcf87':silk
    b.face([[u,10.54,d],[v,10.54,d],[v,9.21,out],[u,9.21,out]],c)
    b.face([[u,9.21,out],[v,9.21,out],[v,8.86,out],[(u+v)/2,8.47,out],[u,8.86,out]],c)
  }
  for(const s of [-1,1]){
    b.timber([s*w,8.31,d],[s*w,9.23,out],.23,oak)
    b.timber([s*w,10.51,d],[s*w,9.23,out],.18,copper)
    b.vase(s*w,9.12,out,.26,.08,.89,6,brass)
  }
}
function banner(b,l,a,d){
  const x=-a+.61, h=Math.min(l.h-1.18,14.54)
  if(h<12)return
  b.box(x,h,d+2,.21,.22,4.47,oak)
  b.timber([x,h-1.07,d],[x,h,d+1.13],.18,copper)
  const c=l.kind==='saltbox'?'#aa3930':pine
  // The tapered cloth faces a visitor walking down the lane.
  for(const s of [-1,1]){
    const u=x+.024*s
    b.face([[u,h,d+1.16],[u,h,d+3.69],[u,h-2.9,d+3.69],
      [u,h-3.65,d+2.42],[u,h-2.9,d+1.16]],c)
    b.face([[u+s*.015,h-.52,d+2.41],[u+s*.015,h-1.6,d+3.28],
      [u+s*.015,h-2.68,d+2.41],[u+s*.015,h-1.6,d+1.54]],brass)
  }
  b.box(x,h-.33,d+2.41,.15,.22,2.65,brass)
}
function envelope(k,l,F){
  const b=brush(k,F),[plaster,shade,roof]=palette[l.palette],a=l.w/2,d=l.depth/2,H=l.h
  b.box(0,0,0,l.w,H,l.depth,plaster)
  if(l.kind==='kiln'){
    // Bronze furnace mouths and voussoirs, readable across the gorge.
    for(const s of [-1,1]){
      const x=s*a*.59
      b.box(x,.2,d+.34,5.45,7.85,.97,'#976147')
      b.box(x,.24,d+.86,4.17,4.63,.24,char)
      for(let i=0;i<11;i++){
        const p=t=>[x+2.32*Math.cos(t*Math.PI/11),4.9+2.57*Math.sin(t*Math.PI/11),d+1]
        b.timber(p(i),p(i+1),.65,i%2?copper:'#c29264',.67)
        b.face([[x,4.69,d+.9],p(i),p(i+1)],char)
      }
      for(let i=-2;i<=2;i++){
        const h=1.65+Math.cos(i*1.51)*.52
        b.face([[x+i*.6-.38,.61,d+1.03],[x+i*.6+.34,.61,d+1.03],[x+i*.6+.24,h,d+1.03]],'#ff8b36',1.54)
        b.box(x+i*.64,.54,d+1.08,.12,3.4,.1,oak)
      }
      for(const h of [.6,3.3])b.box(x,h,d+1.01,4,.29,.24,oak)
    }
    for(const s of [-1,1]){
      b.box(s*(a-.42),7.96,d+1.12,.49,.63,3.4,oak)
      b.timber([s*(a-.42),6.42,d+.25],[s*(a-.42),8.17,d+2.3],.28,copper)
    }
    b.face([[-a,9.61,d],[a,9.61,d],[a,8.46,d+3.13],[-a,8.46,d+3.13]],pine)
    b.box(0,8.21,d+3.11,l.w+.2,.38,.28,brass)
  }
  b.box(0,0,0,l.w+.26,2,l.depth+.24,'#8e776a')
  for(let i=0;i<4;i++){
    const wide=i%2===0, w=wide?a:d,z=wide?d:a,p=brush(k,F.at(0,0,i*Math.PI/2))
    const bays=w>=7?3:1
    for(const h of [2,H-.45])p.box(0,h,z,2*w+.4,.4,.39,oak)
    for(const s of [-1,1]){
      p.box(s*(w-.2),.1,z,.44,H,.6,oak)
      p.box(s*(w-.2),1.8,z,.55,.42,.77,brass)
      p.timber([s*(w-.25),H-3,z+.16],[s*(w-2.6),H-.4,z+.16],.28,oak)
    }
    for(let j=0;j<bays;j++){
      const x=2*w*(j+.5)/bays-w
      if(i===0&&j===(bays-1)/2){
        p.box(0,0,z,4.85,7.76,.48,char)
        for(let m=-2;m<=2;m++)p.box(.8*m,0,z+.26,.74,7.4,.26,shade)
        for(const top of [1.4,6.1])p.box(0,top,z+.35,4.34,.37,.2,oak)
        for(const s of [-1,1])p.box(s*.54,3.2,z+.47,.24,.6,.25,brass)
        p.box(0,7.55,z+.31,5.26,.39,.75,copper)
      }else if(!(i===0&&l.kind==='kiln'))shutter(p,x,3,z,Math.min(3.4,1.24*w/bays),3.47)
    }
    if(H>12&&(l.kind!=='saltbox'||i!==0)){
      p.box(0,8.4,z,w*2,.5,.52,oak)
      const count=Math.max(2,Math.floor(w/2.7))
      for(let j=0;j<count;j++)shutter(p,w*1.54*((j+.5)/count-.5),9.6,z,2.1,Math.min(3,H-10.1))
    }
  }
  if(l.kind==='saltbox'){
    const projection=l.projection
    b.box(0,9,d+projection/2,2*a-.46,H-9,projection,plaster)
    b.box(0,8.87,d+projection/2,2*a,.52,projection+.3,oak)
    for(const side of [-1,1]){
      const u=side*a*.67
      b.timber([u,8.14,d],[u,8.97,d+projection],.33,copper)
      if(H>12)shutter(b,side*a*.43,10,d+projection,2.3,2.45)
    }
  }
  if(l.kind==='saw'&&H>=11||l.kind==='gable'&&H>13)stalls(b,l,a,d)
  else if(l.kind!=='kiln')banner(b,l,a,d)
  // Hand-cut trade mark. The forked iron frame remains distinct from the
  // copperworker's pierced disc, even in the monochrome model.
  if(l.kind==='hoist'){
    const h=H+9
    for(const s of [-1,1]){
      b.box(s*1.9,H-4,d,.64,13,.8,oak)
      b.timber([s*1.9,H+2,d],[s*1.9,h,d+3.9],.53,shade)
      b.box(s*1.9,h-.7,d+1,.69,.64,8,oak)
      b.box(s*1.9,h-.76,d+4.45,.75,.78,.6,brass)
    }
    b.box(0,h-.53,d+4.5,5,.45,.48,oak)
    b.box(0,h-6.6,d+4.45,.12,6.1,.13,char)
    b.box(0,h-7.52,d+4.45,1.75,1.6,1.7,copper)
  }
}

function covering(k,l,F){
  const b=brush(k,F),[plaster,shade,roof]=palette[l.palette]
  const a=l.w/2+.76,z=l.depth/2+.85,h=l.h
  const fronts=l.kind==='saw'?2:1
  for(let i=0;i<fronts;i++){
    const x=-a+2*a*i/fronts,u=-a+2*a*(i+1)/fronts
    const peak=x+(u-x)*(l.kind==='saw'?.83:l.kind==='saltbox'?.33:.5)
    const y=h+Math.min(6.8,(u-x)*.41),v=z+l.projection-.6
    for(const end of [-z+.5,v-.46]){
      b.face([[x,h-.2,end],[u,h-.2,end],[peak,y,end]],plaster)
      b.box(peak,h-.2,end,.38,y-h,.39,oak)
      for(const s of [x,u])b.timber([s,h-.15,end],[peak,y,end],.42,oak)
    }
    for(const s of [x,u]){
      const p=t=>s+(peak-s)*t,q=t=>h+(y-h)*t
      const count=Math.ceil(Math.hypot(peak-s,y-h)/1.35)
      for(let j=0;j<count;j++){
        const r=j/count,t=(j+1)/count
        const points=[[p(r),q(r),v],[p(t),q(t),v],[p(t),q(t),-z],[p(r),q(r),-z]]
        b.face(s===x?points:points.reverse(),roof,j%2?.97:1.05)
        b.box(p(r),q(r)-.078,(v-z)/2,.16,.18,v+z,shade)
      }
      for(const end of [-z,v])b.timber([s,h,end],[peak,y,end],.28,copper)
      b.box(s,h-.36,(v-z)/2,.32,.46,v+z,oak)
    }
    b.box(peak,y-.13,(v-z)/2,.51,.35,v+z+.52,shade)
    for(const end of [-z,v])b.vase(peak,y,end,.23,.04,1.43,6,brass)
  }
  if(l.id==='bell'||l.id==='tin'||l.id==='charcoal'){
    const y=h+3,side=l.id==='bell'?3.1:2.45
    b.box(0,y,0,side*2,6,side*2,plaster)
    for(let i=0;i<4;i++){
      const p=brush(k,F.at(0,0,i*Math.PI/2))
      p.box(0,y+3,side,side*1.42,2.8,.18,char)
      for(let j=0;j<4;j++)p.box(0,y+3.3+j*.68,side+.13,side*1.52,.22,.36,copper)
      p.box(side-.2,y,side,.41,6,.33,oak)
    }
    b.vase(0,y+5.93,0,side*1.85,.46,6,4,pine)
    b.vase(0,y+11.76,0,.55,.02,3,6,brass)
  }
  if(l.kind==='kiln'||l.kind==='saw'){
    const kiln=l.kind==='kiln'
    for(const s of (kiln?[1,-1]:[1])){
      const x=s*l.w*.226,r=kiln?2.58:1.44,H=kiln?(s>0?19:28):9.4
      b.vase(x,h-1,0,r*1.45,r*.9,H,8,'#914831')
      for(const y of [H*.48,H*.72,H-3,H-1.4]){
        const radius=r*(1.53-.52*y/H)
        b.vase(x,h+y,0,radius,radius+.07,.52,8,y>H-4?brass:char)
      }
      b.vase(x,h+H-1.1,0,r*.79,r*.79,.31,8,char)
      if(kiln)for(let j=0;j<8;j++){
        const t=j*Math.PI/4
        b.box(x+Math.sin(t)*r*.96,h+H-1,Math.cos(t)*r*.96,.46,1.42,.47,copper)
      }
    }
  }
}
export function workshops(k,roofs,d){
  for(const l of d.lots){
    const F=new Frame(l.x,l.y,l.z,l.turn)
    envelope(k,l,F)
    covering(roofs,l,F)
  }
}
