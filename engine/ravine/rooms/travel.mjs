import {rise} from './survey.mjs'

const within=(r,x,z)=>x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1
function near(r,x,z,radius=.9){
  const u=Math.max(0,r.x0-x,x-r.x1),v=Math.max(0,r.z0-z,z-r.z1)
  return u*u+v*v<radius*radius
}
const edge=(r,x,z)=>near({x0:r.x,z0:r.z,x1:r.u,z1:r.v},x,z,1.04)
const step=(next,prior)=>Math.abs(next-prior)<=1?next:null

export function height(d,x,z,previousY){
  if(![x,z,previousY].every(Number.isFinite))return null
  const ground=previousY<5
  for(const b of d.lots){
    if(!near(b,x,z,1.16))continue
    const inside=within(b,x,z)
    if(!d.open)return null
    const shop=b.id==='shop'
    const level=shop?(ground?0:10):b.y
    if(!shop&&Math.abs(previousY-b.y)>1)return null
    if(b.walls.some(r=>r.y===level&&near(r,x,z)))return null
    if(!inside)continue
    if(shop){
      const cell=d.stair.cells.find(r=>within(r,x,z))
      const h=cell?rise(cell,x,z):level
      for(const g of d.stair.guards){
        if(g.opening==='foot'&&ground||g.opening==='head'&&!ground)continue
        if(edge(g,x,z))return null
      }
      if(cell)return step(h,previousY)
      if(level&&d.voids.some(q=>near(q,x,z,1.05)))return null
    }
    if(d.objects.some(q=>q.lot===b.id&&q.y===level&&near(q,x,z)))return null
    return step(level,previousY)
  }
  for(const l of d.links){
    if(l.id==='high'&&ground)continue // Street continues directly under the span.
    if(l.id==='low'&&!ground)continue
    if(x<l.x0||x>l.x1)continue
    // Both curbs sit outside the six clear feet. Maintain the same clearance
    // when the ground approach runs across the back of the covered walk.
    const half=l.id==='high'?.21:.29
    if(Math.abs(z-l.z0+half)<.9+half||Math.abs(z-l.z1-half)<.9+half)return null
    if(within(l,x,z))return step(l.y,previousY)
  }
  return undefined
}

export function locate(d,p){
  if(!p||!d.open)return null
  const {x,y,z}=p
  const level=y>=5?'upper':'lower'
  const l=d.links.find(r=>within(r,x,z)&&Math.abs(r.y-y)<.01)
  if(l)return {id:l.id,label:l.label,level}
  const b=d.lots.find(r=>within(r,x,z))
  if(!b)return null
  if(b.id==='shop'&&d.stair.cells.some(q=>within(q,x,z))){
    return {id:'stair',level,label:'Stair · '+Math.round(y)+' ft'}
  }
  return {id:b.id,label:b.id==='shop'?(y>=5?'Packing landing':'Work floor'):b.name,level}
}

// The host owns street checks and an atomic edit/undo. Preserve heading and
// unrelated camera fields. Without a known approach, don't guess a bank.
export function recover(old,next,pose,from){
  const prev=locate(old,pose)
  const here=height(next,pose.x,pose.z,pose.y)
  if(prev&&['high','low'].includes(prev.id)&&!next[prev.id]){
    const high=prev.id==='high'
    if(from!=='shop'&&from!==(high?'pattern':'weigh'))return null
    const x=from==='shop'?(high?14:-14):(high?34:-34)
    const z=high?-11:11
    if(height(next,x,z,pose.y)!==pose.y)return null
    return {...pose,x,z}
  }
  if(here===pose.y||here===undefined&&!prev)return {...pose}
  if(!prev||!next.open)return null
  if(prev.id==='stair'){
    const flights=next.stair.cells.filter(c=>c.count)
    const c=flights.find(q=>pose.y>=q.bottom&&pose.y<=q.top)
    if(c){
      const f=(pose.y-c.bottom)/(c.top-c.bottom)
      const x=c.x+(c.u-c.x)*f,z=c.z+(c.v-c.z)*f
      const y=height(next,x,z,pose.y)
      if(y!==null&&y!==undefined&&Math.abs(y-pose.y)<1e-5)return {...pose,x,z,y}
    }
  }
  const spot=next.spots[prev.id==='weigh'||prev.id==='pattern'?prev.id:pose.y>=5?'loft':'gauge']
  if(!spot||height(next,spot.x,spot.z,spot.y)!==spot.y)return null
  return {...pose,x:spot.x,y:spot.y,z:spot.z}
}
