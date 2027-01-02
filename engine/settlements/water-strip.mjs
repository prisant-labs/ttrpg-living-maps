// The chart, mesh and movement readers use the same cross-sections.
// A flared estuary must finish at its drawn ends, even on a short reach.
export function waterRows(samples){
  return samples.map(({x,y,z,width},i)=>{
    const a=samples[Math.max(0,i-1)],b=samples[Math.min(samples.length-1,i+1)]
    const phi=Math.atan2(b.x-a.x,b.z-a.z)
    return t=>[x+width*t*Math.cos(phi),y,z-width*t*Math.sin(phi)]
  })
}

const clamp=x=>Math.max(0,Math.min(1,x))
function edge(p,q){
  const dx=q.x-p.x,dz=q.z-p.z
  const norm=dx*dx+dz*dz
  function distance(x,z){
    const t=norm?clamp(((x-p.x)*dx+(z-p.z)*dz)/norm):0
    return Math.hypot(x-p.x-t*dx,z-p.z-t*dz)
  }
  return {p,q,distance}
}

export function waterStrips(samples){
  const rows=waterRows(samples)
  function point(f,k){
    const [x,,z]=f(k)
    return {x,z}
  }
  return samples.slice(1).map((b,i)=>{
    const a=samples[i],dx=b.x-a.x,dz=b.z-a.z,norm=dx*dx+dz*dz
    const corners=[point(rows[i],-.5),point(rows[i+1],-.5),
      point(rows[i+1],.5),point(rows[i],.5)]
    const sides=corners.map((p,j)=>edge(p,corners[(j+1)%4]))
    const along=(x,z)=>((x-a.x)*dx+(z-a.z)*dz)/norm
    const level=t=>a.y+(b.y-a.y)*clamp(t)
    function bank(x,z){
      let inside=false,nearest=Infinity
      for(const {p,q,distance} of sides){
        if((p.z>z)!==(q.z>z)&&x<p.x+(q.x-p.x)*(z-p.z)/(q.z-p.z))inside=!inside
        nearest=Math.min(nearest,distance(x,z))
      }
      return inside?-nearest:nearest
    }
    function project(x,z){
      const t=clamp(along(x,z)),X=a.x+t*dx,Z=a.z+t*dz
      return {x:X,z:Z,y:level(t),distance:Math.hypot(x-X,z-Z),t,bank:bank(x,z)}
    }
    return {along,level,bank,project,sides}
  })
}

// A straight road can cross a very short channel between two dry ends.
// Check the entire part at or below the water, expanded by the body radius.
function touches(strip,p,q,radius){
  if(strip.bank(p.x,p.z)<=radius||strip.bank(q.x,q.z)<=radius)return true
  const path=edge(p,q)
  for(const {p:a,q:b} of strip.sides){
    if(path.distance(a.x,a.z)<=radius)return true
    const u=q.x-p.x,v=q.z-p.z,w=b.x-a.x,h=b.z-a.z
    const det=u*h-v*w
    if(!det)continue
    const x=a.x-p.x,z=a.z-p.z
    const t=(x*h-z*w)/det,s=(x*v-z*u)/det
    if(t>=0&&t<=1&&s>=0&&s<=1)return true
  }
  return false
}

export function wetRoad({a,b},strip,rise,radius,margin){
  const u=strip.along(a.x,a.z),v=strip.along(b.x,b.z)
  // Height is linear until the projection reaches either end of the strip.
  const cuts=[0,1]
  if(u!==v)for(const end of [0,1]){
    const t=(end-u)/(v-u)
    if(t>0&&t<1)cuts.push(t)
  }
  cuts.sort((x,y)=>x-y)
  const gap=t=>a.y+(b.y-a.y)*t-strip.level(u+(v-u)*t)-rise-margin-1e-8
  const point=t=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})
  for(let i=1;i<cuts.length;i++){
    let lo=cuts[i-1],hi=cuts[i]
    const x=gap(lo),y=gap(hi)
    if(x>0&&y>0)continue
    if(x>0)lo+=(hi-lo)*x/(x-y)
    if(y>0)hi-=(hi-lo)*y/(y-x)
    if(touches(strip,point(lo),point(hi),radius))return true
  }
  return false
}
