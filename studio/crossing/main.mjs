import * as T from 'three'
import {openingState,roofCover,continuity,advanceLeaf,sweepOccupied} from '../../engine/settlements/opening.mjs'
import {studyPassage} from '../../engine/settlements/study-crossing.mjs'
import {edition,proposeRoof,applyRoof,undoRoof} from '../../engine/settlements/edition-changes.mjs'
import {createMaskedPlayer} from '../../engine/presentation/masked-player.mjs'
import {stoneCourses} from '../../engine/settlements/masonry.mjs'
import {windowSight} from '../../engine/settlements/window-sight.mjs'
const el=id=>document.getElementById(id),worlds=WORLDS, view=el('walk'), sheet=el('sheet'), motion=matchMedia('(prefers-reduced-motion: reduce)')
const player=createMaskedPlayer(el('audience')), black=()=>{player.blackout();status()}
let crossing,copy,edits,snow
let courses=[],stock=[],stoneLayer,playing=false,previous=0
let gen=0, w, width, door, phase, hold, inside, swing, progress, last, hour=18.8,weather='rain',z,trip,limit,hood,angle,paused=false
let optics,renderer,scene,cam,leaf,weatherLine,lights,gate,building
try{renderer=new T.WebGLRenderer({canvas:view,antialias:true});renderer.outputColorSpace=T.SRGBColorSpace}catch{}
import {landingGuide} from '../../engine/settlements/landing-guide.mjs'
let guide,pose
let sight
const H=2.45
const fmt=n=>n.toFixed(2)
function init(){
 resetAttachments()
 play(false)
 el('courses').value=''
 el('look').value=0;el('profiles').checked=false
 el('flow').checked=el('dam').checked=el('collect').checked=el('bypass').checked=el('alternate').checked=false
 el('seekFlow').value=0;el('capacity').value=200;el('eventSize').value=3
 courses=[];stock=[];text('blocks','')
 stop();black()
 el('distance').value='street'
 w={...worlds[el('world').selectedIndex]};width=2;inside=false;z=4.8;phase=0;hold='';swing=null
 copy=edition(w.world);edits=[];crossing=studyPassage(w.passage)
 el('contour').checked=false;snow=null;el('storm').checked=false;el('front').value=50
 guide=landingGuide(w.site,w.layout);pose=null;el('climb').value=0
 angle=w.site.angle*Math.PI/180
 hood={width:width+1.65,height:2.94,depth:1.62}
 door=openingState({open:true,blocked:false,width,height:H,radius:.29,bodyHeight:1.8,approachWidth:Math.min(w.width,w.approachWidth)})
 el('hall').textContent=w.site.name;el('worldTitle').textContent=w.name+'  /  '+fmt(w.site.angle)+'°'
 el('metric').textContent=fmt(width)+' m sill · '+fmt(w.width)+' m route'
 if(renderer){construct();setupStudio()}
 survey()
 refresh()
}
function construct(){
 scene?.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()})
 scene=new T.Scene();cam=new T.PerspectiveCamera(60,1,.04,85)
 building=new T.Group();scene.add(building);building.rotation.y=-angle
 building.position.set(w.anchor.x,w.anchor.y,w.anchor.z)
 const chalk=w.site.id==='skyloom', beam=chalk?0x164949:0x532e21, plaster=chalk?0xfde6be:0xd1ac80,trim=chalk?0x4b9986:0x975736
 const box=(x,y,z,a,b,c,color,parent=building,glow=false)=>{
 const m=new T.Mesh(new T.BoxGeometry(a,b,c),glow?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.83}))
 m.position.set(x,y,z)
 const surface=color===plaster?'plaster':color===beam||color===trim?'timber':
 color===0x313433||color===0x352e27?'iron':y<.05&&z>0?'road':y<.05?'timber':'stone'
 m.userData.surface=surface
 if(z<-.3)m.userData.interior=true
 else m.userData.exterior=true
 parent.add(m);return m}
 const surround=new T.Group();building.add(surround)
 const rand=n=>Math.abs(Math.sin(n*12.9898)*113.83)%1
 const half=width/2,D=w.site.d,W=w.site.w
 box(0,-.11,0,40,.18,42,0x4f6264)
 for(let i=0;i<16;i++){
 for(let j=-5;j<=5;j++)box((j+i%2*.5)*.92,-.025,.22+.47*i,.903,.05,.452,[0x616b6a,0x7e8580,0x6f7776,0x858476][Math.floor(rand(i*36+j)*4)])
 }
 for(let j=0;j<Math.ceil(D/.38);j++)box(0,.002,-j*.38-.19,W,.03,.373,j%3?0x866148:0x91674b)
 box(0,1.72,-D,W,3.52,.18,plaster);buildLoft(box,W,D,beam,trim,plaster,w.layout.stair)
 const dye=chalk?0x197075:0x963b2a
 box(0,.022,-D*.58,2.44,.012,D*.69,dye)
 for(const x of [-1.09,1.09])box(x,.032,-D*.58,.038,.01,D*.69,0xcf9845)
 for(const j of [-2,0,2]){
  box(j,2,-D+.19,1.29,2.85,.08,dye)
  box(j,2,-D+.26,.62,.62,.08,0xf1bd6a).rotation.z=Math.PI/4
  box(j,2,-D+.32,.36,.36,.08,dye).rotation.z=Math.PI/4
  box(j,3.35,-D+.15,1.5,.1,.19,beam)
 }
 for(let row=5;row<D-1;row+=4){
  for(const sign of [-1,1]){
   box(sign*2.06,1.6,-row,.22,3.2,.22,beam)
   box(sign*2.06,.28,-row,.42,.56,.42,0x646352)
   box(sign*1.76,2.85,-row,.15,1.09,.21,trim).rotation.z=sign*.79
   box(sign*2,2.24,-row+.25,.22,.38,.23,0xffc672,building,true)
   const lamp=new T.PointLight(0xffb34d,5,4.5);lamp.position.set(sign*1.86,2.21,-row+.54);building.add(lamp)
  }
 }
 for(let i=0;i<D;i+=2)box(-1,3.18,-i-.3,W-2,.17,.27,beam)
 for(const s of [-1,1]){
 const edge=s*W/2
 box(edge,1.7,-D/2,.15,3.4,D,plaster)
 const windowX=half+1.64,ww=1.36
 const wall=(a,b)=>box((a+b)/2*s,1.75,0,b-a,3.5,.24,plaster)
 box(s*(half+.135),1.75,-.175,.27,3.5,.1,plaster)
 wall(half+.27,windowX-ww/2);wall(windowX+ww/2,W/2)
 for(let i=0;i<5;i++)stock.push(box(s*(half+.49+i*.44),.27,.16,.43,.53,.23,0x736b5d+i*0x020202))
 box(s*windowX,.52,0,ww,1.04,.25,plaster);box(s*windowX,3,0,ww,1,.25,plaster)
 for(const dx of [-.7,0,.7])box(s*windowX+dx,1.76,0,.085,1.58,.34,beam)
 for(const y of [1,1.78,2.5])box(s*windowX,y,0,1.54,.09,.36,beam)
 for(const d of [-1,1])box(s*windowX,1.77,.02,.04,1.98,.04,trim).rotation.z=d*.736
 for(const x of [half+.11,half+2.58]){
 box(s*x,1.75,0,.2,3.5,.43,beam,x===half+.11?surround:building)
 box(s*x,.26,.02,.31,.52,.55,0x605e55,x===half+.11?surround:building)
 }
 const post=half+.65
 const first=building.children.length
 box(s*post,1.44,1.36,.17,2.88,.17,beam)
 box(s*post,.2,1.36,.34,.4,.34,0x817568)
 box(s*post,2.7,.84,.12,.15,1.14,trim).rotation.x=.47
 for(const y of [.56,2.28,2.43,2.74])box(s*post,y,1.36,.23,.065,.23,0xcc9957)
 for(let k=0;k<4;k++)box(s*post,1.18+k*.2,1.46,.117,.117,.03,0xdba457).rotation.z=.785
 for(const item of building.children.slice(first))surround.add(item)
 for(const side of [-1,1]){
 const x=s*(half+.4),Z=side*.43
 box(x,2.16,Z,.2,.38,.21,0xffcf73,building,true)
 for(const y of [1.94,2.38])box(x,y,Z,.29,.068,.3,0x352e27)
 for(const d of [-1,1])box(x+.096*d,2.16,Z,.018,.45,.23,0x4a3024)
 const l=new T.PointLight(0xff9a3a,2.4,3.7);l.position.set(x,2.11,Z*1.55);building.add(l)
 }
 for(let i=0;i<9;i++){
 const x=s*(2.75+rand(i)*9),zz=7+rand(i+3)*9
 box(x,1,zz,.32,2,.32,beam)
 for(let j=0;j<3;j++){const tree=new T.Mesh(new T.ConeGeometry(1.73-j*.26,3.1,8),new T.MeshStandardMaterial({color:0x1a4744+j*0x052018}))
 tree.position.set(x,2+j*1.09,zz);building.add(tree)}
 }
 }
 box(0,3,-.18,width,1.1,.1,plaster);const lintel=building.children.length;box(0,2.55,0,width+.76,.19,.47,beam)
 box(0,2.74,0,width+.55,.06,.45,trim)
 box(0,2.96,.81,hood.width,.17,1.62,trim)
 box(0,2.83,1.5,hood.width,.17,.22,beam)
 box(0,2.84,1.62,hood.width,.032,.03,0xc59452)
 for(let j=-3;j<=3;j++)box(j*.46,2.82,.82,.11,.14,1.57,beam)
 if(chalk)for(let j=-3;j<=3;j++){
  box(j*.42,2.73,1.49,.22,.22,.23,0xeec57a).rotation.z=.785
  box(j*.42,2.73,1.63,.11,.11,.055,beam).rotation.z=.785
 }
 for(const item of building.children.slice(lintel))surround.add(item)
 building.userData.surround=surround
 box(0,3.35,0,W,.22,.5,beam)
 box(0,1.65,20,16,3.5,.24,plaster)
 for(let j=-5;j<=5;j++){box(j*1.38,1.5,19.8,.14,3.1,.4,beam);box(j*1.38+.45,1.85,19.8,.43,.72,.25,0xffc778,building,true)}
 box(0,3.6,20,16,.4,3,trim).rotation.x=-.42
 const stair=w.layout.stair
 for(let j=0;j<stair.steps;j++){const h=stair.h*(j+1)/stair.steps;box(stair.x,h/2,-D/2+stair.d/2-(j+.5)*stair.d/stair.steps,stair.w,h,stair.d/stair.steps,trim)
  box(stair.x,h,-D/2+stair.d/2-(j+.08)*stair.d/stair.steps,stair.w,.018,.045,0xd69f57)}
 for(const q of w.layout.furniture.filter(a=>!a.level)){
 const X=q.x,Z=q.z-D/2
 if(q.kind==='table'){box(X,.83,Z,q.w,.1,q.d,trim);for(let k of [-1,1])for(let l of [-1,1])box(X+k*q.w*.43,.4,Z+l*q.d*.42,.11,.81,.11,beam)}
 else {box(X,1.58,Z,q.w,3.15,q.d,0x766454);box(X+.55,.55,Z,.1,.78,1.25,0xff973e,building,true)}
 }
 leaf=new T.Group();leaf.position.x=-half;building.add(leaf)
 for(let i=0;i<11;i++)box((i+.5)*width/11,H/2,0,width/11-.005,H,.096,i%2?trim:beam,leaf)
 for(const y of [.23,1.2,2.14]){box(half,y,0,width-.03,.12,.143,0x313433,leaf)
 for(let i=1;i<9;i++)box(width*i/9,y,0,.04,.04,.16,0xc9985e,leaf)}
 box(width-.22,1.03,0,.1,.1,.27,0xf6b849,leaf)
 gate=new T.Group();building.add(gate)
 for(const y of [.58,1.07])box(0,y,.23,width+.2,.16,.11,0xc25f32,gate)
 lights=new T.HemisphereLight(0xd6efff,0xe9b98a,1.23);scene.add(lights)
 let sun=new T.DirectionalLight(0xffdeac,1.28);sun.position.set(3,9,5);scene.add(sun)
 let fill=new T.PointLight(0xffb65e,30,10);fill.position.set(0,2.4,-3.9);building.add(fill)
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(new Float32Array(1350*6),3))
 weatherLine=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xb2d3df,transparent:true,opacity:.48}))
 weatherLine.frustumCulled=false;building.add(weatherLine)
}
function buildLoft(box,W,D,beam,trim,plaster,stair){
 const {x,d,h}=stair,cut=x-.87
 // Split deck around the stair, retaining the two measured landings.
 const deck=(x,z,w,d)=>box(x,h-.083,z,w,.166,d,trim)
 deck((cut-W/2)/2,-D/2,cut+W/2,D)
 const span=(D-d)/2
 for(const z of [-span/2,-D+span/2])deck((cut+W/2)/2,z,W/2-cut,span)
 box(0,h+3.05,-D/2,W,.18,D,beam)
 for(const sign of [-1,1]){
  box(sign*W/2,h+1.5,-D/2,.17,3,D,plaster)
  const z=sign===1?-.1:-D
  box(0,h+1.5,z,W,3,.17,plaster)
  for(let i=-1;i<=1;i++){
   box(2.8*i,h+1.52,z-sign*.13,1.28,1.54,.07,beam)
   for(const j of [-1,1])box(i*2.8+j*.27,h+1.51,z-sign*.18,.46,1.32,.06,0xe5ae78,building,true)
  }
 }
 for(let j=0;j<10;j++)box(cut,h+.45,-D/2+(j/9-.5)*d,.07,.9,.07,beam)
 box(cut,h+.9,-D/2,.1,.12,d+.06,trim)
 for(let j=1;j<D;j+=3)box(0,h+2.85,-j,W,.28,.2,beam)
 box(-W*.26,h+.31,-D*.72,1.65,.61,2.3,beam)
 box(-W*.26,h+.66,-D*.72,1.68,.18,2.34,0x257068)
 box(-W*.26,h+.79,-D*.72-.83,1.48,.14,.54,0xfad898)
 // Keep inlaid runners flush and reserve the entire landing and stair.
 const cloth=w.site.id==='skyloom'?0x1d646a:0x8c3025
 const inlay=(x,z,a,d,color,layer=0)=>{
  const panel=box(x,h+.007+layer*.006,z,a,.008,d,color)
  panel.userData.skipThresholdLight=true
  return panel
 }
 inlay(x-2.65,-D/2,2.53,D-1.5,cloth)
 for(const side of [-1,1]){
  for(const dx of [1.08,1.15])inlay(x-2.65+side*dx,-D/2,.036,D-1.5,0xefbb63,1)
  for(const dz of [1,1.11])inlay(x-2.65,side<0?-D+dz:-dz,2.26,.036,0xefbb63,1)
 }
 for(let z=-1.85;z>1.5-D;z-=1.47){
  inlay(x-2.65,z,.68,.68,0xe4b15b,1).rotation.y=.7854
  inlay(x-2.65,z,.51,.51,cloth,2).rotation.y=.7854
  inlay(x-2.65,z,.25,.25,0xf1c881,3).rotation.y=.7854
 }
 for(let i=1;i<D-1;i+=3){
  for(const side of [-1,1])box(side*(W/2-.18),h+1.5,-i,.23,3,.22,beam)
  box(x-2.65,h+2.6,-i,.08,.57,.08,0x313433)
  box(x-2.65,h+2.18,-i,.28,.34,.28,0xffce79,building,true)
  for(const y of [1.99,2.37])box(x-2.65,h+y,-i,.36,.065,.36,0x352e27)
 }
 for(let i=-1;i<=1;i++){
  box(i*2.8,h+.67,-.39,1.7,.09,.4,trim)
  box(i*2.8,h+2.42,-.32,1.8,.13,.28,beam)
  box(i*2.8,h+1.5,-.35,1.3,.06,.14,beam)
 }
 const lamp=new T.PointLight(0xffcf94,26,11)
 lamp.position.set(x-1.85,h+2.45,-D/2);building.add(lamp)
}
function render(t){
 if(!renderer||mode==='country')return
 const size=view.getBoundingClientRect()
 if(view.width!==Math.round(size.width)||view.height!==Math.round(size.height))renderer.setSize(Math.round(size.width),Math.round(size.height),false)
 cam.aspect=view.width/view.height;cam.updateProjectionMatrix()
 leaf.rotation.y=door.angle;gate.visible=door.blocked
 const sky=hour>17?0x928c9e:0xb3d6e2
 scene.background=new T.Color(sky);scene.fog=new T.FogExp2(sky,.039)
 lights.intensity=hour>17?.91:2.5
 weatherLine.visible=weather==='rain'
 if(weatherLine.visible){
 const a=weatherLine.geometry.attributes.position
 for(let i=0;i<a.count/2;i++){
 const x=((i*379)%1103)/1103*15-7.5,Z=.15+(i*631%1489)/1489*13,Y=7-((i*.714+t*.006)%7)
 const bottom=roofCover({x,z:Z,y:Y-.115},hood)?Math.min(hood.height,Y):Math.max(0,Y-.115)
 a.setXYZ(2*i,x,Y,Z);a.setXYZ(2*i+1,x,bottom,Z)
 }
 a.needsUpdate=true
 }
 const turn=trip?Math.min(1,Math.max(0,(progress-.71)/.29)):0
 cam.position.copy(building.localToWorld(new T.Vector3(0,1.54,z)))
 cam.rotation.order='YXZ';cam.rotation.y=-angle+Math.PI*(inside?1-turn:turn);cam.rotation.x=-.057
 if(sight){cam.rotation.y=-angle+sight.yaw;cam.rotation.x=sight.pitch}
 if(pose){
  cam.position.copy(building.localToWorld(new T.Vector3(pose.x,pose.y+1.54,pose.z)))
  cam.rotation.y=-angle+pose.yaw;cam.rotation.x=pose.floor==='Stair'?.16:-.17
 }
 renderStudio(t)
}

function plan(canvas,playerOnly=false){
 if(pose&&!playerOnly){
  const c=canvas.getContext('2d'),{w:W,d:D}=w.site
  const scale=Math.min(488/W,260/D)
  canvas.width=540;canvas.height=300
  c.fillStyle='#e6d6b7';c.fillRect(0,0,540,300)
  c.save();c.translate(270,150+D*scale/2);c.scale(scale,scale)
  c.fillStyle='#b9a487';c.fillRect(-W/2,-D,W,D)
  c.lineWidth=.12;c.strokeStyle='#284141';c.strokeRect(-W/2,-D,W,D)
  const s=w.layout.stair
  for(let j=0;j<s.steps;j++){
   c.fillStyle=j%2?'#766851':'#f2e4ce'
   c.fillRect(s.x-s.w/2,-D/2-s.d/2+s.d*j/s.steps,s.w,s.d/s.steps)
  }
  c.beginPath();guide.path.forEach(([x,y,z],i)=>c[i?'lineTo':'moveTo'](x,z))
  c.lineWidth=.18;c.strokeStyle='#80341c';c.stroke()
  c.beginPath();c.fillStyle='#084143';c.arc(pose.x,pose.z,.36,0,7);c.fill()
  c.restore();c.fillStyle='#173b37';c.font='bold 16px system-ui'
  c.fillText('STAIR STUDY   /   '+pose.floor.toUpperCase()+'   /   '+fmt(pose.y)+' m rise',14,18)
  return
 }
 const c=canvas.getContext('2d')
 canvas.width=540;canvas.height=300
 c.fillStyle='#e9dabe';c.fillRect(0,0,540,300)
 c.save();c.translate(270,143);c.rotate(angle);c.scale(28,28)
 const rect=(x,y,W,D,color)=>{c.fillStyle=color;c.fillRect(x,y,W,D)}
 rect(-16,-16,32,16,'#cdb992')
 rect(-w.width/2,-16,w.width,16,'#c49b72')
 rect(-w.approachWidth/2,0,w.approachWidth,16,'#bbad8f')
 rect(-hood.width/2,0,hood.width,hood.depth,'#85ada0')
 rect(-16,-.22,16-width/2,.44,'#284141');rect(width/2,-.22,16-width/2,.44,'#284141')
 if(!playerOnly)for(const stone of courses)if(stone.row===0){
  rect(stone.x-stone.w/2,.12,stone.w,.18,'#'+stone.color.toString(16).padStart(6,'0'))
 }
 for(let s of [-1,1]){
 if(!installed)rect(s*(width/2+.65)-.09,1.27,.18,.18,'#273836')
 rect(s*(width/2+1.64)-.64,-.09,1.28,.18,'#b8cfca')
 }
 c.strokeStyle='#685842';c.lineWidth=.04;c.beginPath();c.arc(door.pivot.x,0,width,-Math.PI/2,0);c.stroke()
 c.beginPath();c.moveTo(door.pivot.x,0);c.lineTo(door.tip.x,door.tip.z);c.lineWidth=.16;c.strokeStyle='#863e26';c.stroke()
 if(door.blocked)rect(-width/2,.18,width,.15,'#ae4c28')
 if(sight&&!playerOnly){
  const {from,to}=sight
  c.beginPath();c.moveTo(from.x,from.z);c.lineTo(to.x,to.z)
  c.strokeStyle='#125466';c.lineWidth=.11;c.stroke()
  c.beginPath();c.arc(to.x,to.z,.15,0,Math.PI*2);c.fillStyle='#f8cb78';c.fill();c.stroke()
 }
 if(!playerOnly){c.fillStyle='#085b5b';c.beginPath();c.arc(0,z,.29,0,7);c.fill();c.lineWidth=.07;c.strokeStyle='#fcf5da';c.stroke()}
 c.restore();c.fillStyle='#413a2e';c.font='bold 16px system-ui'
 c.fillText('HALL',16,25);c.fillText('STREET',435,280)
 c.fillRect(17,270,56,3);c.fillText('2 m',17,263)
}
function packet(animated){
 const image=document.createElement('canvas'),mask=document.createElement('canvas')
 plan(image,true);mask.width=image.width;mask.height=image.height
 const m=mask.getContext('2d');m.fillStyle='#fff';m.translate(270,143);m.rotate(angle)
 m.beginPath();m.roundRect(-79,-94,158,213,45);m.fill();m.fillRect(-128,19,256,51)
 return {image,mask,weather,motion:animated,generation:++gen}
}
function status(){const p=player.status();el('status').textContent=p.active?p.animated?'In motion':'Still':'Black'}
function live(){return continuity({hour,weather,phase,reducedMotion:motion.matches})}
function snap(){
 return {from:w.door.id+(inside?'.hall.0':'.street.0'),to:w.door.id+(inside?'.street.0':'.hall.0'),party:'demo',sourceRevision:'first',targetRevision:'first',source:door,target:door,pose:{x:0,y:0,z:inside?-4:4.8,yaw:inside?180:0}}
}
function stop(){
 play(false)
 if(trip){const out=crossing.cancel(trip.ticket);z=out.restore.z;hold='Walk cancelled. Back at the last safe position.';trip=null;black()}
 if(swing){door=swing.start;swing=null;hold='Door movement cancelled.'}
 if(w)refresh()
}
function refresh(){
 const turn=+el('look').value/100
 sight=turn&&inside&&!trip&&!pose&&!swing?windowSight(w.world,w.door.id,door).sample(turn):null
 el('views').hidden=!!pose
 el('look').disabled=!!swing
 text('sightline',sight?(sight.clear?(turn<0?'Left window':'Right window'):'Turning'):'Facing door')
 el('center').disabled=!turn
 const sheltered=z<0||roofCover({x:0,y:1.54,z},hood)
 el('place').textContent=(z<0?'Hall':sheltered?'Under cover':'Street')+'  ·  '+(hour>17?'Dusk':'Noon')+'  ·  '+(weather==='rain'?'Rain':'Clear')
 if(mode!=='entrance')el('place').textContent=w.name+' · '+el('season').value+(region?.route.ok?' · verified path':' · route held')
 el('distance').disabled=inside||!!trip
 el('loft').hidden=mode!=='entrance'||!inside||!!trip
 el('down').disabled=!pose
 el('leaf').textContent=door.action;el('block').textContent=door.blocked?'Clear passage':'Block passage'
 el('cross').textContent=inside?'Walk outside':'Walk inside'
 el('cross').disabled=!!pose||!door.canCross||!!trip||!!swing
 el('leaf').disabled=!!trip||!!swing
 el('cancel').disabled=!trip&&!swing
 el('report').textContent=hold||door.reason||(trip?'Walking through…':swing?'Moving door…':'Open and clear. You can cross.')
 el('state').textContent='Floor 0   ·   '+(door.fraction*90).toFixed(0)+'° swing   ·   '+(door.blocked?'Blocked':'Unblocked')+'   ·   '+(sheltered?'Sheltered':'Exposed')+'   ·   '+fmt(z)+' m from sill'
 el('sky').textContent=weather==='rain'?'Clear sky':'Rain';el('hour').textContent=hour>17?'Noon':'Dusk'
 if(pose){
  if(mode==='entrance')el('place').textContent=pose.floor+' · '+fmt(pose.y)+' m rise'
  el('state').textContent=pose.floor+' · '+fmt(pose.metres)+' m along guide · '+fmt(pose.y)+' m rise'
  el('report').textContent='Return to the door before crossing. The player preview stays at the entrance.'
 }
 plan(sheet);status()
}
el('look').oninput=refresh
el('center').onclick=()=>{el('look').value=0;refresh()}
el('climb').oninput=()=>{
 if(!inside||trip)return
 el('look').value=0
 black()
 pose=+el('climb').value?guide.sample(+el('climb').value/1000):null
 refresh()
}
el('down').onclick=()=>{el('climb').value=0;el('climb').oninput()}
el('cross').onclick=()=>{
 if(pose)return
 el('look').value=0
 el('distance').value='street'
 const a=crossing.begin(snap())
 if(!a.ok){hold=a.reason;refresh();return}
 trip={...a,t:performance.now(),from:z,end:inside?4.8:-4,look:live()};progress=0;hold='';refresh()
}
el('leaf').onclick=()=>{
 if(trip||swing||sweepOccupied({x:0,z,radius:.29},door))return
 el('look').value=0
 swing={start:door,t:performance.now()};hold='';refresh()
}
el('block').onclick=()=>{const interrupted=!!trip;stop();door=openingState({...door,blocked:!door.blocked});hold=interrupted?'Blocked mid-walk. Returned safely.':'';survey();refresh()}
el('cancel').onclick=stop
el('hour').onclick=()=>{stop();hour=hour>17?12:18.8;refresh()}
el('sky').onclick=()=>{stop();snow=null;weather=weather==='rain'?'clear':'rain';survey();refresh()}
el('world').onchange=()=>{el('avoid').checked=el('flood').checked=false;init()}
el('send').onclick=()=>{player.send(packet(true));status()}
el('still').onclick=()=>{player.send(packet(false));status()}
el('black').onclick=black
el('print').onclick=()=>{black();window.print()}
window.addEventListener('keydown',e=>{if(e.key==='Escape'){stop();black()}})
for(const event of ['blur','pagehide','offline'])window.addEventListener(event,()=>{stop();black()})
document.addEventListener('visibilitychange',()=>{stop();black()})
view.addEventListener('webglcontextlost',e=>{e.preventDefault();paused=true;stop();black()})
view.addEventListener('webglcontextrestored',()=>{paused=false;render(phase)})
function animate(t){
 if(playing){
  if(motion.matches||document.hidden||mode==='entrance'||!region.study.river)play(false)
  else if(t-previous>=32){
   const slider=el('seekFlow')
   slider.value=Math.min(1000,+slider.value+Math.max(1,Math.round((t-previous)/12)))
   previous=t
   const frame=seekWater()
   follow()
   if(frame.blocked||+slider.value>=1000)play(false)
  }
 }
 if(swing){
 const u=motion.matches?1:Math.min(1,(t-swing.t)/620)
 door=advanceLeaf(swing.start,!swing.start.open,Math.max(0,u))
 if(u===1){swing=null;survey()}
 refresh()
 }
 if(trip){
 progress=motion.matches?1:Math.min(1,Math.max(0,(t-trip.t)/3000))
 const f=Math.min(1,progress/.71)
 z=trip.from+(trip.end-trip.from)*f*f*(3-2*f)
 if(progress===1){
 const result=crossing.finish(trip.ticket,snap())
 if(result.ok){inside=!inside;hold=inside?'Inside. The street weather is unchanged.':'Back outside at the original hour.';black()}
 else{z=result.restore.z;hold=result.reason}
 trip=null
 }
 refresh()
 }
 if(!paused&&mode!=='country'&&(!last||t-last>14)){
  phase=motion.matches?0:t
  try{render(phase);status();last=t}
  catch{switchMode('country');text('place','Graphics paused · plan remains available')}
 }
 requestAnimationFrame(animate)
}

// Shared experimental surface. None of the renderer inputs feed the audience.
import {createPorchKit,porchFixture,assessPorchSurvey} from '../../engine/settlements/porch/index.mjs'
import {createStudyOptics} from '../../engine/settlements/study-optics.mjs'
import {openFloorAtlas} from '../floor-atlas.mjs'
import {valley} from './valley.mjs'
const kit=createPorchKit(PORCH)
let installed,requestId=0,abort,region,mode='entrance',pending=false
const checked=id=>el(id).checked
const text=(id,value)=>{if(el(id).textContent!==value)el(id).textContent=value}
function retire(){
 if(installed){optics.detach(installed.root);installed.dispose();installed=null}
}
function resetAttachments(){
 requestId++;abort?.abort();retire();optics?.dispose();optics=null
}
function setupStudio(){
 stoneLayer=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.94}),1024)
 stoneLayer.count=0
 stoneLayer.visible=false
 stoneLayer.frustumCulled=false
 stoneLayer.userData.surface='stone'
 stoneLayer.userData.exterior=true
 building.add(stoneLayer)
 optics=createStudyOptics(renderer,scene,cam,{surface:'study'})
 fit()
}
function fallback(){
 retire();building.userData.surround.visible=true
 hood={width:width+1.65,height:2.94,depth:1.62}
 refresh()
}
async function fit(){
 const token=++requestId
 abort?.abort()
 abort=new AbortController()
 const detail=el('kit').value
 el('cavity').disabled=detail!=='baked'
 el('stone').disabled=!detail
 pending=false
 if(!renderer||!building)return
 if(!detail){fallback();text('fit','Original frame · no imported model');return}
 const socket=porchFixture(width)
 if(!assessPorchSurvey(w.world,w.door.id,socket).eligible){
  fallback();text('fit','Fit refused. Using original frame.');return
 }
 pending=true;text('fit','Checking the frame and its clearance…')
 let next
 try{
  next=await kit.place(building,socket,{detail,stone:el('stone').value,leaf:false,eave:true,
   cavity:checked('cavity'),signal:abort.signal})
  if(token!==requestId){next.dispose();return}
  if(!next.root.getObjectByName('Module eave'))throw Error('Missing roof')
  optics.attach(next.root)
  retire();installed=next
  building.userData.surround.visible=false
  hood={width:2.77,height:2.62,depth:.987}
  text('fit',[next.detail+' frame',next.stone==='none'?'no stone':next.stone+' stone',...next.warnings].join(' · '))
 }catch{
  if(token===requestId){
   if(next){optics.detach(next.root);next.dispose()}
   fallback();text('fit','Model unavailable. Original frame restored.')
  }
 }finally{if(token===requestId){pending=false;refresh()}}
}
function updateCopy(undo){
 const result=undo?edits.at(-1):proposeRoof(copy,w.site.id,el('roof').value)
 if(!result)return
 const next=undo?undoRoof(copy,result):applyRoof(copy,result)
 if(undo)edits.pop()
 else edits.push(result)
 copy=next;snow=null
 w.world=copy.world
 w.site=copy.world.sites.find(s=>s.id===w.site.id)
 survey(true);refresh()
}
el('roof').onchange=()=>updateCopy(false)
el('courses').onchange=()=>{
 const choice=el('courses').value
 courses=choice?stoneCourses(w.world,w.door.id,Number(choice)):[]
 if(renderer){
  const matrix=new T.Matrix4()
  for(const [i,p] of courses.entries()){
   stoneLayer.setMatrixAt(i,matrix.makeScale(p.w,p.h,p.d).setPosition(p.x,p.y,p.z))
   stoneLayer.setColorAt(i,new T.Color(p.color))
  }
  stoneLayer.count=courses.length;stoneLayer.visible=!!courses.length
  stoneLayer.instanceMatrix.needsUpdate=true
  if(stoneLayer.instanceColor)stoneLayer.instanceColor.needsUpdate=true
  for(const block of stock)block.visible=!courses.length
 }
 text('blocks',choice?courses.length+' stones · same door and windows':'')
 refresh()
}
function play(enabled){
 playing=enabled
 previous=performance.now()
 text('runFlow',enabled?'Pause':'Play')
}
function seekWater(){
 const frame=region.study.seek(+el('seekFlow').value/1000)
 el('waterNote').hidden=!frame
 if(frame)text('waterNote',frame.head.metres.toFixed(1)+' m · '+frame.seconds.toFixed(1)+' s · '+
  (frame.blocked?'Stopped at marker':frame.stop?'Stop set at 55%':'Downstream')+' · illustrative speed')
 return frame
}
el('runFlow').onclick=()=>{
 if(playing){play(false);return}
 if(+el('seekFlow').value>=1000||seekWater()?.blocked){el('seekFlow').value=0;seekWater();follow()}
 play(true)
}
el('seekFlow').oninput=()=>{play(false);seekWater();follow()}
for(const id of ['flow','dam','collect','alternate','bypass','eventSize','capacity']){
 el(id).onchange=()=>{play(false);survey(true);refresh()}
}
motion.addEventListener('change',()=>{
 play(false);el('runFlow').disabled=motion.matches||!region.study.river
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false)})
el('undoRoof').onclick=()=>updateCopy(true)
el('storm').onchange=()=>{snow=null;survey(true);refresh()}
el('contour').onchange=()=>{survey(true);refresh()}
el('profiles').onchange=()=>{survey(true);refresh()}
for(const id of ['boot','cut','erase'])el(id).onclick=()=>{
 const {tracks,route}=region
 if(!tracks||(!route.ok&&id!=='erase'))return
 try{
  const next=id==='erase'?tracks.undo():tracks[id](route.path)
  snow=next.record
 }catch{
  text('tracks','No more tracks here. Undo a pass or try a different route.')
  return
 }
 survey(true);refresh()
}
el('front').oninput=()=>{el('clock').textContent=(.3*el('front').value).toFixed(1)+' s'}
el('front').onchange=()=>{survey(true);refresh()}
function survey(preserve=false){
 const wet=w.world.water.length>0
 el('roof').value=w.site.roof;el('undoRoof').disabled=!edits.length
 el('revision').textContent=w.site.name+' · revision '+copy.revision
 el('stormTools').hidden=!wet
 el('front').disabled=!wet||!checked('storm')
 el('flood').disabled=!wet
 el('avoid').disabled=!wet
 const next=valley(w.world,w.target,el('atlasPlan'),{season:el('season').value,rain:weather==='rain',
  water:{flow:wet&&checked('flow'),dam:checked('dam'),
   catchment:checked('collect')?{site:w.site.id,options:{capacity:+el('capacity').value,
    progress:+el('eventSize').value/100,bypass:checked('bypass'),alternate:checked('alternate')}}:null},
  engraved:checked('contour'),profiles:checked('profiles'),snow,
  front:wet&&checked('storm')?Number(el('front').value)/100:undefined,
  closed:door.canCross?[]:[w.entry],tide:wet&&checked('flood')?4:0,avoid:wet&&checked('avoid')?['low']:[]})
 region?.dispose();region=next
 const {barrel,river}=region.study
 el('flowGroup').hidden=!wet
 el('dam').disabled=el('seekFlow').disabled=!river
 el('runFlow').disabled=!river||motion.matches
 el('capacity').disabled=el('eventSize').disabled=el('barrelTools').hidden=!checked('collect')
 el('vessel').value=barrel?.fill??0
 text('budget',barrel?[
  el('eventSize').value+'% event',barrel.input.toFixed(1)+' L in',
  barrel.stored.toFixed(1)+' L stored',barrel.outflow.toFixed(1)+' L to '+barrel.outlet
 ].join(' · '):'No surveyed mounting point. Switch eave or survey.')
 seekWater()
 el('snowTools').hidden=!next.tracks
 if(next.tracks){
  snow=next.tracks.record
  el('boot').disabled=el('cut').disabled=!next.route.ok
  el('erase').disabled=!next.tracks.count
  const passes=next.tracks.count===1?'1 pass':next.tracks.count+' passes'
  text('tracks',passes+' · '+next.tracks.marks.length+' marks on exposed snow. Survey changes clear tracks.')
 }
 text('levels',checked('contour')?(next.levels?'Dark lines every 5 m':'No contour at this interval'):'')
 el('clock').textContent=next.front?next.front.seconds.toFixed(1)+' s':'Off'
 el('mile').disabled=!region.route.ok
 if(!preserve||!region.route.ok)el('mile').value=0
 follow()
 const {land,route}=region
 const entry=route.path.find(p=>w.site.doors.includes(p.id))
 text('journey',(route.ok?'Round trip clear for both walkers.'+(entry?' Via '+entry.name+'.':''):'Route held. '+route.reason+'.')+
  ' '+(route.closed.length?'Closed links · '+route.closed.join(', '):'No links closed.')+
  (wet?'':' Dry survey. No river has been added.'))
 text('body',route.trials.map(t=>Math.round(t.body.radius*200)+' cm body · '+(t.ok?'clear':t.reason)).join('   /   ')+
  '   ·   '+land.plants.length+' plants   ·   '+land.drains.length+' drains')
}
function switchMode(to){
 if(to==='entrance'||paused)play(false)
 stop();black()
 mode=renderer&&!paused?to:'country'
 for(const id of ['entrance','aerial','country'])el(id).setAttribute('aria-pressed',String(mode===id))
 for(const id of ['tools','walking','state','report','stonework'])el(id).hidden=mode!=='entrance'
 el('terrain').hidden=mode==='entrance'
 el('atlasPlan').hidden=mode!=='country';view.hidden=mode==='country'
 refresh()
}
function renderStudio(){
 if(mode==='aerial'){region.draw(renderer,cam.aspect);return}
 if(mode!=='entrance')return
 const close=el('distance').value
 if(!trip&&!inside&&close!=='street'){
  const rock=close==='rock'
  cam.position.copy(building.localToWorld(new T.Vector3(rock?-1.09:-.62,rock?.48:1.38,rock?1.46:1.69)))
  cam.lookAt(building.localToWorld(new T.Vector3(rock?-1.48:-1.08,rock?.085:1.25,rock?.63:0)))
 }
 const finish=Object.fromEntries(['contact','smoothing','exposure','glow'].map(k=>[k,checked(k)]))
 const s=optics.render({materials:checked('pbr'),environment:checked('env')?'auto':'off',
  weather,dusk:hour>17,sheltered:z<0,finish})
 text('grade',[(s.light.surfaces.length?s.light.surfaces.length+' mapped surfaces':'Base materials'),
 'Sky '+s.light.environment,'Lens '+(s.finish.active.join(' + ')||s.finish.mode),s.finish.reason,...s.light.omissions].filter(Boolean).join(' · '))
}
for(const id of ['country','aerial','entrance'])el(id).onclick=()=>switchMode(id)
for(const id of ['kit','stone','cavity'])el(id).onchange=fit
for(const id of ['avoid','season','flood'])el(id).onchange=()=>{if(id!=='avoid')snow=null;survey();refresh()}
el('atlas').onclick=()=>{
 stop();black()
 try{openFloorAtlas(w.world,{target:w.target,closed:region.route.closed,avoid:!el('avoid').disabled&&checked('avoid')?['low']:[],hold:!region.route.ok})}
 catch{el('place').textContent='Allow local pop-ups to open the GM atlas.'}
}
function follow(){
 text('mileText',region.follow(+el('mile').value/1000))
}
el('mile').oninput=follow
el('rich').onclick=()=>{
 switchMode('entrance')
 el('kit').value='baked';el('stone').value='scan'
 for(const id of ['cavity','pbr','env','contact','smoothing','glow'])el(id).checked=true
 fit()
}
el('restore').onclick=()=>{
 for(const c of document.querySelectorAll('input[type=checkbox]'))c.checked=false
 for(const id of ['kit','distance','stone','season'])el(id).selectedIndex=0
 hour=18.8;weather='rain';init();switchMode('entrance')
}
view.addEventListener('webglcontextlost',()=>{switchMode('country');text('place','Graphics paused · plan remains available')})
window.addEventListener('pagehide',e=>{if(!e.persisted){resetAttachments();kit.dispose();region?.dispose();player.dispose();renderer?.dispose()}})
init();switchMode('entrance')
requestAnimationFrame(animate)
