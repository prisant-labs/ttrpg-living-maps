import {checkLandscape} from './landscape-model.mjs'

// Local winter overlay. A record contains the survey and is private to its
// editor. Only strokes are replayed. Neither support nor movement reads them.
const format='snow-tracks/1'
const freeze=Object.freeze
const finite=Number.isFinite
function requireValid(ok){
  if(!ok)throw new RangeError('Invalid winter track record or stroke budget')
}
function shape(value,...keys){
  return value && Object.getPrototypeOf(value)===Object.prototype &&
    Object.keys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k))
}
function stroke(path,read=false){
  requireValid(Array.isArray(path)&&path.length>=2&&path.length<=256)
  return freeze(Array.from(path,p=>{
    requireValid((!read||shape(p,'x','z'))&&finite(p?.x)&&finite(p?.z))
    return freeze({x:p.x,z:p.z})
  }))
}

// Keep the residual spacing across vertices. Alternating feet land 10 cm
// either side of the centreline, with a two-foot stride between stamps.
function walk({kind,path},stamp){
  const boot=kind==='boot',spacing=boot ? .6096 : .30
  let next=0,step=0
  for(let i=1;i<path.length;i++){
    const a=path[i-1],dx=path[i].x-a.x,dz=path[i].z-a.z
    const length=Math.hypot(dx,dz)
    if(!length)continue
    const yaw=Math.atan2(dx,dz)
    while(next<=length+1e-9){
      const offset=boot?(step++%2?-.10:.10):0
      stamp(a.x+(dx*next+dz*offset)/length,a.z+(dz*next-dx*offset)/length,yaw,kind)
      next+=spacing
    }
    next-=length
  }
}

export function snowTracks(world,land,saved=null){
  checkLandscape(land,world)
  requireValid(land?.state.season==='winter')
  const survey=JSON.stringify([world,land.state])
  if(saved!==null)requireValid(shape(saved,'format','survey','edits')&&
    saved.format===format&&saved.survey===survey)

  function replay(input){
    checkLandscape(land,world)
    requireValid(Array.isArray(input)&&input.length<=16)
    let length=0
    const edits=freeze(Array.from(input,e=>{
      requireValid(shape(e,'kind','path')&&['boot','cut'].includes(e.kind))
      const path=stroke(e.path,true)
      for(const [i,p] of path.entries()){
        const {west,east,north,south}=world.bounds
        requireValid(p.x>=west&&p.x<=east&&p.z>=north&&p.z<=south)
        if(i)length+=Math.hypot(p.x-path[i-1].x,p.z-path[i-1].z)
      }
      requireValid(length<=4096)
      return freeze({kind:e.kind,path})
    }))
    // Surface cells index one visible mark per tenth of a metre. A single
    // pass can only compress a cell once even where adjacent cuts overlap.
    const key=(x,z)=>Math.round(x*10)+','+Math.round(z*10)
    const depths=new Map(),points=new Map()
    function snow(x,z){
      const s=land.at(x,z)
      return s.ground===null||s.water!==null||s.sheltered?0:s.snow
    }
    function at(x,z){
      requireValid(finite(x)&&finite(z))
      return snow(x,z)*(depths.get(key(x,z))??1)
    }
    for(const edit of edits){
      const touched=new Set()
      walk(edit,(x,z,yaw,kind)=>{
        const s=land.at(x,z)
        if(!s.snow||s.ground===null||s.water!==null||s.sheltered)return
        points.set(key(x,z),{x,z,y:s.ground,yaw,kind,snow:s.snow})
        const radius=kind==='boot'?1:4
        for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
          if(i*i+j*j<=radius*radius)touched.add(key(x+i/10,z+j/10))
        }
      })
      for(const cell of touched){
        const d=depths.get(cell)??1
        depths.set(cell,edit.kind==='cut'?Math.min(d,.05):d*.65)
      }
    }
    const marks=freeze(Array.from(points,([cell,{snow,...p}])=>freeze({...p,remaining:snow*depths.get(cell)})))
    const append=(kind,path)=>replay([...edits,{kind,path:stroke(path)}])
    return freeze({marks,count:edits.length,record:freeze({format,survey,edits}),at,
      boot:path=>append('boot',path),cut:path=>append('cut',path),
      undo:()=>replay(edits.slice(0,-1)),clear:()=>replay([])})
  }
  return replay(saved===null?[]:saved.edits)
}
