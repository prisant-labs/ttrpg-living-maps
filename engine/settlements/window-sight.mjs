import {validate} from './model.mjs'
import {roomLayout} from './detail-walk-layout.mjs'
import {openingState} from './opening.mjs'

// Camera-only measurements in sill coordinates. The fixed observer stands
// four metres inside the centred south entrance, facing positive local z.
// Neither a successful sight nor a plan mark grants travel or disclosure.
const eye=Object.freeze({x:0,y:1.54,z:-4})
const span=Math.atan((2.64+.42)/4)

// Clip against each face of a local box before projecting the plan line.
// Horizontal and vertical bars outside the eye-height band are excluded.
function clip(origin,delta,half,limit){
  let near=0,far=limit
  for(let i=0;i<3;i++){
    const a=origin[i],d=delta[i],r=half[i]
    if(Math.abs(d)<1e-12){
      if(Math.abs(a)>r)return limit
    }else{
      const lo=(-r-a)/d,hi=(r-a)/d
      near=Math.max(near,Math.min(lo,hi))
      far=Math.min(far,Math.max(lo,hi))
      if(near>far)return limit
    }
  }
  return near
}

export function windowSight(world,doorId,door){
  validate(world)
  const site=world.sites.find(s=>s.doors.includes(doorId))
  if(!site||site.w<11||site.d<12||site.floors!==2)throw new RangeError('Unsupported window wall')
  const layout=roomLayout(site,world.nodes),south=layout.doors.filter(d=>d.side===0)
  if(!layout.stair||south.length!==1||south[0].id!==doorId||
    Math.abs(south[0].x)>1e-6||Math.abs(south[0].z-site.d/2)>1e-6)
    throw new RangeError('Expected a centred study wall')
  const leaf=openingState(door)
  if(leaf.width!==2||leaf.height!==2.45||door.angle!==leaf.angle)
    throw new RangeError('Expected current study leaf')
  const c=Math.cos(leaf.angle),s=Math.sin(leaf.angle)

  function sample(turn){
    if(!Number.isFinite(turn)||Math.abs(turn)>1)throw new RangeError('Expected a signed window turn')
    // Visitor left is positive local x. Keep the normal doorway pitch at
    // rest and level the gaze through the lower outer pane at either end.
    const yaw=Math.PI-turn*span,pitch=-.057*(1-Math.abs(turn))
    const dx=Math.tan(-turn*span),dy=Math.tan(pitch)*Math.hypot(1,dx)
    const reach=5.8
    let t=clip([c-s*eye.z-1,eye.y-1.225,s+c*eye.z],[c*dx-s,dy,s*dx+c],[1,1.225,.048],reach)
    for(const side of [-1,1]){
      const box=(x,y,z,w,h,d,angle=0)=>{
        const a=Math.cos(angle),b=Math.sin(angle),u=-side*x,v=eye.y-y
        t=clip([a*u+b*v,a*v-b*u,eye.z-z],[a*dx+b*dy,a*dy-b*dx,1],[w/2,h/2,d/2],t)
      }
      box(1.135,1.75,-.175,.27,3.5,.1)
      box(1.11,1.75,0,.2,3.5,.43)
      box(1.615,1.75,0,.69,3.5,.24)
      box((3.32+site.w/2)/2,1.75,0,site.w/2-3.32,3.5,.24)
      box(3.58,1.75,0,.2,3.5,.43)
      box(1.65,1.44,1.36,.17,2.88,.17)
      for(const x of [1.94,2.64,3.34])box(x,1.76,0,.085,1.58,.34)
      for(const angle of [-.736,.736])box(2.64,1.77,.02,.04,1.98,.04,angle)
    }
    const to={x:t*dx,y:eye.y+t*dy,z:eye.z+t}
    return {yaw,pitch,from:eye,to,clear:Math.abs(turn)===1&&t===reach}
  }
  return {sample}
}
