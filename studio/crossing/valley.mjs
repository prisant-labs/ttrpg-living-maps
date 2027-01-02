import * as T from 'three'
import {createLandscape} from '../../engine/settlements/landscape.mjs'
import {drawLandscape,buildLandscape} from '../../engine/settlements/landscape-layers.mjs'
import {inspectRoute} from '../../engine/settlements/clearance-route.mjs'
import {viewport} from '../../engine/settlements/chart.mjs'
import {forge} from '../../engine/settlements/scene-mesh.mjs'
import {landscape,footprint} from '../../engine/settlements/scene-ground.mjs'
import {weatherFront} from '../../engine/settlements/weather-front.mjs'
import {contours} from '../../engine/settlements/contours.mjs'
import {snowTracks} from '../../engine/settlements/snow-tracks.mjs'
import {waterStudy} from './water-study.mjs'
import {roofForms} from '../../engine/settlements/roof-form.mjs'
import {drawRoof,buildRoof} from './roof-form.mjs'

export function valley(world,target,canvas,{season,tide,rain,avoid,closed,front:progress,engraved=false,snow=null,water={},profiles=false}){
 const roofs=profiles?roofForms(world,31):null
 const moving=progress!==undefined&&world.water.length>0
 const land=createLandscape(world,{enabled:true,season,rain:progress===undefined?rain:false,tide,seed:17,melt:season==='spring'?.72:0,
  ...(moving?{wind:{x:.84,z:.52}}:{})})
 const front=weatherFront(world,land,progress)
 const study=waterStudy(world,land,{...water,front:progress})
 const original=front?.display??land
 const display=study.barrel?{...original,drains:original.drains.filter(d=>d.site!==study.barrel.site)}:original
 const route=inspectRoute(world,target,{land,avoid,closed})
 const path=route.ok?route.path:[]
 const canvas2d=canvas.getContext('2d')
 const W=canvas.width,H=canvas.height,c=canvas2d
 c.fillStyle='#16373c';c.fillRect(0,0,W,H)
 const {X,Z,scale}=viewport(world.bounds,W,H,1,{x:0,z:0})
 drawLandscape(c,display,{X,Z,scale})
 const strokes=engraved?contours(world,land):[]
 const tracks=season==='winter'?snowTracks(world,land,snow):null
 const ink=[]
 for(const major of [false,true]){
  const points=[]
  c.beginPath()
  for(const line of strokes){
   if(line.major!==major)continue
   const {a,b}=line
   c.moveTo(X(a.x),Z(a.z));c.lineTo(X(b.x),Z(b.z))
   points.push(a.x,a.y+.04,a.z,b.x,b.y+.04,b.z)
  }
  if(points.length){
   c.lineWidth=major?1.65:1;c.strokeStyle=major?'#594428ba':'#45372561';c.stroke()
   ink.push({points,major})
  }
 }
 if(front){
  c.save()
  c.fillStyle='#102d47'
  for(const [a,b,d] of [...land.terrain.faces,...land.water.facets.map(f=>f.points)]){
   c.globalAlpha=1-front.sample((a.x+b.x+d.x)/3,(a.z+b.z+d.z)/3,(a.y+b.y+d.y)/3).brightness
   if(!c.globalAlpha)continue
   c.beginPath();c.moveTo(X(a.x),Z(a.z));c.lineTo(X(b.x),Z(b.z));c.lineTo(X(d.x),Z(d.z));c.fill()
  }
  c.strokeStyle='#d8f6ff';c.lineWidth=1.6;c.lineCap='round'
  for(const {x,z,u,v,rain} of front.marks){
   c.globalAlpha=.85*rain
   c.beginPath();c.moveTo(X(x-u),Z(z-v));c.lineTo(X(x),Z(z));c.stroke()
  }
  c.restore()
 }
 const nodes=new Map(world.nodes.map(n=>[n.id,n]))
 function line(path,color,width) {
  if(!path.length)return
  c.beginPath();c.lineJoin='round';c.lineCap='round'
  path.forEach((n,i)=>c[i?'lineTo':'moveTo'](X(n.x),Z(n.z)))
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 for(const e of world.edges){
  const a=nodes.get(e.a),b=nodes.get(e.b),blocked=route.closed.includes(e.id)
  line([a,b],'#584737',scale*e.width+2)
  line([a,b],blocked?'#a93a22':'#eddbb7',scale*e.width)
  if(blocked){
   const x=(X(a.x)+X(b.x))/2,z=(Z(a.z)+Z(b.z))/2
   c.save();c.translate(x,z);c.rotate(Math.PI/4);c.fillStyle='#9d281c'
   c.fillRect(-11,-3,22,6);c.fillRect(-3,-11,6,22);c.restore()
  }
 }
 const colors={clay:'#a8583d',slate:'#475c76',verdigris:'#277166'}
 for(const s of world.sites){
  c.save();c.translate(X(s.x),Z(s.z));c.rotate((s.angle||0)*Math.PI/180)
  const w=scale*s.w,d=scale*s.d
  c.fillStyle='#20232655';c.fillRect(-w/2+5,-d/2+6,w,d)
  if(roofs?.has(s.id)){drawRoof(c,roofs.get(s.id),scale);c.restore();continue}
  c.fillStyle=colors[s.roof];c.fillRect(-w/2,-d/2,w,d)
  c.strokeStyle='#233e3d';c.lineWidth=2;c.strokeRect(-w/2,-d/2,w,d)
  c.fillStyle='#ffffff40';c.fillRect(-w/2,-d/2,w,d/2);c.restore()
 }
 line(path,'#583920',6);line(path,'#ffe06d',3)
 // Track marks are enlarged for legibility at valley scale. They convey no access.
 for(const mark of tracks?.marks??[]){
  const cut=mark.kind==='cut'
  c.fillStyle=cut?'#e0ffff':'#273f4e'
  c.beginPath();c.arc(X(mark.x),Z(mark.z),cut?2.4:1.46,0,Math.PI*2);c.fill()
 }
 for(const id of [world.start,target]){
  const n=nodes.get(id),x=X(n.x),z=Z(n.z)
  c.fillStyle='#102e35';c.beginPath();c.arc(x,z,8,0,Math.PI*2);c.fill()
  c.fillStyle='#ffdc91';c.beginPath();c.arc(x,z,4,0,Math.PI*2);c.fill()
  if(study.barrel&&id===target)continue
  c.font='bold 18px system-ui';c.lineWidth=5;c.strokeStyle='#102e35'
  c.textAlign=x<W/2?'left':'right'
  c.strokeText(n.name,x,z-16);c.fillText(n.name,x,z-16)
 }
 const chart=document.createElement('canvas')
 chart.width=W;chart.height=H;chart.getContext('2d').drawImage(canvas,0,0)
 const scene=new T.Scene(),group=new T.Group(),camera=new T.OrthographicCamera()
 scene.add(group);scene.background=new T.Color(0x16373c)
 scene.add(new T.HemisphereLight(0xffefd6,0x92aaba,1.73))
 const sun=new T.DirectionalLight(0xffdcac,2.1)
 sun.position.set(-4,8,3);scene.add(sun)
 const box=footprint(world),g=forge(group)
 buildLandscape(g,display,box)
 // Small foliage clusters at surveyed plant positions. These are cartographic symbols.
 g.use('foliage')
 const grove=[]
 for(const p of land.plants){
  if(p.variety==='rush'||grove.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<6))continue
  grove.push(p)
  const h=2.6+1.5*Math.abs(Math.sin(p.x*13+p.z))
  g.lathe(0x59432f,p.x,p.y,p.z,.26,.19,h*.55,5)
  const tone=season==='winter'?0xb3c6bd:season==='autumn'?0xbb6429:season==='spring'?0x618043:0x286144
  for(let k=0;k<2;k++)g.lathe(g.tint(tone,1+k*.34),p.x,p.y+h*(.2+k*.24),p.z,h*(.41-.08*k),0,h*.69,7)
  c.fillStyle=season==='winter'?'#97afac':season==='autumn'?'#99552e':'#326f52'
  c.beginPath();c.arc(X(p.x),Z(p.z),scale*h*.35,0,Math.PI*2);c.fill()
 }
 chart.getContext('2d').drawImage(canvas,0,0)
 const barriers=landscape(g,group,{...world,land:[]},box,false,route.closed)
 for(const [id,b] of barriers)b.visible=route.closed.includes(id)
 for(const s of world.sites){
  const h=s.floors*3.35
  g.frame(s.x,s.y,s.z,-(s.angle||0)*Math.PI/180);g.use('plaster')
  g.box(0xe7c8a3,0,h/2,0,s.w,h,s.d)
  g.use('frame')
  for(const side of [-1,1]){
   for(const x of [-.42,0,.42])g.box(0x66452d,s.w*x,h/2,side*s.d/2,.32,h,.29)
   for(let floor=0;floor<s.floors;floor++){
    g.box(0x543d31,0,3.35*floor+.24,0,s.w+.36,.5,s.d+.36)
    for(const x of [-.23,.23])g.box(0x364345,s.w*x,3.35*floor+1.88,side*s.d/2,s.w*.18,1.7,.16)
    g.box(0x374249,side*s.w/2,3.35*floor+1.88,0,.18,1.55,s.d*.29)
   }
  }
  if(roofs?.has(s.id)){buildRoof(g,roofs.get(s.id));continue}
  g.box(0x5f3929,0,h,0,s.w+1,.42,s.d+1)
  g.box(0x633d2a,0,h+2.86,0,s.w*.72,.37,.48)
  g.box(0x886350,-s.w*.24,h+2.7,-s.d*.19,1.14,3.4,1.12)
  g.box(0x53372e,-s.w*.24,h+4.3,-s.d*.19,1.42,.49,1.36)
  g.use('roof');g.box(parseInt(colors[s.roof].slice(1),16),0,h+1.4,0,s.w+.9,2.8,s.d+.9,s.w*.65,.3)
 }
 g.frame(0,0,0);g.use('route')
 for(let i=1;i<path.length;i++){
  const xyz=n=>[n.x,n.y+.37,n.z]
  g.beam(0xffc234,xyz(path[i-1]),xyz(path[i]),.48)
 }
 g.finish()
 // A moving shower must not reframe the terrain.
 const extents=new T.Box3().setFromObject(group)
 group.add(study.layer)
 for(const {points,major} of ink){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  group.add(new T.LineSegments(geo,new T.LineBasicMaterial({
   color:0x412d1c,transparent:true,opacity:major?.82:.45,depthWrite:false
  })))
 }
 if(tracks?.marks.length){
  const geo=new T.BufferGeometry(),points=[],colors=[]
  for(const {x,y,z,kind} of tracks.marks){
   points.push(x,y+.75,z)
   colors.push(...new T.Color(kind==='cut'?0xdfffff:0x18314a).toArray())
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  group.add(new T.Points(geo,new T.PointsMaterial({vertexColors:true,size:4,sizeAttenuation:false})))
 }
 if(front){
  for(const mesh of group.children){
   if(!['grass','water','ice'].includes(mesh.name))continue
   const {position:p,color}=mesh.geometry.attributes
   for(let i=0;i<p.count;i++){
    const k=front.sample(p.getX(i),p.getZ(i),p.getY(i)).brightness
    color.setXYZ(i,color.getX(i)*k*k,color.getY(i)*k,color.getZ(i)*Math.sqrt(k))
   }
  }
  if(front.marks.length){
   const points=front.marks.flatMap(({x,y,z,u,v,drop})=>[x-u,y+drop,z-v,x,y,z])
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
   const showers=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xd8f6ff,transparent:true,opacity:.8,depthWrite:false}))
   showers.name='Rain front'
   group.add(showers)
  }
 }
 const lengths=path.map((n,i)=>i?Math.hypot(n.x-path[i-1].x,n.y-path[i-1].y,n.z-path[i-1].z):0)
 const total=lengths.reduce((a,b)=>a+b,0)
 const pin=new T.Mesh(new T.SphereGeometry(1.72,12,8),new T.MeshBasicMaterial({color:0xffde58,depthTest:false}))
 pin.renderOrder=100;pin.visible=!!total;scene.add(pin)
 function follow(f){
  c.drawImage(chart,0,0)
  study.paint(c,X,Z,scale)
  if(study.barrel){
   const n=nodes.get(target),x=X(n.x)
   const b=study.barrel
   const z=Math.max(Z(n.z),Z(b.cask.z),Z(b.origin.z))+35
   c.save()
   c.font='bold 18px system-ui';c.lineWidth=5;c.strokeStyle='#102e35'
   c.fillStyle='#ffdc91';c.textAlign=x<W/2?'left':'right'
   c.strokeText(n.name,x,z);c.fillText(n.name,x,z)
   c.restore()
  }
  if(!total)return 'No verified route'
  let d=total*f,i=1
  while(d>lengths[i]&&i<path.length-1){d-=lengths[i];i++}
  const a=path[i-1],b=path[i],t=lengths[i]?d/lengths[i]:0
  const at=k=>a[k]+(b[k]-a[k])*t
  const x=at('x'),z=at('z')
  pin.position.set(x,at('y')+1.7,z)
  c.beginPath();c.arc(X(x),Z(z),9,0,Math.PI*2)
  c.fillStyle='#edb340';c.fill();c.strokeStyle='#15353a';c.lineWidth=3;c.stroke()
  return (total*f).toFixed(1)+' / '+total.toFixed(1)+' m · '+b.name
 }
 const {cx,cz,y,span}=box
 camera.position.set(cx+span*.48,y+span*1.2,cz+span*1.6)
 camera.lookAt(cx,y,cz);camera.near=.1;camera.far=span*6
 return {land,front,route,tracks,study,levels:strokes.length,follow,draw(renderer,aspect){
  camera.updateMatrixWorld()
  const b=extents.clone().applyMatrix4(camera.matrixWorldInverse)
  const h=1.05*Math.max(-b.min.y,b.max.y,-b.min.x/aspect,b.max.x/aspect)
  Object.assign(camera,{top:h,bottom:-h,left:-h*aspect,right:h*aspect})
  camera.updateProjectionMatrix();renderer.render(scene,camera)
 },dispose(){pin.geometry.dispose();pin.material.dispose();group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}}
}
