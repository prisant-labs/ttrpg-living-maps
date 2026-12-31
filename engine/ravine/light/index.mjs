import * as T from 'three'
import {survey,drawLight} from './field.mjs'
import {air} from './air.mjs'
import {applySurfaces} from './surface.mjs'
import {resolve} from './weather.mjs'

export {resolve} from './weather.mjs'

export function install(renderer,scene,camera,cfg={}){
  const previous={background:scene.background,fog:scene.fog}
  const shadows=renderer.shadowMap
  const saved={enabled:shadows.enabled,type:shadows.type,autoUpdate:shadows.autoUpdate,needsUpdate:shadows.needsUpdate}
  const physical=survey(scene,cfg.sunDirection)
  const group=new T.Group()
  group.name='Light through the district'
  const weather=air(group,physical,scene,renderer)
  const restore=applySurfaces(scene,weather.uniforms)
  const sky=new T.HemisphereLight(),sun=new T.DirectionalLight()
  const work=physical.lamp?new T.PointLight('#ffb362',0,27,2):null
  if(work){
    work.position.copy(physical.lamp)
    work.castShadow=true
    work.shadow.camera.layers.set(30)
    work.shadow.mapSize.set(512,512)
    work.shadow.camera.near=.14
    work.shadow.camera.updateProjectionMatrix()
    work.shadow.normalBias=.038
    work.shadow.bias=-.00015
    group.add(work)
  }
  sun.target.position.set(-10,0,32)
  sun.position.copy(sun.target.position).addScaledVector(physical.source,346.59)
  sun.castShadow=true
  const shadow=sun.shadow
  shadow.camera.layers.set(30)
  Object.assign(shadow.camera,{near:40,far:620,left:-138,right:138,top:138,bottom:-138})
  shadow.camera.updateProjectionMatrix()
  const dim=Math.min(renderer.capabilities?.maxTextureSize??3072,3072)
  shadow.mapSize.set(dim,dim)
  // Keep the depth and normal offsets below the 0.15 ft seam tolerance.
  shadow.bias=-.000093
  shadow.normalBias=.081
  shadow.radius=.83
  Object.assign(shadows,{enabled:true,type:T.PCFShadowMap,autoUpdate:false,needsUpdate:true})
  group.add(sun,sun.target,sky,physical.casters)
  scene.add(group)
  scene.fog=null
  scene.background=new T.Color()
  const amber=new T.Color(),ground=new T.Color(),blue=new T.Color()
  let state,disposed=false
  function update(options={}){
    if(disposed)throw Error('Lighting stage has been disposed')
    const s=resolve(options)
    const {x,y,z}=camera.position
    const ev=s.exposure??(s.motion&&!s.gray?.42*physical.shelter(x,y,z):0)
    state={...s,exposure:ev}
    weather.update(camera,s,ev)
    const u=weather.uniforms
    scene.background.copy(u.cutHaze.value)
    sun.color.copy(u.cutBeam.value)
    sky.color.set(s.dusk?'#999fed':'#b2d4ff')
    sky.groundColor.set(s.dusk?'#dd8474':'#99adcb')
    if(s.day)sun.color.set('#fff0d6')
    if(!s.dusk){
      sky.color.lerp(blue.set('#e0f0ff'),s.part)
      sky.groundColor.lerp(ground.set('#ffd4ab'),s.part)
      if(!s.day)sun.color.lerp(amber.set('#fff0c6'),.22)
    }
    sky.intensity=1.85*s.sky
    sun.intensity=3.76*s.sun
    if(work)work.intensity=s.lamp*92
    if(s.gray){
      sky.color.set('#f5f6fa');sky.groundColor.set('#dfddd9');sun.color.set('#fffaf5')
    }
    return state
  }
  update({weather:cfg.wave===13?'clearing':'day'})
  function dispose(){
    if(disposed)return
    disposed=true
    group.removeFromParent()
    restore()
    weather.dispose()
    physical.dispose()
    sun.shadow.dispose()
    work?.shadow.dispose()
    Object.assign(scene,previous)
    Object.assign(shadows,saved)
  }
  return {update,dispose,inspect:physical.inspect,
    draw(ctx,view){drawLight(ctx,physical,state,view)},
    get state(){return {...state}}
  }
}
