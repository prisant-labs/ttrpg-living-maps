import { openMap } from '../geography/storm.mjs'

const format='living-maps/ravine'
const version=1
const require=(ok,why)=>{if(!ok)throw new Error(why)}
const enums={
  wave:[11,12,13],profile:['cut','shelf'],door:[0,-6,6],sash:[-8,8],
  style:['gnomish','elven','dwarven','human'], links:['both','low','high','none'],
  awning:[false,true],shutter:[false,true]
}
export const defaults=Object.freeze({
  wave:13,seed:'cut-01',profile:'cut',door:0,sash:-8,awning:false,shutter:false,
  style:'gnomish',links:'both',route:0,pins:Object.freeze([])
})
export const maxFileSize=8*1024*1024
export function config(patch={}){
  require(patch && Object.getPrototypeOf(patch)===Object.prototype &&
    Object.keys(patch).every(k=>Object.hasOwn(defaults,k)),'Unexpected district setting.')
  const cfg={...defaults,...patch}
  for(const [key,choices] of Object.entries(enums)){
    require(choices.includes(cfg[key]),'Check the '+key+' setting.')
  }
  require(typeof cfg.seed==='string' && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,39}$/.test(cfg.seed),
    'Use a short seed beginning with a letter or number.')
  require(Number.isInteger(cfg.route) && Math.abs(cfg.route)<=6,'Use a bend within six feet of the court.')
  require(Array.isArray(cfg.pins)&&cfg.pins.length<=32&&cfg.pins.every(v=>typeof v==='string' && v.length>0&&v.length<=1024)
    && new Set(cfg.pins).size===cfg.pins.length,'Check the pinned lots.')
  require(Math.abs(cfg.door-cfg.sash)>=6,
    'This entrance overlaps the window. Move the window across first or center the door.')
  cfg.pins=Object.freeze([...cfg.pins])
  return Object.freeze(cfg)
}

// An import is an assertion about a complete revision. Never use a file's
// surfaces, cuts or routes directly, even if its generation inputs are valid.
export function readFile(text){
  require(typeof text==='string' && text.length<=maxFileSize,'Choose a town file up to 8 MB.')
  const file=JSON.parse(text)
  if(file?.format==='living-maps/crossings'||file?.format==='living-maps/tide'){
    openMap(file)
    return {legacy:file}
  }
  require(file?.format===format && file.version===version && file.survey?.cfg,
    'Choose a supported Quench Cut or Riverlands town.')
  return file
}
function canonical(v){
  if(Array.isArray(v))return v.map(canonical)
  if(v && typeof v==='object'){
    return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]))
  }
  return typeof v==='number'?Math.round(v*1e6)/1e6:v
}
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b))
const finite=p=>p && [p.x,p.y,p.z].every(Number.isFinite)

export function createEngine(district,rooms){
  function generate(input={}){
    const cfg=config(input)
    const land=district.generate(cfg)
    const interior=rooms.generate(cfg)
    const world={cfg,land,rooms:interior}
    require(valid(world,land.spots.bridge),'The starting bridge must be accessible.')
    return world
  }
  function height(w,x,z,y){
    const floor=rooms.height(w.rooms,x,z,y,w.cfg)
    const next=floor===undefined?district.height(w.land,x,z,y,w.cfg):floor
    return Number.isFinite(next)&&Math.abs(y-next)<=1.00001?next:null
  }
  function valid(w,p){
    if(!finite(p))return false
    const y=height(w,p.x,p.z,p.y)
    return y!==null&&Math.abs(y-p.y)<.03
  }
  function move(w,p,dx,dz){
    require(finite(p)&&Number.isFinite(dx)&&Number.isFinite(dz)&&Math.hypot(dx,dz)<=1024,'Invalid walking step.')
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.15))
    let {x,y,z}=p
    for(let i=0;i<n;i++){
      const u=x+dx/n,v=z+dz/n
      const h=height(w,u,v,y)
      if(h!==null){x=u;z=v;y=h;continue}
      // A diagonal movement may follow a wall, never tunnel through it.
      const a=height(w,u,z,y), b=height(w,x,v,y)
      if(a!==null&&dx!==0&&(b===null||Math.abs(dx)>=Math.abs(dz))){x=u;y=a}
      else if(b!==null&&dz!==0){z=v;y=b}
      else break
    }
    return {...p,x,y,z}
  }
  function change(w,patch,p,from){
    const next=generate({...w.cfg,...patch})
    const where=rooms.locate(w.rooms,p)
    const closing=['high','low'].includes(where?.id)&&w.rooms[where.id]&&!next.rooms[where.id]
    if(!closing&&valid(next,p))return {world:next,pose:{...p},relocated:false}
    if(['high','low'].includes(where?.id)){
      require(from,'Leave the passage before closing it. The side of entry is unknown.')
    }
    let candidate=where&&rooms.recover?.(w.rooms,next.rooms,p,from)
    if(!where){
      const options=Object.values({...next.land.spots,...next.rooms.spots})
        .filter(q=>Math.abs(p.y-q.y)<.1&&valid(next,q))
        .sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))
      candidate=options[0]
    }
    require(valid(next,candidate),'No safe return on this landing. Move clear before making this edit.')
    const {x,y,z}=candidate
    return {world:next,pose:{...p,x,y,z},relocated:true,target:candidate.label||'a clear landing'}
  }
  function save(w){
    const text=JSON.stringify({format,version,survey:w})
    require(text.length<=maxFileSize,'The current survey is too large.')
    return text
  }
  function open(file){
    require(file?.format===format&&file.version===version&&file.survey?.cfg,'Unknown district version.')
    const fresh=generate(file.survey.cfg)
    require(same(file,JSON.parse(save(fresh))),'This file does not match the generated survey. Your town is unchanged.')
    return fresh
  }
  return {generate,height,valid,move,change,save,open}
}
