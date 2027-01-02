import {generate} from '../engine/generation/world.mjs'

// Fresh visits in feet. Board opposite cages, facing into the high crossing.
export function liftRides() {
  return [['canopy','reed-crown',0],['forge','iron-narrows',1]].map(([kind,seed,index])=>{
    const world=generate(kind,seed,{},9)
    const lift=world.transit.lifts[index]
    const {x,z,low}=lift
    const rider={x,z,eye:low+5.5,yaw:index?-Math.PI/2:Math.PI/2}
    return {world,lift,rider}
  })
}
