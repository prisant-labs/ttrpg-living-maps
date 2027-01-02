import {clamp,mix} from '../generation/random.mjs'
import {clip,side} from './landscape-water.mjs'

// Subdivide at all surveyed tile boundaries. Missing cells stay empty.
function axis(tiles,key,size,start,end,step){
  const edges=new Set([start,end])
  for(const t of tiles){
    edges.add(clamp(t[key]-t[size]/2,start,end))
    edges.add(clamp(t[key]+t[size]/2,start,end))
  }
  const values=[...edges].sort((a,b)=>a-b),out=[start]
  for(let i=1;i<values.length;i++){
    const a=out.at(-1),b=values[i],n=Math.ceil((b-a)/step)
    if(b-a<1e-7)continue
    for(let j=1;j<n;j++)out.push(mix(a,b,j/n))
    out.push(b)
  }
  return out
}

function index(values,value){
  let lo=0,hi=values.length-1
  while(hi-lo>1){
    const mid=(lo+hi)>>1
    if(values[mid]>value)hi=mid
    else lo=mid
  }
  return lo
}

// Subtract a convex channel reach. Intersections retain the interpolated
// terrain height so the cut exposes a bank, never a bridge of painted turf.
function carve(points,poly){
  const pieces=[]
  let inside=points
  for(let i=0;i<4;i++){
    const a=poly[i],b=poly[(i+1)%4],d=p=>side(a,b,p)
    if(inside.every(p=>d(p)>=0))return [points]
    if(inside.some(p=>d(p)>0))pieces.push(clip(inside,d))
    inside=clip(inside,p=>-d(p))
  }
  return pieces
}

export function grade(world,roads,roofs,water){
  const {west,east,north,south}=world.bounds
  const step=Math.max(.75,(east-west)/96,(south-north)/96)
  const X=axis(world.land,'x','w',west,east,step),Z=axis(world.land,'z','d',north,south,step)
  if(X.length*Z.length>24000)throw new RangeError('Too many terrain subdivisions')
  const rows=Z.map(z=>X.map(x=>({x,z,y:0,n:0,limit:Infinity})))
  const cells=[],grid=Z.map(()=>[])
  for(let j=0;j<Z.length-1;j++)for(let i=0;i<X.length-1;i++){
    const x=(X[i]+X[i+1])/2,z=(Z[j]+Z[j+1])/2
    let height=-Infinity
    for(const t of world.land)if(Math.abs(x-t.x)<=t.w/2&&Math.abs(z-t.z)<=t.d/2)
      height=Math.max(height,t.y)
    if(!Number.isFinite(height))continue
    const r=Math.hypot(X[i+1]-x,Z[j+1]-z)
    const a=rows[j][i],b=rows[j+1][i],c=rows[j+1][i+1],d=rows[j][i+1]
    const corners=[a,b,c,d]
    // Bound every corner of a cell touching a foundation or street.
    // On a slope the difference to the road plane remains linear inside.
    let limit=Infinity
    for(const roof of roofs)if(roof.distance(x,z)<=r)limit=Math.min(limit,roof.site.y)
    for(const p of corners){
      p.y+=height;p.n++
      p.limit=Math.min(p.limit,limit)
    }
    const mid={x,z}
    for(const {edge,length,a:start,b:end,along,across} of roads){
      if(edge.kind==='bridge'||edge.kind==='room'||Math.abs(across(mid))>edge.width/2+r||
        along(mid)<-r||along(mid)>length+r)continue
      for(const p of corners){
        const h=mix(start.y,end.y,along(p)/length)
        // Only lower. A plane extended past a short stair can otherwise
        // drop far beneath the lowest landing.
        p.limit=Math.min(p.limit,Math.max(Math.min(start.y,end.y),h))
      }
      // Also constrain the clipped ends of steep ramps.
      if(along(mid)<r||along(mid)>length-r){
        const low=mix(start.y,end.y,clamp((along(mid)+(end.y>start.y?-r:r))/length))
        for(const p of corners)p.limit=Math.min(p.limit,low)
      }
    }
    const cell={i,j,corners,faces:[]}
    cells.push(cell);grid[j][i]=cell
  }
  for(const row of rows)for(const p of row)if(p.n)p.y=Math.min(p.y/p.n,p.limit)-.103

  const vertices=new Map(),edges=new Map(),faces=[]
  function vertex(p){
    const key=Math.round(p.x*1e7)+','+Math.round(p.z*1e7)
    if(!vertices.has(key))vertices.set(key,{x:p.x,y:p.y,z:p.z,id:vertices.size})
    return vertices.get(key)
  }
  for(const {corners:[a,b,c,d],faces:local} of cells){
    let pieces=[[a,b,c],[a,c,d]]
    for(const reach of water.reaches){
      if(reach.east<=a.x||reach.west>=c.x||reach.south<=a.z||reach.north>=c.z)continue
      pieces=pieces.flatMap(q=>carve(q,reach.poly))
      if(pieces.length>128)throw new RangeError('Channel cut exceeds terrain budget')
    }
    for(const piece of pieces)for(let i=2;i<piece.length;i++){
      const tri=[vertex(piece[0]),vertex(piece[i-1]),vertex(piece[i])]
      if(side(...tri)>=-1e-10)continue
      faces.push(tri);local.push(tri)
      if(faces.length>50000)throw new RangeError('Too many terrain faces')
      for(let k=0;k<3;k++){
        const u=tri[k],v=tri[(k+1)%3]
        const key=Math.min(u.id,v.id)+','+Math.max(u.id,v.id)
        if(edges.has(key))edges.delete(key)
        else edges.set(key,[u,v])
      }
    }
  }
  if(!faces.length)throw new RangeError('Missing dry terrain')
  function locate(x,z){
    if(x<west||x>east||z<north||z>south)return null
    const i=index(X,x),j=index(Z,z)
    const p={x,z}
    for(const v of z===Z[j]?[j,j-1]:[j])for(const u of x===X[i]?[i,i-1]:[i]){
      for(const tri of grid[v]?.[u]?.faces??[]){
        const [a,b,c]=tri
        const A=side(b,c,p),B=side(c,a,p),C=side(a,b,p)
        if(Math.max(A,B,C)<=1e-9)return {tri,y:(a.y*A+b.y*B+c.y*C)/(A+B+C)}
      }
    }
    return null
  }
  // Traverse all crossed cells, including narrow cuts between two otherwise
  // identical samples. The walker receives affine heights on the same faces
  // consumed by the chart and the mesh, never a second height field.
  function trace(from,to){
    const range=(axis,k)=>{
      const min=Math.min(from[k],to[k]),i=index(axis,min)
      // As for locate(), include a cell ending exactly at the query.
      return [i>0&&min===axis[i]?i-1:i,index(axis,Math.max(from[k],to[k]))]
    }
    const [left,right]=range(X,'x'),[top,bottom]=range(Z,'z')
    const length=Math.hypot(to.x-from.x,to.z-from.z)
    const parts=[]
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      for(const tri of grid[j][i]?.faces??[]){
        let lo=0,hi=1
        for(let k=0;k<3;k++){
          const a=tri[k],b=tri[(k+1)%3]
          const u=side(a,b,from),v=side(a,b,to)
          if(u>1e-10&&v>1e-10){lo=1;hi=0;break}
          if(u>1e-10)lo=Math.max(lo,u/(u-v))
          if(v>1e-10)hi=Math.min(hi,u/(u-v))
        }
        if(hi<=lo)continue
        const [a,b,c]=tri,denom=side(a,b,c)
        const elevation=p=>(side(b,c,p)*a.y+side(c,a,p)*b.y+side(a,b,p)*c.y)/denom
        const y0=elevation(from),y1=elevation(to)
        parts.push({lo,hi,at:t=>mix(y0,y1,t),shape:{floor:true,grade:length?(y1-y0)/length:0}})
      }
    }
    return parts
  }
  return {faces,vertices:[...vertices.values()],walls:[...edges.values()],locate,trace}
}
