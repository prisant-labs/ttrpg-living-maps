import {rng} from '../generation/random.mjs'
import {validate} from './model.mjs'

// Decorative caps for the relief model. Each corner is shared by a long
// slope and a hip, including its upward flare. The accepted wall rectangle,
// supports and roof runoff are independent of these cartographic details.
const palettes={
  clay:[0xb15333,0xcb6942,0xd1754c,0xad4c32,0xb85b39],
  slate:[0x384960,0x52657c,0x475978,0x56677b,0x425773],
  verdigris:[0x276961,0x34847c,0x419487,0x2b756c,0x338478]
}

function cap(s,seed){
  const r=rng([seed,s.id,'roof'].join('/'))
  const w=s.w+.86,d=s.d+.86,h=s.floors*3.35
  const a=w/2,b=d/2,ridge=.64*a
  const material=s.roof,palette=palettes[material]
  const rise=Math.min(4,b*.62)*r.range(.94,1.05)
  const lip=material==='verdigris'?.44:.22
  const rows=Math.min(7,Math.ceil(b/1.2)),columns=Math.min(13,Math.ceil(w/1.4))
  const tiles=[]
  function lift(t,u){
    return h+.22+rise*(1-t)**1.32+lip*t*t*Math.abs(u)**3
  }
  for(const side of [-1,1]){
    // South and north faces share the ridge. East and west wind from
    // the apex. The first hip row consists of triangles.
    const slope=(u,t)=>[side*u*(ridge+(a-ridge)*t),lift(t,u),side*t*b]
    const hip=(u,t)=>[side*(ridge+(a-ridge)*t),lift(t,u),-side*u*t*b]
    for(const face of [slope,hip]){
      const count=face===hip?5:columns
      for(let row=0;row<rows;row++){
        const t=row/rows,next=(row+1)/rows
        for(let i=0;i<count;i++){
          const u=2*i/count-1,v=2*(i+1)/count-1
          const points=[face(u,t),face(u,next),face(v,next)]
          if(row||face!==hip)points.push(face(v,t))
          tiles.push({points,color:r.pick(palette),edge:row===rows-1})
        }
      }
    }
  }
  const dormers=[]
  for(const x of w>=15?[-a*.31,a*.31]:[0]){
    const z=.82*b,half=Math.min(1.12,w*.12)
    const sill=lift(.82,0)-.08
    dormers.push({x,z,half,sill,lintel:sill+1.12,top:sill+1.78,back:.34*b})
  }
  const chimney={x:-a*.41,z:-b*.44,bottom:h+.35,top:lift(0,0)+.86}
  return {w,d,h,material,tiles,ridge,peak:lift(0,0),dormers,chimney,
    trim:material==='verdigris'?0xc59650:0x61372e}
}

export function roofForms(world,seed){
  validate(world)
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError('Expected an unsigned roof seed')
  const forms=new Map()
  for(const s of world.sites){
    if(s.w<6||s.d<6||s.w>32||s.d>32)continue
    forms.set(s.id,cap(s,seed))
  }
  return forms
}
