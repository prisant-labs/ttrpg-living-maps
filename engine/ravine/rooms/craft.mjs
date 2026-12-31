import {pen,Frame,tone} from '../../rendering-3d/kit.mjs'

export const ink='#382736',oak='#79402c',cedar='#b3643c',honey='#edaf53',
  jade='#187568',sea='#154756',mint='#65c7a0',brass='#ffd276',copper='#f28142',
  red='#ab3828',lime='#ffe7b3',stone='#776674',sand='#c59b74',paper='#fff2cf'

export function tools(k,x=0,y=0,z=0,a=0){
  const F=new Frame(x,y,z,a),p=pen(k,F)
  const glow=(x,y,z,w,h,d,c)=>k.box('glow',F,[x,y,z],[w,h,d],tone(c),{base:true})
  const vase=(x,y,z,bottom,top,h,n,c)=>p.vase(x,y,z,bottom,top,h,c,n)
  return {...p,F,glow,vase}
}
export function lamp(t,x,y,z,s=1){
  const {vase,glow}=t
  vase(x,y-.1*s,z,.37*s,.32*s,.18*s,8,ink)
  glow(x,y,z,.43*s,.71*s,.43*s,'#ffdf7b')
  vase(x,y+.68*s,z,.43*s,.11*s,.33*s,8,jade)
  vase(x,y+1*s,z,.11*s,.1*s,.14*s,8,honey)
  for(const i of [-1,1])for(const j of [-1,1])t.box(x+i*.22*s,y,z+j*.22*s,.06*s,.71*s,.06*s,ink)
}

// Hammered copper ring with an absent spoke. The slots stay open to the sky.
export function sun(t,x,y,z,r,flat=false,broken=true){
  const point=(a,k,d=0)=>[x+r*k*Math.sin(a),y+(flat?d:r*k*Math.cos(a)),z+(flat?r*k*Math.cos(a):d)]
  const tau=2*Math.PI
  for(let i=0;i<32;i++){
    const a=i*tau/32,b=(i+1)*tau/32
    t.line(point(a,1),point(b,1),r*.105,ink)
    t.line(point(a,.96,.025),point(b,.96,.025),r*.074,brass)
    t.face([point(a,.35,.03),point(b,.35,.03),point(a,0,.03)],i%2?honey:copper)
    if(i%2===0&&(!broken||i!==4)){
      const d=i%4===0?.99:.78
      t.face([point(a,.22,.025),point(a-.17,.51,.025),point(a,d,.025),point(a+.17,.51,.025)],copper)
      t.line(point(a,.29,.045),point(a,d-.05,.045),r*.034,brass)
    }
  }
}

// The same roof sections are used for the illustrated ridgelines.
export function profile(b,style){
  const y=b.y
  const row=points=>points.map(([x,h])=>[x,h+y])
  if(b.id==='weigh')return row([[-55,14],[-42,22],[-29,14]])
  if(b.id==='pattern')return row([[29,15.8],[31,14.6],[36,16],[40,21],[42,27],[44,21],[48,16],[53,14.6],[55,15.8]])
  if(style==='human')return [[-19,20],[-9,29],[0,21],[8,26],[19,20]]
  if(style==='dwarven')return [[-19,20],[-12,20],[-12,24],[-6,24],[-6,28],[6,28],[6,24],[12,24],[12,20],[19,20]]
  if(style==='elven')return [[-19,22],[-16,20],[-10,22],[-5,25],[-2,30],[0,36],[2,30],[5,25],[10,22],[16,20],[19,22]]
  return [[-19,20],[-7,27],[-7,20.4],[5,27],[5,20.4],[17,27],[19,20]]
}
