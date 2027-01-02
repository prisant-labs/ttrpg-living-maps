import {makeFinish} from './finish.mjs'
import * as T from 'three'
import {sample,length} from './walk.mjs'
import {validate} from './model.mjs'
import {buildings} from './scene-city.mjs'
import {forge} from './scene-mesh.mjs'
import {makeSky} from './scene-sky.mjs'
import {footprint, landscape, water} from './scene-ground.mjs'

function build(scene,world,box,kit){
  // Bound generated facets before allocating the first vertex. Surveys beyond
  // the interactive budget can still be read and studied on the chart.
  const complexity=world.sites.reduce((n,s)=>n+s.floors*(1+(s.w+s.d)/24),0)
  if(complexity>550||world.edges.length>180)
    throw new RangeError('Survey exceeds the 3D preview budget. Use the chart.')
  const g=forge(scene)
  const barriers=landscape(g,scene,world,box,kit.planting,kit.seasonalClosures)
  water(g,world.water)
  const city=kit.city??buildings
  city(g,world,box.bottom)
  kit.dress?.(g,world)
  g.finish()
  return barriers
}

function release(scene){
  scene.traverse(o=>{
    o.geometry?.dispose()
    o.material?.dispose()
    o.shadow?.dispose()
  })
  scene.clear()
}

// Geometry construction and camera setup also run without a WebGL context.
// The composer is disposable, owns its resources and never edits the survey.
export function compose(world,kit={}){
  validate(world)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const box=footprint(world),{cx,cz,y,span,high,low}=box
  const barriers=build(scene,world,box,kit)
  const sky=makeSky(),uniform=sky.material.uniforms
  const sun=new T.DirectionalLight(0xffdeaa),fill=new T.HemisphereLight(0xe0efff,0xffdea9)
  const hearth=new T.PointLight(0xff9a41,0,8)
  scene.add(sky,fill,sun,sun.target,hearth)
  scene.fog=new T.Fog(0xd8e8e8,span*.66,span*3.75)
  sun.target.position.set(cx,y,cz)
  sun.castShadow=true
  const r=span*.77+(high-low)*.5
  Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:.1,far:r*5})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.bias=-.00008
  sun.shadow.normalBias=.065
  const light=scene.getObjectByName('glass')
  const marker=new T.Group()
  scene.add(marker)
  const pin=forge(marker)
  pin.use('glass')
  pin.lathe(0xfff4af,0,.05,0,.23,.23,.28,8)
  pin.lathe(0xd54224,0,.45,0,.05,1,1.85,6)
  pin.lathe(0xffed8c,0,2.29,0,1,0,.83,6)
  pin.finish()

  const effects=kit.install?.(scene,world)
  function aim(state,aspect){
    const {mode='air',yaw=0,pitch=mode==='walk'?0:.65,zoom=1,path=[],distance=0,closed=[],dusk=false,focus=null}=state
    const walk=mode==='walk' && path.length
    for(const [id,group] of barriers)group.visible=closed.includes(id)
    const site=focus&&world.sites.find(s=>s.id===focus)
    const markerPose=!walk&&path.length?state.position??sample(path,distance):null
    marker.visible=!!markerPose
    if(markerPose){
      marker.position.set(markerPose.x,markerPose.y,markerPose.z)
      marker.scale.setScalar(Math.max(1,span/110/zoom))
    }
    camera.aspect=aspect
    camera.near=walk ? .045 : Math.max(.25,span*.009/zoom)
    camera.far=Math.max(span*15,(high-low)*5,1000)
    camera.fov=walk?T.MathUtils.clamp(71/zoom,40,90):43
    hearth.intensity=0
    if(walk){
      const p=sample(path,distance)
      const ahead=sample(path,Math.min(length(path),distance+1))
      const incline=Math.atan2(ahead.y-p.y,Math.hypot(ahead.x-p.x,ahead.z-p.z))
      camera.position.set(p.x,p.y+1.65,p.z)
      const room=world.sites.find(s=>s.doors.length && Math.hypot(p.x-s.x,p.z-s.z)<Math.max(s.w,s.d)*.51)
      if(room){
        hearth.position.set(room.x,room.y+2.25,room.z)
        hearth.intensity=32
      }
      camera.rotation.set(Math.min(1.53,Math.max(-1.53,pitch+incline*.8)),-(p.yaw+yaw),0,'YXZ')
    }else{
      const tx=site?site.x:cx,ty=site?site.y+site.floors*1.68:y,tz=site?site.z:cz
      const depth=(span*.56+(high-low)*.18)/Math.tan(camera.fov*Math.PI/360)
      const distance=depth/Math.min(1,aspect)/zoom
      camera.position.set(tx+distance*Math.sin(yaw)*Math.cos(pitch),ty+distance*Math.sin(pitch),tz+distance*Math.cos(yaw)*Math.cos(pitch))
      camera.lookAt(tx,ty,tz)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    uniform.keyDir.value.set(-.65,dusk?.32:.88,.53).normalize()
    uniform.day.value=dusk ? .29 : 1
    uniform.noon.value=dusk?0:.9
    sun.position.copy(uniform.keyDir.value).multiplyScalar(r*2.2).add(sun.target.position)
    sun.color.setHex(dusk?0xff9957:0xffe6bb)
    sun.intensity=dusk?1.1:2.55
    fill.color.setHex(dusk?0x8bb7ff:0xd5e7ff)
    fill.groundColor.setHex(dusk?0xc98596:0xffd8bd)
    fill.intensity=dusk?1.07:1.64
    if(light)light.material.color.setScalar(dusk?2.5:.95)
    scene.fog.color.setHex(dusk?0x9e859e:0xd9e5dc)
    uniform.haze.value.copy(scene.fog.color)
    scene.fog.near=walk?span*.12:Math.max(0,camera.position.distanceTo(sun.target.position)-span*.26)
    scene.fog.far=scene.fog.near+span*(walk?1.3:2.55)
    effects?.update(state,camera,uniform)
  }
  return {scene,camera,aim,after:effects?.after,dispose(){effects?.dispose();release(scene)}}
}

// A study rebuilds scenes on one canvas. Keep the renderer's GL defaults
// alive across rebuilds and let its owner close it when the canvas retires.
export function createScene(canvas,world,kit={},owner){
  const view=compose(world,kit)
  let renderer
  try{
    renderer=owner?.renderer??new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
    if(owner)owner.renderer=renderer
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    renderer.shadowMap.autoUpdate=false
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.07
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio||1,kit.pixelRatio??1.5))
  }catch(error){
    view.dispose()
    throw error
  }
  const finish=makeFinish(renderer,view.scene,view.camera)
  let previousLight,lens,lensFailed=false
  return {
    draw(state){
      const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight)
      const ratio=renderer.getPixelRatio()
      if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio))
        renderer.setSize(width,height,false)
      view.aim(state,width/height)
      const light=JSON.stringify([state.dusk,state.closed,state.open])
      renderer.shadowMap.needsUpdate=light!==previousLight
      renderer.info.autoReset=false
      renderer.info.reset()
      let applied=false
      if(kit.lens&&state.lens&&!lensFailed){
        try{
          lens??=kit.lens(renderer,view.scene,view.camera)
          applied=lens.draw(state.lens)
          if(!applied)lensFailed=true
        }catch{lens?.dispose();lens=null;lensFailed=true}
      }
      if(!applied){
        if(state.grade)finish.render(width<700)
        else renderer.render(view.scene,view.camera)
        view.after?.(renderer)
      }
      previousLight=light
      return {applied,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
        textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,
        camera:[...view.camera.position.toArray(),...view.camera.quaternion.toArray(),view.camera.fov]}
    },
    dispose(){
      lens?.dispose();finish.dispose();view.dispose()
      if(owner)renderer.renderLists.dispose()
      else renderer.dispose()
    }
  }
}
