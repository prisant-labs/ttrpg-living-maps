import { groveCenter, relief, riverAt, shore } from '../geography/terrain.mjs'
import { toWorld } from '../geography/coordinates.mjs'
import { rng } from './random.mjs'

// Candidate bends compete on cut depth across the carriageway, steepest
// grade along the run and the travel needed to reach a level landing.
function cost(w,prev,next,width) {
  const [x,z]=prev,dx=next[0]-x,dz=next[1]-z
  const length=Math.hypot(dx,dz),steps=Math.ceil(length/5)
  const ox=dz*width/(2*length),oz=-dx*width/(2*length)
  let last=relief(w,x,z),grade=0,cut=0
  for(let i=1;i<=steps;i++){
    const u=x+dx*i/steps,v=z+dz*i/steps
    if(shore(w,u,v)<11+width/2)return Infinity
    const y=relief(w,u,v)
    grade=Math.max(grade,Math.abs(y-last)*steps/length)
    cut+=Math.abs(relief(w,u-ox,v-oz)-relief(w,u+ox,v+oz))
    last=y
  }
  return grade*17+cut/steps+length*.019
}

function bend(w,a,candidates,b,width) {
  let best,lowest=Infinity
  for(const candidate of candidates){
    const c=cost(w,a,candidate,width)+cost(w,candidate,b,width)
    if(c<lowest){best=candidate;lowest=c}
  }
  if(!best)throw Error('No dry street bend between these landings')
  return best
}

function ring(w,s,r,last,add) {
  const [x,z]=groveCenter(s)
  const offset=r.range(-.1,.1)
  const point=(i,d)=>{
    const t=i*Math.PI/6+offset
    return [x+s*d*Math.sin(t),z-d*Math.cos(t)]
  }
  const way=[point(0,42)]
  for(let i=1;i<12;i++){
    const options=[37,40,43,46].map(d=>point(i,d+r.range(-1,1)))
    way.push(bend(w,way.at(-1),options,point(i+1,42),8))
  }
  add('ring',8,...way,way[0])
  add('grove',8,last,way[0])
  add('spur',7,way[6],[s*r.range(58,81),139])
  add('root',6,way[3],[x+s*18,z])
  const bough=[[s*r.range(125,135),6],[s*r.range(127,136),-61]]
  add('bough',7,way[2],...bough)
  return [...way.slice(0,3),...bough]
}

function switchback(w,s,r,last,add) {
  const way=[last]
  // Each pair of endpoints bounds a traverse. Vary the position and
  // pitch of the turn as the rock beds meet the river.
  for(let i=0;i<5;i++){
    const outer=i%2===0
    const depth=21+i*27+r.range(-4,4)
    const mark=[s*(outer?124:53),depth+8]
    const options=(outer?[119,125,131,137]:[52,57,62,67]).map(x=>
      [s*x,depth+r.range(-6,3)])
    const elbow=bend(w,way.at(-1),options,mark,8)
    way.push(elbow,[elbow[0]+s*(outer?5:-5),depth+4],mark)
  }
  add('switch',8,...way)
  const ridge=[[s*140,r.range(-21,-7)],[s*129,-61]]
  add('ridge',7,way[2],...ridge)
  return [...way.slice(1,3),...ridge]
}

function harbor(w,s,r,head,square,last,add) {
  const pier=s>0?90:53
  const point=(z,distance)=>{
    const q=riverAt(w,z)
    return [s*Math.min(149,s*q.x+q.width/2+distance),z]
  }
  // Reserve a surveyed turning place opposite the crane. Every route
  // meets the bank at a vertex, including the all-weather upper street.
  const stops=[13,26,40,53,65,77,90,104,118,132,140]
  const bank=stops.map(z=>point(z,z===pier?18:r.range(17.7,20.4)))
  const high=stops.map(z=>point(z,z===pier?48:r.range(46,51)))
  add('bank',8,head,...bank)
  add('high',9,square,...high)
  const index=stops.indexOf(pier)
  add('slip',7,bank[index],high[index])
  const outer=[s*r.range(131,143),r.range(43,56)]
  add('market',8,last,outer,[s*142,99],high[8])
  add('cut',7,high[2],outer)
  const ridge=[[s*137,-12],[s*r.range(128,144),-66]]
  add('ridge',7,last,...ridge)
  return ridge
}

export function streets(w) {
  const half=w.bridge.length/2
  const roads=[{id:'span',width:w.bridge.width,points:[[-half,0],[half,0]]}]
  for(const b of w.buildings){
    const s=b.id==='west'?-1:1
    const r=rng(w.seed+'/'+b.id+'/street')
    const add=(name,width,...points)=>roads.push({id:b.id+'-'+name,width,points})
    const head=[s*half,0]
    const first=toWorld(b,-s*16,34),square=toWorld(b,0,34),last=toWorld(b,s*21,34)
    add('way',11,head,first,square,last)
    add('door',5,...b.path)
    b.approach=[head,first,...(s*b.bay>0?[square]:[]),b.path[1],b.path[0]]
    if(w.kind!=='port')add('ascent',7,head,[s*34,-19],[s*34,-50])
    const flank=w.kind==='forge'?switchback(w,s,r,last,add):
      w.kind==='canopy'?ring(w,s,r,last,add):harbor(w,s,r,head,square,last,add)
    const rear=toWorld(b,0,-35)
    add('service',5,flank.at(-1),rear)
    if(b.wing){
      // This route can vary with the seed. Keep it on the road record
      // so a protected landmark remains identical through regeneration.
      roads.push({id:b.id+'-rear',width:4,points:[b.rear.center,rear],
        approach:[head,first,square,last,...flank,rear,b.rear.center]})
    }
  }
  return roads
}
