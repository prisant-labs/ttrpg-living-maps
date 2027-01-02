// Metres east and south. Clip the actual ribbon, including its end caps.
// A reach shares a transverse section with both neighbours, even on a bend.
import {mix} from '../generation/random.mjs'
import {waterRows} from './water-strip.mjs'

const epsilon=1e-8
export const side=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)
export function clip(points,distance){
  const out=[]
  let a=points.at(-1)
  if(!a)return out
  let u=distance(a)
  for(const b of points){
    const v=distance(b)
    if(u*v<0){
      const t=u/(u-v)
      out.push({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)})
    }
    if(v>=0)out.push(b)
    a=b;u=v
  }
  return out
}

export function channel(samples,rise,frost,bankGrade){
  if(!samples.length && rise)throw new RangeError('Tide requires water')
  const rows=waterRows(samples).map((row,i)=>{
    const a=samples[Math.max(0,i-1)],b=samples[Math.min(samples.length-1,i+1)]
    if(a.x===b.x&&a.z===b.z)throw new RangeError('Reversing channel')
    return t=>{
      const [x,y,z]=row(t)
      // Each surveyed centre keeps its own elevation. A supplied plane
      // tilts just that transverse row, including the widened edges.
      const slope=bankGrade?bankGrade.x*(x-samples[i].x)+bankGrade.z*(z-samples[i].z):0
      return {x,y:y+rise+slope,z}
    }
  })
  const reaches=[],facets=[]
  // A fraction of each bank freezes. Leave the flowing centre open.
  if(frost<1e-5)frost=0
  const edge=.5-.34*frost
  for(let i=1;i<rows.length;i++){
    if(samples[i].y>samples[i-1].y)throw new RangeError('Order channel samples downhill')
    const a=rows[i-1],b=rows[i]
    const poly=[a(-.5),b(-.5),b(.5),a(.5)]
    if(poly.some((p,j)=>side(p,poly[(j+1)%4],poly[(j+2)%4])>=-epsilon))
      throw new RangeError('Folded channel bank')
    for(const prior of reaches.slice(0,-1)){
      // Closed convex polygons. Even a tangent can imply multiple heights.
      const separated=(p,q)=>p.some((v,k)=>q.every(w=>side(v,p[(k+1)%4],w)>epsilon))
      if(!separated(poly,prior.poly)&&!separated(prior.poly,poly))
        throw new RangeError('Overlapping channel')
    }
    reaches.push({poly,west:Math.min(...poly.map(p=>p.x)),east:Math.max(...poly.map(p=>p.x)),
      north:Math.min(...poly.map(p=>p.z)),south:Math.max(...poly.map(p=>p.z))})
    for(const sign of [-1,1]){
      // Split each half at a fixed diagonal. The ice line subdivides the
      // same triangles so freezing cannot change the underlying level.
      const P=a(0),Q=b(0),R=b(.5*sign),S=a(.5*sign)
      function add(ice,...points){
        facets.push({points:sign>0?points:points.reverse(),ice})
      }
      if(!frost){
        add(false,P,Q,R);add(false,P,R,S)
        continue
      }
      const A=a(edge*sign),B=b(edge*sign)
      const M={x:mix(P.x,R.x,2*edge),y:mix(P.y,R.y,2*edge),z:mix(P.z,R.z,2*edge)}
      add(false,P,Q,B);add(false,P,B,M);add(false,P,M,A)
      add(true,M,B,R);add(true,A,M,R);add(true,A,R,S)
    }
  }
  function surface(x,z){
    const p={x,z}
    for(const {points:[a,b,c],ice} of facets){
      const u=side(b,c,p),v=side(c,a,p),w=side(a,b,p)
      if(u<=epsilon&&v<=epsilon&&w<=epsilon)
        return {water:(u*a.y+v*b.y+w*c.y)/(u+v+w),ice}
    }
    return {water:null,ice:false}
  }
  function unsafe(x,z,y,radius){
    // Circumscribed square includes the visitor's full footprint. Clipping
    // preserves the highest water even when only a corner touches the bank.
    for(const {points} of facets){
      if(points.every(p=>p.y+epsilon<y)||points.every(p=>p.x<x-radius)||
        points.every(p=>p.x>x+radius)||points.every(p=>p.z<z-radius)||points.every(p=>p.z>z+radius))continue
      let q=points
      for(const axis of ['x','z']){
        const center=axis==='x'?x:z
        q=clip(q,p=>p[axis]-center+radius)
        q=clip(q,p=>center+radius-p[axis])
        if(!q.length)break
      }
      if(q.some(p=>p.y+epsilon>=y))return true
    }
    return false
  }
  // Sweep the same square along a route, including its endpoints. Travel
  // from low to high. At each water point the lowest possible deck height
  // occurs on entry to the square. Split at changes of the entering side
  // so the height difference is linear on each clipped polygon.
  function hazards(roads,radius=.29,supportGrade){
    const result=[]
    for(const road of roads){
      const {edge}=road
      if(edge.kind==='room')continue
      const [a,b]=road.a.y<=road.b.y?[road.a,road.b]:[road.b,road.a]
      const entry=[()=>0],exit=[()=>1],parallel=[]
      for(const axis of ['x','z']){
        const delta=b[axis]-a[axis]
        if(!delta){
          parallel.push(p=>radius+p[axis]-a[axis],p=>radius-p[axis]+a[axis])
        }else{
          const margin=radius/Math.abs(delta)
          entry.push(p=>(p[axis]-a[axis])/delta-margin)
          exit.push(p=>(p[axis]-a[axis])/delta+margin)
        }
      }
      let min=Infinity,contact
      for(const {points} of facets){
        let polygon=points
        for(const distance of parallel)polygon=clip(polygon,distance)
        for(const first of entry){
          let q=polygon
          for(const lower of entry)if(lower!==first)q=clip(q,p=>first(p)-lower(p))
          for(const upper of exit)q=clip(q,p=>upper(p)-first(p))
          for(const p of q){
            // A graded support is affine across the whole footprint. Check
            // the water against its bed at the same point on that plane.
            const support=supportGrade?a.y+supportGrade.x*(p.x-a.x)+supportGrade.z*(p.z-a.z):
              mix(a.y,b.y,first(p))
            const margin=support-p.y
            if(margin<min){min=margin;contact=p}
          }
        }
      }
      if(contact)result.push({id:edge.id,contact,clearance:min,closed:min<=epsilon})
    }
    return result
  }
  return {reaches,facets,surface,unsafe,hazards}
}
