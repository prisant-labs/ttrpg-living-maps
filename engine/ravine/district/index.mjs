import {DoubleSide,Group,MeshLambertMaterial,Color} from 'three'
import {Kit} from '../../rendering-3d/kit.mjs'
import {stonework} from './stone.mjs'
import {mill,buttresses,axle} from './mill.mjs'
import {canyon,cascade} from './narrows.mjs'
import {workshops} from './workshops.mjs'

export {generate,height,pin} from './survey.mjs'
export {draw} from './map.mjs'
export {update} from './narrows.mjs'

export function build(d){
  const group=new Group()
  group.name='Quench Cut · ravine'
  const solid=new Kit(),roof=new Kit(),wheel=new Kit()
  mill(solid,wheel)
  buttresses(solid,d)
  stonework(solid,d)
  canyon(solid,d)
  workshops(solid,roof,d)
  cascade(solid,d)
  const surface=new MeshLambertMaterial({vertexColors:true,side:DoubleSide})
  const water=new MeshLambertMaterial({vertexColors:true,side:DoubleSide,emissive:new Color('#164654')})
  for(const batch of [solid,roof,wheel]){
    const materials=Object.fromEntries(Object.keys(batch.batches).map(key=>
      [key,['water','current','spume','ribbon'].includes(key)?water:surface]))
    for(const mesh of batch.meshes(materials)){
      if(mesh.material===water){
        mesh.userData.water=true
        mesh.castShadow=false
      }
      if(batch===roof)mesh.userData.roof=true
      if(batch===wheel){mesh.position.set(...axle);mesh.name='hammer mill'}
      group.add(mesh)
    }
  }
  return group
}
