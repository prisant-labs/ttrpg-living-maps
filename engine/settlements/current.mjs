import {checkLandscape} from './landscape-model.mjs'
import {waterRows} from './water-strip.mjs'

function fraction(value){
  if(!Number.isFinite(value)||value<0||value>1)throw new RangeError('Expected a fraction from 0 to 1')
  return value
}

// A visual tracer in metres. Distance follows the channel centre in plan.
// Each lane keeps its fraction of the surveyed section around bends. Only the
// centre is timed directly. Side lanes advance more slowly in the same clock.
export function current(world,land,options={}){
  checkLandscape(land,world)
  if(!land||!options||Object.getPrototypeOf(options)!==Object.prototype||
     Object.keys(options).some(k=>k!=='stop'))throw new TypeError('Expected landscape and optional stop')
  const limit=Object.hasOwn(options,'stop')?fraction(options.stop):1
  if(!world.water.length)return null
  const rows=waterRows(world.water)
  const speed=1.85-.98*Math.min(1,land.state.tide/1.4)
  let length=0,duration=0
  const spans=world.water.slice(1).map((b,i)=>{
    const a=world.water[i],size=Math.hypot(b.x-a.x,b.z-a.z)
    const seconds=size/(speed*Math.sqrt(20/(a.width+b.width)))
    const span={i,size,seconds,start:length,clock:duration}
    length+=size; duration+=seconds
    return span
  })
  const distance=length*limit
  const barrier=spans.find(s=>distance<s.start+s.size)??spans.at(-1)
  const arrival=limit===1?duration:barrier.clock+barrier.seconds*(distance-barrier.start)/barrier.size
  function point(span,t,lane,metres){
    // Even at peak frost the central 32% of the ribbon stays open.
    const [ax,,az]=rows[span.i](lane/2),[bx,,bz]=rows[span.i+1](lane/2)
    const u=bx-ax,v=bz-az,n=Math.hypot(u,v)
    const x=ax+u*t,z=az+v*t
    const {water:y,ice}=land.water.surface(x,z)
    if(!Number.isFinite(y)||ice||!n)throw new RangeError('Trace leaves open channel')
    return {x,y,z,dx:u/n,dz:v/n,metres,lane}
  }
  function end(){
    return point(barrier,limit===1?1:(distance-barrier.start)/barrier.size,0,distance)
  }
  function parcel(time,lane){
    const clock=time*(1-.66*lane*lane)
    if(clock>=arrival)return end()
    const span=spans.find(s=>clock<s.clock+s.seconds)??spans.at(-1)
    const t=(clock-span.clock)/span.seconds
    return point(span,t,lane,Math.min(distance,span.start+span.size*t))
  }
  function at(progress){
    const seconds=duration*fraction(progress),elapsed=Math.min(seconds,arrival)
    const marks=[]
    for(const lane of [-.24,0,.24]){
      for(let i=lane?0:1;i<=8;i++){
        const time=elapsed-i*duration/32
        if(time>0)marks.push(parcel(time,lane))
      }
    }
    return {seconds,head:parcel(elapsed,0),marks,stop:limit<1?end():null,
      blocked:limit<1&&seconds>=arrival}
  }
  return {length,duration,at}
}
