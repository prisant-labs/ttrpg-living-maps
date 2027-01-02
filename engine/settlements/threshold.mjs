import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {verifyModule} from './modules.mjs'
import {roomLayout} from './detail-walk-layout.mjs'

// A kit is owned by one view. A frame and its eave are shared by exact clones
// in that view. No URL or module name comes from the editable survey.
export function sockets(world) {
  const out=[]
  for(const site of world.sites){
    const theta=-(site.angle??0)*Math.PI/180
    for(const {side,id} of roomLayout(site,world.nodes).doors){
      if((side%2?site.d:site.w)<4.25)continue
      const {x,y,z}=world.nodes.find(n=>n.id===id)
      out.push({id,x,y,z,angle:theta+side*Math.PI/2})
    }
  }
  return out
}
const decode=encoded=>Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
function dispose(root){
  const objects=new Set()
  root.traverse(o=>{if(o.isMesh){objects.add(o.geometry);objects.add(o.material)}})
  for(const item of objects)item.dispose()
  root.removeFromParent()
}
export function validateSocket({frame,unit,up,exterior,revision}){
  if(unit!=='m'||up!=='+Y'||exterior!=='+Z'||revision!==1||
      frame.width!==2||frame.height!==2.45)throw Error('Socket mismatch')
  for(const [key,file,w,h] of [['high','frame-200.glb',1.29,2.7],['low','frame-200-low.glb',1.29,2.7],['eave','eave-200.glb',1.485,3.175772]]){
    const {bounds:[lo,hi],file:name}=frame[key]
    if(name!==file||lo[0]!==-w||hi[0]!==w||Math.abs(hi[1]-h)>1e-5||
        lo[1]<(key==='eave'?2.24:-.09)||lo[2]<-.23||hi[2]>.9)throw Error('Module does not fit '+key)
  }
}
export async function loadThreshold(pack,kind,prop=''){
  validateSocket(pack)
  const {frame}=pack
  if(!['high','low','baked'].includes(kind))throw Error('Unknown form')
  const root=new T.Group(),maps=[]
  // A CPU model may span multiple renderers. Release GPU allocations when
  // each renderer goes away, even while the source stays available.
  const release=()=>{dispose(root);for(const t of maps)t.dispose()}
  try{
    for(const entry of [kind==='high'?frame.high:frame.low,frame.eave]){
      const bytes=decode(pack.bytes[entry.file])
      await verifyModule(bytes,entry)
      const gltf=await new GLTFLoader().parseAsync(bytes.buffer,'')
      const part=gltf.scene
      root.add(part)
      part.traverse(o=>{
        if(!o.isMesh)return
        o.castShadow=o.receiveShadow=true
        // Reserve UV0 for the bake. Every part gets a second set in
        // metres, so grain and courses do not stretch with the opening.
        const uv=(o.geometry.attributes.uv1??o.geometry.attributes.uv).clone()
        const metres={stone:3.5,timber:1.16,slate:3,iron:2.2}[o.material.name]??1
        for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/metres,uv.getY(i)/metres)
        o.geometry.setAttribute('uv1',uv)
      })
      if(kind==='baked'&&entry===frame.low){
        for(const [slot,key] of [['normalMap','normal'],['aoMap','ao']]){
          const texture=await new T.TextureLoader().loadAsync('data:image/png;base64,'+pack.bytes[pack.maps[key].file])
          maps.push(texture)
          if(texture.image.width>1024||texture.image.height>1024)throw Error('Oversize bake')
          texture.flipY=false
          part.traverse(o=>{if(o.isMesh){
            o.material[slot]=texture
            o.material.aoMapIntensity=.42
          }})
        }
      }
    }
    if(prop){
      if(!['crafted','scan'].includes(prop))throw Error('Unknown prop')
      const {entry,data}=pack[prop]
      const bytes=decode(data)
      await verifyModule(bytes,entry)
      if(entry.file!=='stone.glb'||entry.bounds[0][0]<-.25||entry.bounds[1][0]>.25)throw Error('Stone fit')
      const stone=(await new GLTFLoader().parseAsync(bytes.buffer,'')).scene
      stone.position.set(-1.28,0,.63)
      stone.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
      root.add(stone)
    }
    return {root,release}
  }catch(e){release();throw e}
}

// All-or-nothing swaps keep the procedural lintel until every byte is ready.
export function changeKit(apply,fail){
  let revision=0,active
  return async load=>{
    const ticket=++revision
    const old=active
    active=null
    apply(null)
    old?.release()
    if(!load)return
    let result
    try{result=await load()}
    catch(e){if(ticket===revision)fail(e);return}
    if(ticket!==revision){result.release();return}
    active=result
    apply(result)
  }
}

export function installThreshold(scene,world,kit){
  const copies=[],clones=new Map(),channels=new Map()
  function useSurface(o){
    if(!o.isMesh||!o.geometry.attributes.uv1)return
    const original=o.material
    if(!clones.has(original)){
      const mat=original.clone()
      const slot={stone:'masonry',timber:'timber',slate:'roof',iron:'hardware'}[original.name]
      const source=slot&&scene.getObjectByName(slot)?.material
      for(const key of ['map','normalMap','roughnessMap']){
        const t=source?.[key]
        if(!t||mat[key])continue
        if(!channels.has(t)){
          const copy=t.clone()
          copy.channel=1
          copy.needsUpdate=true
          channels.set(t,copy)
        }
        mat[key]=channels.get(t)
      }
      if(mat.map)mat.color.multiplyScalar(1.47)
      clones.set(original,mat)
    }
    o.material=clones.get(original)
  }
  for(const s of sockets(world)){
    const group=kit.root.clone()
    group.name='Surround '+s.id
    group.position.set(s.x,s.y,s.z)
    group.rotation.y=s.angle
    group.traverse(useSurface)
    scene.add(group)
    copies.push(group)
  }
  return ()=>{
    for(const copy of copies)copy.removeFromParent()
    for(const mat of clones.values())mat.dispose()
    for(const t of channels.values())t.dispose()
    kit.release()
  }
}

export function photographicLight(scene,pack,{sky,iron}){
  const allocated=[]
  function map(id,hdr=false){
    const b=decode(pack[id])
    if(b.length!==65536)throw Error('Unexpected lighting sample')
    const t=hdr?new T.DataTexture(new Uint16Array(b.buffer),128,64,T.RGBAFormat,T.HalfFloatType):
      new T.DataTexture(b,128,128)
    allocated.push(t)
    if(hdr)t.mapping=T.EquirectangularReflectionMapping
    else{
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.minFilter=T.LinearMipmapLinearFilter
      t.generateMipmaps=true
      t.flipY=true
      if(id==='diff')t.colorSpace=T.SRGBColorSpace
    }
    t.magFilter=T.LinearFilter
    t.needsUpdate=true
    return t
  }
  let overcast,sunset
  const old=scene.environment, intensity=scene.environmentIntensity
  function release(){
    scene.environment=old;scene.environmentIntensity=intensity
    for(const t of allocated)t.dispose()
  }
  try{
    if(sky){overcast=map('overcast_soil_puresky',true);sunset=map('venice_sunset',true)}
    if(iron){
      const channels={map:map('diff'),normalMap:map('nor_gl'),roughnessMap:map('rough')}
      scene.traverse(o=>{
        if(!o.isMesh||o.name!=='hardware'||!o.material.isMeshStandardMaterial)return
        const {position:p,normal:n}=o.geometry.attributes
        const uv=new Float32Array(p.count*2)
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),z=p.getZ(i)
          uv[2*i]=(Math.abs(n.getX(i))>.7?z:x)/2.2
          uv[2*i+1]=(Math.abs(n.getY(i))>.7?-z:p.getY(i))/2.2
        }
        o.geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
        Object.assign(o.material,channels,{metalness:.61,roughness:.79,needsUpdate:true})
        o.material.color.setScalar(2.1)
        o.material.normalScale.setScalar(.64)
      })
    }
  }catch(error){release();throw error}
  return {release,update({sheltered,dusk,weather}){
    if(!sky)return
    scene.environment=sheltered?null:dusk&&weather!=='rain'?sunset:overcast
    scene.environmentIntensity=dusk?.24:.44
  }}
}
