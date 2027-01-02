import * as T from 'three'
import {makeFinish} from '../styles/finish.mjs'
import {checkStudy,profiles,fitsStudy} from './detail-edition.mjs'
import {market} from './detail-market.mjs'
import {detailCity} from './detail-city.mjs'
import {detailDoors} from './detail-walk-doors.mjs'
import {detailLight} from './detail-light.mjs'
import {rng} from '../generation/random.mjs'
import {installThreshold,photographicLight} from './threshold.mjs'
import {lens} from './threshold-finish.mjs'

function shower(scene,lite){
  const random=rng('shower')
  const points=[]
  for(let i=0;i<(lite?420:1800);i++){
    const x=random()*36-18,y=random()*17,z=random()*36-18
    points.push(x,y,z,x+.04,y-.32,z+.01)
  }
  const g=new T.BufferGeometry()
  const attr=new T.Float32BufferAttribute(points,3)
  g.setAttribute('position',attr)
  const rain=new T.LineSegments(g,new T.LineBasicMaterial({color:0xe0f0ff,transparent:true,opacity:.37,depthWrite:false}))
  rain.frustumCulled=false
  scene.add(rain)
  return (enabled,camera,time)=>{
    rain.visible=enabled
    if(!enabled)return
    rain.position.copy(camera.position)
    for(let i=1;i<points.length;i+=6){
      const h=(points[i]+17-(time*10)%17)%17-4
      attr.array[i]=h;attr.array[i+3]=h-.32
    }
    attr.needsUpdate=true
  }
}

export function studyKit(study,profile,options={}){
  checkStudy(study)
  if(!fitsStudy(study.world))throw new RangeError('Outside the detailed 3D budget. Use the plan.')
  if(!Object.hasOwn(profiles,profile))throw new Error('Choose a rendering profile')
  const config=profiles[profile]
  const modular=!!options.kit&&config.architecture&&!config.lite
  return {
    lens:profile==='full'?lens:null,
    planting:!study.props.some(p=>p.kind==='tree'),
    city:config.architecture?(g,w,b)=>detailCity(g,w,b,{...config,modular}):undefined,
    dress:g=>market(g,study,config),
    pixelRatio:config.lite?.82:1.5,
    install(scene,world){
      const pass=config.finish?makeFinish(config.finish):null
      const doors=config.architecture?detailDoors(scene,world):null
      const lights=detailLight(scene,world,config)
      const photo=profile==='full'&&options.pack?photographicLight(scene,options.pack,options):null
      const detach=modular?installThreshold(scene,world,options.kit):null
      const rain=shower(scene,config.lite)
      const water=scene.getObjectByName('water')?.material.normalMap
      return {
        update({dusk,open,weather='clear',time=0,sheltered=false},camera,sky){
          doors?.(open)
          lights.update(dusk,camera,weather)
          photo?.update({dusk,weather,sheltered})
          sky.wind.value=time*.05
          rain(weather==='rain'&&!sheltered,camera,time)
          if(water)water.offset.set(.03*time,.013*time)
        },
        after:pass?pass.frame:undefined,
        dispose(){detach?.();photo?.release();lights.dispose();pass?.dispose()}
      }
    }
  }
}
