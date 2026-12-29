import * as T from 'three'
import { rng } from '../generation/random.mjs'
import { Kit } from './kit.mjs'
import { climate } from '../animation/light.mjs'
import { landscape } from './landscape.mjs'
import { buildLandmark } from './architecture/building.mjs'
import { settlement } from './settlement.mjs'
import { connections, machinery } from './transit.mjs'
import { waterfront } from './harbor.mjs'

export function stage(canvas) {
  const renderer = new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(54,1,.14,1150)
  const sky=new T.HemisphereLight(), sun=new T.DirectionalLight()
  sun.castShadow=true
  sun.target.position.set(0,16,-10)
  Object.assign(sun.shadow.camera,{near:1,far:900,left:-198,right:198,top:198,bottom:-198})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.bias=-.00017
  sun.shadow.normalBias=.125
  const group=new T.Group()
  scene.add(sky,sun,sun.target,group)
  const grain=document.createElement('canvas')
  grain.width=grain.height=256
  const g=grain.getContext('2d'),r=rng('paper')
  g.fillStyle='white'
  g.fillRect(0,0,256,256)
  for(let i=0;i<7000;i++) {
    g.fillStyle=r.pick(['#68301718','#2a172416','#f0822f19'])
    g.fillRect(r()*256,r()*256,i%9?2:14,2)
  }
  const tex=new T.CanvasTexture(grain)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(.19,.19)
  const common={vertexColors:true,side:T.DoubleSide}
  const materials={
    wood:new T.MeshLambertMaterial({...common,map:tex}),
    glass:new T.MeshPhongMaterial({...common,transparent:true,opacity:.38,depthWrite:false}),
    glow:new T.MeshBasicMaterial(common)
  }
  const weather=climate({scene,renderer,camera,sky,sun,group})
  const metrics={}
  let animateTransit, monochrome=false
  const clay=new T.MeshLambertMaterial({color:'#aaa8a2',side:T.DoubleSide})
  const paving=new T.MeshLambertMaterial({color:'#59585a',side:T.DoubleSide})
  function clear() {
    for(const m of group.children)m.geometry.dispose()
    group.clear()
  }
  function load(w) {
    const start=performance.now()
    clear()
    const k=new Kit()
    landscape(k,w)
    settlement(k,w)
    connections(k,w)
    waterfront(k,w)
    for(const b of w.buildings)if(b.landmark)buildLandmark(k,b)
    for(const mesh of k.meshes({...materials,paving:materials.wood})) {
      mesh.castShadow=mesh.material===materials.wood
      group.add(mesh)
    }
    animateTransit=machinery(w,materials,group)
    weather.load(w)
    renderer.shadowMap.needsUpdate=true
    metrics.buildMs=Math.round(performance.now()-start)
  }
  function draw(p,time) {
    const a=canvas.width/canvas.height
    camera.near=p.eye>78?2:.13
    camera.aspect=a
    camera.fov=Math.min(110,Math.max(p.fov,Math.atan(.74/a)*360/Math.PI))
    camera.updateProjectionMatrix()
    camera.position.set(p.x,p.eye,p.z)
    camera.rotation.set(p.pitch,-p.yaw,0,'YXZ')
    animateTransit?.()
    weather.draw(p,time)
    if(monochrome){
      const source=group.children.map(mesh=>mesh.material)
      for(const mesh of group.children)mesh.material=mesh.name==='paving'?paving:clay
      try{renderer.render(scene,camera)}
      finally{group.children.forEach((mesh,i)=>mesh.material=source[i])}
    }else renderer.render(scene,camera)
    const {triangles,calls}=renderer.info.render
    const {geometries,textures}=renderer.info.memory
    Object.assign(metrics,{triangles,calls,geometries,textures,width:canvas.width,height:canvas.height})
  }
  function dispose() {
    weather.dispose()
    clear()
    for(const m of Object.values(materials))m.dispose()
    clay.dispose()
    paving.dispose()
    tex.dispose()
    sun.shadow.dispose()
    renderer.dispose()
  }
  return {load,draw,dispose,metrics,resize:(x,y)=>renderer.setSize(x,y,false),
    gray(on){monochrome=on},light(mode){weather.set(mode);renderer.shadowMap.needsUpdate=true}}
}
