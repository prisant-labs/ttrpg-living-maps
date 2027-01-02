import * as T from 'three'
import {plainTown} from './plain.mjs'
import {compose} from '../../engine/settlements/scene.mjs'
import {makeFinish} from '../../engine/settlements/finish.mjs'
import {route,edit} from '../../engine/settlements/model.mjs'
import {ashbell} from '../../examples/settlements.mjs'
import port from '../../examples/port-settlement.json'
import trindle from '../../examples/trindle-chalk.json'

const canvas=document.querySelector('canvas')
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.07
const frames={},evidence={}
function capture(key,w,options,compare=false,grade=false){
  const width=compare?1600:940,height=compare?750:600
  renderer.setSize(width,height)
  const rig=compose(w)
  rig.aim(options,width/height)
  const {scene,camera}=rig
  evidence[key]={world:w.id,sites:w.sites.length,dimensions:[width,height],
    eye:camera.position.toArray(),orientation:camera.quaternion.toArray(),fov:camera.fov}
  function save(tag){frames[tag]=canvas.toDataURL('image/jpeg',.92)}
  if(compare){
    const plain=plainTown(w,scene)
    renderer.render(plain,camera)
    save(key+'Base')
    plain.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.shadow?.dispose()})
  }
  renderer.render(scene,camera);save(key)
  if(grade){
    const finish=makeFinish(renderer,scene,camera)
    finish.render(false);save(key+'Glow');finish.dispose()
  }
  rig.dispose()
}
const walk={mode:'walk',path:route(port,'inside')}
capture('street',port,{...walk,distance:43,yaw:-.26,pitch:.08},true)
capture('quay',port,{mode:'air',zoom:2.22,pitch:.47,yaw:-.38,focus:'inn'},true)
capture('hills',trindle,{mode:'air',zoom:1.34,pitch:.72,yaw:.26},true)
capture('night',port,{...walk,distance:83,yaw:Math.PI,dusk:true},false,true)
for(const style of ['elven','dwarven','gnomish']){
  const town=edit(ashbell(),'guild',{culture:style})
  capture(style,town,{mode:'air',zoom:10,pitch:.27,yaw:-.61,focus:'guild'})
}
renderer.dispose()
window.evidence=evidence
window.framesReady=frames
