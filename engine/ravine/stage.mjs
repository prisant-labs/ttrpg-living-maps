import * as T from 'three'
import * as district from './district/index.mjs'
import * as rooms from './rooms/index.mjs'
import { install, resolve } from './light/index.mjs'
import { survey, drawLight } from './light/field.mjs'

// The projection and exact ray are independent of WebGL. The map can be
// the only edition used, including when the graphics context is lost.
function paperLighting(scene){
  const field=survey(scene)
  let state
  return {
    update(opt){state=resolve(opt)},
    draw(ctx,v){drawLight(ctx,field,state,v)},
    inspect:field.inspect,
    dispose:field.dispose
  }
}

export const overlook=()=>({x:0,y:5,z:30,angle:.19,tilt:.76,radius:230})
export function stage(canvas){
  const renderer=canvas?new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true}):null
  const camera=new T.PerspectiveCamera(54,1,.14,1300)
  const ray=new T.Raycaster()
  const center=new T.Vector3()
  const gray=new T.MeshStandardMaterial({color:0xbeb9ad,side:T.DoubleSide})
  let scene,land,shop,lighting,world,muted=false,section='all'
  const metrics={}
  const replaced=new Map()
  function neutral(value){
    if(value===muted)return
    muted=value
    if(!value){
      for(const [mesh,m] of replaced)mesh.material=m
      replaced.clear()
    }else for(const root of [land,shop])root.traverse(obj=>{
      if(!obj.isMesh||obj.material.transparent||obj.material.isShaderMaterial)return
      replaced.set(obj,obj.material)
      obj.material=gray
    })
  }
  function cut(level){
    if(section===level)return
    section=level
    rooms.cut?.(shop,level)
    land.traverse(node=>{if(node.userData.roof)node.visible=level==='all'})
  }
  function clear(){
    if(!scene)return
    neutral(false)
    lighting?.dispose()
    const materials=new Set(),shapes=new Set(),textures=new Set()
    for (const root of [land,shop])root?.traverse(mesh=>{
      if(mesh.geometry)shapes.add(mesh.geometry)
      if(mesh.isInstancedMesh)mesh.dispose()
      for (const mat of [mesh.material].flat())if(mat)materials.add(mat)
    })
    for(const m of materials){
      for(const a of Object.values(m))if(a?.isTexture)textures.add(a)
      m.dispose()
    }
    for(const g of shapes)g.dispose()
    for(const t of textures)t.dispose()
    scene.clear()
    renderer?.renderLists.dispose()
    section='all'
    lighting=world=scene=shop=land=null
  }
  function load(w){
    if(w===world)return
    const t=performance.now()
    const outer=district.build(w.land,w.cfg)
    const buildings=rooms.build(w.rooms,w.cfg)
    clear()
    scene=new T.Scene()
    land=outer;shop=buildings
    scene.add(land,shop)
    scene.updateMatrixWorld(true)
    lighting=renderer?install(renderer,scene,camera,w.cfg):paperLighting(scene)
    world=w
    metrics.buildMs=Math.round(performance.now()-t)
  }
  function draw(w,opt){
    load(w)
    const {mode,pose,orbit,width,height,level,gray:mono,cutaway,weather,seconds}=opt
    const high=mode==='high'
    neutral(mono)
    cut(cutaway&&high?(level==='lower'?'lower':'upper'):'all')
    const density=Math.min(opt.quality==='low'?1:1.6,devicePixelRatio||1)
    const widthPx=Math.round(width*density),heightPx=Math.round(height*density)
    if(widthPx!==canvas.width||heightPx!==canvas.height)renderer.setSize(widthPx,heightPx,false)
    camera.aspect=width/height
    camera.near=high?.5:.09
    if(high){
      const {x,y,z,radius,angle,tilt}=orbit
      const r=radius*Math.max(1,Math.min(1.74,.96/camera.aspect))
      camera.fov=52
      camera.position.set(x+r*Math.cos(tilt)*Math.sin(angle),y+r*Math.sin(tilt),z+r*Math.cos(tilt)*Math.cos(angle))
      center.set(x,y,z)
      camera.lookAt(center)
    }else{
      camera.fov=camera.aspect<1?85:71
      camera.position.set(pose.x,pose.y+5.5,pose.z)
      camera.rotation.set(pose.pitch,-pose.yaw,0,'YXZ')
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    district.update?.(land,opt.motion?seconds:0,weather)

    lighting.update(opt)
    renderer.render(scene,camera)
    const {render,memory}=renderer.info
    Object.assign(metrics,{width:widthPx,height:heightPx,triangles:render.triangles,calls:render.calls,
      geometries:memory.geometries,textures:memory.textures})
  }
  function pick(u,v){
    if(!scene)return null
    ray.setFromCamera({x:u*2-1,y:1-2*v},camera)
    const hit=ray.intersectObjects([land,shop],true).find(({object})=>{
      for(let obj=object;obj;obj=obj.parent)if(!obj.visible)return false
      return true
    })
    if(!hit)return null
    const {x,y,z}=hit.point
    return {x,y,z}
  }
  function sun(ctx,w,opt){
    load(w)
    lighting.update(opt)
    const receivers=[
      {x0:-54,x1:54,z0:18,z1:30,y:.12}
    ]
    if(opt.level!=='lower')receivers.push({x0:-54,x1:54,z0:-30,z1:-18,y:10.12})
    if(opt.level==='upper')receivers.shift()
    if(opt.level==='lower'){
      const s=w.rooms.sample,bench=w.rooms.objects.find(o=>o.kind==='finish')
      receivers.push({x0:-17.5,x1:17.5,z0:-17.5,z1:17.5,y:.13})
      if(bench)receivers.push({...bench,y:s.y+.08})
    }
    lighting.draw(ctx,{...opt,receivers})
  }
  return {load,draw,pick,metrics,sun,inspect:(...xyz)=>lighting?.inspect(...xyz),
    dispose(){clear();gray.dispose();renderer?.dispose()}}
}
