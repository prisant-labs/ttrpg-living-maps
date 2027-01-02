import * as T from 'three'
import {current} from '../../engine/settlements/current.mjs'
import {cistern} from '../../engine/settlements/cistern.mjs'

// Both views share one sampled trace. Keep a fixed buffer while seeking.
export function waterStudy(world,land,{flow,dam,catchment,front}){
 const river=flow?current(world,land,{stop:dam?.55:1}):null
 const barrel=catchment?cistern(world,land,catchment.site,{...catchment.options,front}):null
 const layer=new T.Group()
 let streaks,head,stop,frame
 function mesh(geometry,color){
  const item=new T.Mesh(geometry,new T.MeshBasicMaterial({color}))
  layer.add(item)
  return item
 }
 function point(g,color,p,h){
  const item=mesh(g,color)
  item.position.set(p.x,p.y+h,p.z)
  return item
 }
 if(river){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(32*6),3))
  streaks=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xdcffff}))
  streaks.frustumCulled=false
  layer.add(streaks)
  head=mesh(new T.SphereGeometry(1.36,16,10),0x60ffed)
  if(dam){
   const p=river.at(0).stop
   stop=point(new T.BoxGeometry(6,.95,1.1),0xef6951,p,.55)
   stop.rotation.y=Math.atan2(p.dx,p.dz)
  }
 }
 if(barrel){
  const p=barrel.cask
  // Raise the locator above the roof so the far eave remains visible.
  const height=world.sites.find(s=>s.id===barrel.site).floors*3.35+6
  point(new T.CylinderGeometry(.085,.085,height,5),0xffcd78,p,height/2)
  point(new T.OctahedronGeometry(1.63),barrel.stored>0?0x68ffff:0xffca83,p,height)
  // Enlarge the symbol at valley scale. The reader alone owns the litres.
  point(new T.CylinderGeometry(1.5,1.3,3,12),0x99552a,p,1.5)
  for(const y of [.48,2.57,3])point(new T.CylinderGeometry(1.58,1.58,.22,12),0x3f2d21,p,y)
  if(barrel.stored>0)point(new T.CylinderGeometry(1.37,1.37,.1,12),0x5beded,p,3.15)
  if(barrel.outflow>0){
   const path=barrel.path.map(a=>new T.Vector3(a.x,a.y+.38,a.z))
   if(path.length>1)layer.add(new T.Line(new T.BufferGeometry().setFromPoints(path),new T.LineBasicMaterial({color:0x73faff})))
   point(new T.SphereGeometry(.89,10,8),0x53e6f7,barrel.endpoint,.36)
  }
 }
 function seek(f){
  if(!river)return null
  frame=river.at(f)
  const p=frame.head
  head.position.set(p.x,p.y+.26,p.z)
  const pos=streaks.geometry.attributes.position
  for(const [i,m] of frame.marks.entries()){
   pos.setXYZ(i*2,m.x,m.y+.15,m.z)
   pos.setXYZ(i*2+1,m.x-m.dx*1.45,m.y+.15,m.z-m.dz*1.45)
  }
  pos.needsUpdate=true
  streaks.geometry.setDrawRange(0,2*frame.marks.length)
  return frame
 }
 function paint(c,X,Z,scale){
  c.save()
  c.lineCap='round'
  const ring=(p,r,tone)=>{
   c.beginPath();c.arc(X(p.x),Z(p.z),r,0,Math.PI*2)
   c.fillStyle=tone;c.fill()
   c.lineWidth=2.5;c.strokeStyle='#123743';c.stroke()
  }
  if(barrel){
   if(barrel.outflow>0){
    c.beginPath()
    barrel.path.forEach((p,i)=>c[i?'lineTo':'moveTo'](X(p.x),Z(p.z)))
    c.strokeStyle='#173f4b';c.lineWidth=5;c.stroke()
    c.strokeStyle='#7bf3ef';c.lineWidth=2;c.stroke()
    ring(barrel.endpoint,4,'#9ff7f2')
   }
   const p=barrel.cask
   ring(p,11,'#8c4e28')
   c.beginPath();c.arc(X(p.x),Z(p.z),8,-Math.PI/2,Math.PI*(2*barrel.fill-.5))
   c.strokeStyle='#81ffff';c.lineWidth=4;c.stroke()
  }
  if(frame){
   c.beginPath()
   for(const m of frame.marks){
    c.moveTo(X(m.x),Z(m.z));c.lineTo(X(m.x)-m.dx*scale*1.45,Z(m.z)-m.dz*scale*1.45)
   }
   c.strokeStyle='#daffff';c.lineWidth=2.6;c.stroke()
   if(frame.stop){
    const p=frame.stop
    c.beginPath();c.moveTo(X(p.x-p.dz*3),Z(p.z+p.dx*3));c.lineTo(X(p.x+p.dz*3),Z(p.z-p.dx*3))
    c.strokeStyle='#eb5740';c.lineWidth=5;c.stroke()
   }
   ring(frame.head,6,frame.blocked?'#ffc36a':'#4cfbe9')
  }
  c.restore()
 }
 return {layer,barrel,river,seek,paint}
}
