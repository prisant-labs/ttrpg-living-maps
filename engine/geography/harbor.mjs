import { riverAt, terrain } from './terrain.mjs'
import { rng } from '../generation/random.mjs'

// Fit the middle terrace between the two surveyed streets. Every pier
// keeps a cross street clear for walking up to the storm refuge.
export function harbor(w,docks){
  const buildings=[], lamps=[]
  for(const {side,z:pier} of docks){
    const road=w.roads.find(r=>r.id===(side>0?'east-high':'west-high'))
    const boundary=z=>{
      const r=riverAt(w,z)
      return r.x+side*(r.width/2+33)
    }
    const beacon=side===1?51:93
    for(const z of [26,38,51,65,79,93,108,122,136]){
      if(Math.abs(z-pier)<12)continue
      const x=boundary(z)
      const random=rng(w.seed+'/terrace/'+side+'/'+z)
      const slope=(boundary(z+4)-boundary(z-4))/8
      const turn=side*Math.PI/2-Math.atan(slope)
      const tower=z===beacon
      const width=tower?11:10.8
      const roof=random.pick(['#8e3427','#227373','#c45b2e','#215369'])
      const base=Math.max(10.4,terrain(w,x,z)+.65)
      buildings.push({x,z,origin:[x,z],turn,base,width,tower,roof,
        floors:random.pick([1,2,2]),depth:tower?11:9})
    }
    for(const [x,z] of road.points.slice(1)){
      if(Math.abs(z-pier)<8)continue
      const u=x-side*5.7
      lamps.push({x:u,y:terrain(w,u,z)+8,z})
    }
  }
  return {buildings,lamps}
}

export function harborWall(district,x,z){
  for(const b of district.buildings){
    const a=x-b.x,c=z-b.z
    if(Math.abs(a)>10 || Math.abs(c)>10)continue
    if(b.tower){if(Math.hypot(a,c)<6.42)return true}
    else if(Math.abs(Math.cos(b.turn)*a+Math.sin(b.turn)*c)<b.width/2+.85&&
            Math.abs(Math.cos(b.turn)*c-Math.sin(b.turn)*a)<b.depth/2+.85)return true
  }
  return district.lamps.some(q=>(x-q.x)**2+(z-q.z)**2<1.1)
}
