import {route,validate} from './model.mjs'
import {standingWalk} from './clearance-walk.mjs'
import {checkLandscape} from './landscape-model.mjs'

// Read-only preview. Require both bodies on the SAME centreline in both
// directions. Assumes all leaves open. This does not unlock a visit, search
// for free-walk detours, or authorize switching editions.
export function routeClearance(world,target=world.targets[0],options={}){
  return inspectRoute(world,target,options).ok
}

// "avoid" excludes links from the proposed itinerary only. It does not erect
// a wall over a shared landing, grant access or remove a physical closure.
export function inspectRoute(world,target=world.targets[0],{obstacles=[],closed=[],avoid=[],land,apertures}={}){
  validate(world)
  checkLandscape(land,world)
  if(!Array.isArray(closed)||!Array.isArray(avoid))throw new TypeError('Expected arrays of route IDs')
  const barriers=[...new Set([...closed,...(land?.closed??[])])]
  const path=target?route(world,target,[...new Set([...barriers,...avoid])]).map(p=>({...p})):[]
  const trials=[]
  const report=reason=>({ok:!reason,reason,closed:barriers,path,trials})
  if(path.length<2)return report('No surveyed round trip')
  const open=world.sites.flatMap(site=>site.doors)
  const legs=[...path.slice(1),...path.toReversed().slice(1)]
  for(const body of [{radius:.29,height:1.8},{radius:.41,height:2.1}]){
    const trial={body,ok:false,reason:'',reached:[],stop:null}
    trials.push(trial)
    let walk
    try{
      walk=standingWalk(world,{body,open,closed:barriers,obstacles,land,apertures})
    }catch(error){
      if(error instanceof RangeError){trial.reason=error.message;continue}
      throw error
    }
    if(Math.abs(walk.read().y-path[0].y)>1e-6){trial.reason='Start changed elevation';continue}
    for(const node of legs){
      const from=walk.read()
      const dx=node.x-from.x,dz=node.z-from.z
      const n=Math.ceil(Math.hypot(dx,dz)/255)
      let p
      for(let i=0;i<n;i++){
        p=walk.move(dx/n,dz/n)
        if(p.blocked)break
      }
      if(p.blocked||Math.hypot(p.x-node.x,p.y-node.y,p.z-node.z)>1e-6){
        trial.stop={toward:node.id,x:p.x,y:p.y,z:p.z}
        trial.reason=(p.blocked?'Blocked toward ':'Missed ')+node.id
        break
      }
      trial.reached.push(node.id)
    }
    trial.ok=!trial.reason
  }
  return report(trials.find(t=>!t.ok)?.reason??'')
}
