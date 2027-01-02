import {Group,LoadingManager} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {verifyModule} from '../modules.mjs'
import {moduleCache} from './modules.mjs'
import {requireModule as check} from './modules-manifest.mjs'
import {assessPorch,stonePosition} from './fit.mjs'
import {prepareThresholdScan} from './threshold-scan.mjs'
import {bakeTexture,sha,decode} from './maps.mjs'
export {assessPorch,assessPorchSurvey,porchFixture} from './fit.mjs'

const manifestPin='484b45ad7d3b880ec43a5a0fc0d5777fe8ac25f5ae090a5c46a668bfb194c374'
function meshes(root,fn){root.traverse(o=>{if(o.isMesh)fn(o)})}
function releaseScan(root){
  const resources=new Set()
  meshes(root,o=>{resources.add(o.geometry);resources.add(o.material)})
  resources.forEach(v=>v.dispose())
}
async function parseScan(scan,socket){
  const fit=await prepareThresholdScan(socket,scan.entry,scan.rights,decode(scan.data,13116),verifyModule)
  check(fit.eligible,'scan rejected')
  const manager=new LoadingManager()
  manager.setURLModifier(()=>{throw Error('External file prohibited')})
  const {scene}=await new GLTFLoader(manager).parseAsync(fit.bytes.buffer,'')
  scene.name='Module moon-rock-01'
  scene.position.fromArray(stonePosition)
  meshes(scene,o=>{o.userData.skipThresholdLight=true})
  return scene
}

// One kit per viewer. A newer placement on the same parent supersedes work
// in flight. The host retires its previous complete item after the new one is
// ready, allowing lighting to detach before any underlying resource is freed.
export function createPorchKit(input){
  check(input?.version===1,'unknown kit')
  const pack=structuredClone(input)
  const cache=moduleCache(pack,'offline'),users=new Set(),latest=new WeakMap()
  const extras=new Map()
  let closed=false,verified
  function shared(key,load,release,undo){
    let asset=extras.get(key)
    if(!asset){
      asset={count:0,ready:load()}
      extras.set(key,asset)
    }
    asset.count++
    undo.push(()=>{
      if(--asset.count===0){
        extras.delete(key)
        asset.ready.then(release,()=>{})
      }
    })
    return asset.ready
  }
  async function place(parent,source,options={}){
    check(!closed && parent?.isObject3D,'invalid view')
    const ticket={},signal=options.signal,owner=parent.parent
    latest.set(parent,ticket)
    const socket=structuredClone(source),fit=assessPorch(pack,socket,options)
    if(!fit.eligible)throw Error(fit.reason)
    const root=new Group(),undo=[],leaves=[]
    const {code,parts,warnings}=fit
    let {detail,stone}=fit
    function dispose(){
      if(!users.delete(dispose))return
      root.removeFromParent()
      root.clear()
      for(const cleanup of undo.reverse())cleanup()
    }
    function active(){
      check(!closed && parent.parent===owner && users.has(dispose) &&
        !signal?.aborted && latest.get(parent)===ticket,
        'placement cancelled')
    }
    function setOpen(fraction){
      check(users.has(dispose) && Number.isFinite(fraction) && fraction>=0 && fraction<=1,
        'invalid door fraction')
      for(const leaf of leaves)leaf.setFraction(fraction)
    }
    async function mount(spec){
      const handle=cache.mount(root,spec.id,spec)
      undo.push(handle.dispose)
      if(spec.kind==='leaf')leaves.push(handle)
      const item=await handle.ready
      check(item,'cancelled load')
      return item
    }
    users.add(dispose)
    try{
      active()
      verified??=sha(new TextEncoder().encode(JSON.stringify(pack.manifest)))
      check(await verified===manifestPin,'unreviewed porch manifest')
      active()
      const frame=await mount(parts[0])
      for(const spec of parts.slice(1)){
        active()
        if(spec.kind==='stone' && stone==='scan'){
          try{
            const model=await shared('scan',()=>parseScan(pack.scan,socket),releaseScan,undo)
            active()
            root.add(model.clone(true))
            continue
          }catch{active();stone='authored';warnings.push('Scan failed, using authored stone')}
        }
        try{await mount(spec)}
        catch(error){
          active()
          if(spec.kind==='leaf')throw error
          if(spec.kind==='stone')stone='none'
          warnings.push('Skipped '+spec.kind)
        }
      }
      if(detail==='baked'){
        const texture=kind=>shared(code+kind,()=>bakeTexture(pack.maps,code,kind),m=>m.dispose(),undo)
        try{
          active()
          const normal=await texture('normal')
          active()
          const cavity=fit.cavity?await texture('cavity'):null
          active()
          meshes(frame,o=>{
            o.userData.skipThresholdLight=true
            const material=o.material.clone()
            material.normalMap=normal
            if(cavity){material.aoMap=cavity;material.aoMapIntensity=.42}
            o.material=material
            undo.push(()=>material.dispose())
          })
        }catch{active();detail='low';warnings.push('Relief unavailable, using plain low frame')}
      }
      meshes(root,o=>{
        o.userData.surface=o.material.name
        o.userData.exterior=true
      })
      active()
      parent.add(root)
      active()
      return {root,detail,stone,warnings,setOpen,dispose}
    }catch(error){dispose();throw error}
  }
  return {place,dispose(){
    closed=true
    for(const cleanup of users)cleanup()
    cache.dispose()
  }}
}
