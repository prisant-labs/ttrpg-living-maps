import * as T from 'three'
import {Kit} from '../../rendering-3d/kit.mjs'
import {tools,lamp,ink,oak,jade,brass,honey,copper,sea,stone} from './craft.mjs'
import {storey,roof,signboard,canopy} from './exterior.mjs'
import {deck,staircase,passage} from './floor.mjs'
import {furnish} from './guild.mjs'

function frame(k,b,style){
  const t=tools(k)
  const top=b.id==='shop'?20:b.y+14
  const a=b.x0,r=b.x1
  for(let z=b.z0+3;z<b.z1;z+=7.4){
    t.box((a+r)/2,top-.58,z,r-a,.56,.49,oak)
    for(const s of [-1,1]){
      const x=s<0?a:r
      t.line([x,top-1.64,z],[x-s*3.8,top-.32,z],.43,style==='elven'?jade:oak)
      t.box(x-s*3.6,top-.61,z,.37,.64,.56,honey)
    }
  }
  if(b.id!=='shop')return
  // Roof-volume details are visible looking up from the landing.
  if(style==='gnomish')for(const u of [-7,5,17]){
    t.line([u,20,17.8],[u,20,-17.8],.35,sea)
    for(const z of [-13,-1,11])t.line([u-11,20,z],[u,26.74,z],.36,oak)
  }
  if(style==='dwarven')t.box(-7,19.5,-15,2.7,6,3.3,stone)
}

function ornaments(k,d){
  const t=tools(k)
  t.line([-9,8.75,8],[2.5,8.75,8],.34,oak)
  for(const x of [-9,2.5])t.box(x,8.67,8,.25,1.13,.25,ink)
  t.box(-5.8,8.38,8,.095,.4,.095,ink)
  lamp(t,-5.8,7.52,8,.86)
  for(const x of [-4,4])lamp(t,d.door+x,6,17.34,.84)
  // Inlaid brass leading from the working side of the gauge to the stair.
  const points=[[-4,0],...d.stair.path.slice(0,d.stair.arrive+1)]
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],[u,v]=points[i]
    const n=Math.ceil(Math.hypot(a-u,b-v)/1.65)
    for(let j=0;j<n;j++){
      const x=a+(u-a)*j/n,z=b+(v-b)*j/n
      const q=tools(k,x,.028,z,Math.atan2(u-a,b-v))
      for(const s of [-1,1])q.line([s*.33,.027,.22],[0,.027,-.08],.089,brass)
    }
  }
  const z=d.door===6?14.65:13.75
  for(let i=-2;i<=2;i++){
    const x=d.door+i*.82
    t.box(x,.026,z,.8,.027,2*(17.7-z),Math.abs(i)===2?copper:jade)
  }
  for(const s of [-1,1]){
    t.box(d.door+s*1.46,.06,z,.065,.016,2*(17.7-z),brass)
    t.line([d.door+s*1.1,.071,z],[d.door,.071,z-1.04],.13,honey)
  }
}

function landing(k,d){
  const t=tools(k)
  // Bronze wayfinding in the packing floor, a sunburst over the high door.
  const y=10.055
  t.box(0,y,-13.99,5.35,.021,7.94,sea)
  for(const s of [-1,1]){
    t.box(s*2.36,y+.027,-13.99,.13,.012,7.91,honey)
    t.box(s*2.04,y+.027,-13.99,.06,.012,7.91,brass)
    for(const z of [-15.12,-13.9,-12.68])t.line([s*1.18,y+.072,z],[0,y+.072,z-.71],.136,copper)
    t.box(4.31*s,10,-17.54,.54,8.69,.54,oak)
    t.box(4.31*s,16,-17.2,.84,.2,.92,jade)
    lamp(t,4.31*s,16.23,-17.12,1.05)
  }
  t.wheel(0,19.01,-17.36,.83,8,sea,honey,brass)
  if(d.high){
    t.box(14.89,y,-11,6,.024,4.54,jade)
    for(const z of [-12.9,-9.1])t.box(14.9,y+.05,z,6,.026,.08,brass)
    for(const u of [14,15,16])for(const s of [-1,1])t.line([u,y+.071,-11+s*.86],[u+.66,y+.071,-11],.12,honey)
  }
  if(d.style==='gnomish'){
    // Hoist and suspended guide ring over the packing counter.
    t.box(-12,19.22,12,1,.67,6,oak)
    for(const s of [-1,1]){
      t.line([-12+s*.62,19.6,12.6],[-12+s*.62,15.54,12.6],.1,ink)
      t.line([-12+s*.62,15.54,12.6],[-12,14.41,12.6],.1,ink)
    }
    t.wheel(-12,15.48,12.6,.66,8,oak,brass,copper)
    t.box(-12,13.98,12.6,.09,.49,.12,honey)
  }
}

export function build(d){
  const group=new T.Group()
  group.name='Copperworkers'
  const materials={
    wood:new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.81}),
    glass:new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,opacity:.18,depthWrite:false}),
    glow:new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  }
  function batch(kit,id,level){
    const layer=new T.Group()
    const meta={id,level,roof:level==='roof'}
    layer.name=id+' · '+level
    layer.userData={...meta}
    for(const mesh of kit.meshes(materials)){
      mesh.userData={...meta}
      mesh.castShadow=mesh.receiveShadow=mesh.name==='wood'
      layer.add(mesh)
    }
    if(layer.children.length)group.add(layer)
  }
  for(const b of d.lots){
    const k=new Kit(),r=new Kit(),shop=b.id==='shop',u=shop?new Kit():k
    storey(k,d,b,b.y)
    if(shop){
      storey(u,d,b,10)
      signboard(u,d)
      canopy(k,d)
    }
    frame(r,b,d.style)
    roof(r,d,b)
    deck(k,d,b,b.y)
    if(d.open){
      if(shop){
        deck(u,d,b,10)
        landing(u,d)
        staircase(k,d,u)
        ornaments(k,d)
        const lamp=new T.Object3D()
        lamp.position.set(-5.8,7.55,8.53)
        lamp.userData.workLamp=true
        group.add(lamp)
      }
      for(const f of d.objects)if(f.lot===b.id)furnish(f.y===10?u:k,f)
    }else if(shop){
      deck(u,{stair:{cells:[]},voids:[]},b,10)
    }
    batch(k,b.id,b.y?'upper':'lower')
    if(shop)batch(u,b.id,'upper')
    batch(r,b.id,'roof')
  }
  for(const link of d.links){
    const k=new Kit(),r=new Kit()
    passage(k,link,r)
    batch(k,link.id,link.y?'upper':'lower')
    batch(r,link.id,'roof')
  }
  return group
}

export function cut(group,level='all',id){
  for(const layer of group.children){
    if(!layer.userData.id)continue
    const m=layer.userData
    layer.visible=(id&&id!==m.id)||level==='all'||(!m.roof&&(level==='upper'||m.level==='lower'))
  }
}
