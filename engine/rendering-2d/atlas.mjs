import { rng, noise } from '../generation/random.mjs'
import { toLocal, toWorld } from '../geography/coordinates.mjs'
import { roofFixtures } from '../geography/roofs.mjs'
import { terrain, wetBanks } from '../geography/terrain.mjs'
import { landforms } from './landforms.mjs'
import { drawSkyline } from './skyline.mjs'
import { portPath } from '../geography/storm.mjs'
import { transitName } from '../geography/transit.mjs'

const ink='#433524',cream='#fff3cc', pine='#183e38',red='#942e21'
const tau=2*Math.PI

// Projection uses the same east/south plane as the walk. Picking is the
// inverse transform, independent of device pixels or the exported scale.
export function atlas(canvas,w,{index=0,zoom=false,trace=false,pose=null}={}) {
  const g=canvas.getContext('2d'),W=canvas.width,H=canvas.height
  const s=Math.min(W/(zoom?254:384),H/(zoom?184:316))
  const X=W/2,Z=H/2+(zoom?18:-10)*s
  const r=rng('engraving'),forge=w.kind==='forge',port=w.kind==='port'
  const ochre=forge?'#cda773':'#e5cf96'
  g.resetTransform()
  g.fillStyle='#e7d5a5'
  g.fillRect(0,0,W,H)
  g.save()
  g.setTransform(s,0,0,s,X,Z)
  g.lineJoin=g.lineCap='round'
  function line(pts,color,width,dash=[]){
    g.beginPath()
    for(const [i,[x,z]] of pts.entries())i?g.lineTo(x,z):g.moveTo(x,z)
    g.strokeStyle=color
    g.lineWidth=width
    g.setLineDash(dash)
    g.stroke()
    g.setLineDash([])
  }
  function fill(pts,color,edge=null,width=.5) {
    g.beginPath()
    pts.forEach(([x,z],i)=>i?g.lineTo(x,z):g.moveTo(x,z))
    g.closePath()
    g.fillStyle=color
    g.fill()
    if(edge){g.lineWidth=width;g.strokeStyle=edge;g.stroke()}
  }
  function circle(x,z,radius,c,l,width=.5){
    g.beginPath();g.arc(x,z,radius,0,tau)
    g.fillStyle=c;g.fill()
    if(l){g.strokeStyle=l;g.lineWidth=width;g.stroke()}
  }
  function text(t,x,z,size,c=pine,outline=cream,font='EB'){
    g.textAlign='center';g.textBaseline='middle'
    g.font='650 '+size+'px '+font
    if(outline){g.lineWidth=size*.31;g.strokeStyle=outline;g.strokeText(t,x,z)}
    g.fillStyle=c;g.fillText(t,x,z)
  }
  const q=(x,z,a,b)=>[[x-a,z-b],[x+a,z-b],[x+a,z+b],[x-a,z+b]]
  const region=g.createLinearGradient(-116,-125,84,120)
  region.addColorStop(0,forge?'#a48371':'#92a56a')
  region.addColorStop(.5,ochre)
  region.addColorStop(1,forge?'#d8b57f':'#b3b572')
  fill(q(0,0,450,500),region)
  for(let i=0;i<1900;i++){
    const x=r.range(-260,260),z=r.range(-224,230)
    circle(x,z,2+15*r(),noise(x/72,z/72)>.55?'#56784213':'#fff1be1e')
  }

  // Cross sections through the actual terrain give level curves on the sheet.
  const stride=5
  let above
  for(let z=-170;z<=190;z+=stride){
    const row=[]
    for(let x=-220;x<=220;x+=stride){
      const y=terrain(w,x,z)
      const p=[x,z,y]
      const i=row.length
      row.push(p)
      if(!above||!i)continue
      const cell=[above[i-1],above[i],p,row[i-1]]
      const dy=p[2]-cell[0][2]
      if(Math.abs(dy)>2)fill(cell,dy<0?'#5a312816':'#fff3c828')
      for(let h=4;h<145;h+=6){
        const cut=[]
        cell.forEach(([u,v,k],j)=>{
          const [a,b,c]=cell[(j+1)%4]
          if((k<h)===(c<h))return
          cut.push([u+(a-u)*(h-k)/(c-k),v+(b-v)*(h-k)/(c-k)])
        })
        if(cut.length===2)line(cut,'#673e346a',.36)
      }
    }
    above=row
  }
  const banks=wetBanks(w)
  const bank=(sign,margin=0)=>banks.map(a=>[a.x+sign*(a.width/2+margin),a.z])
  const water=[...bank(-1),...bank(1).reverse()]
  const blue=g.createLinearGradient(0,-102,0,145)
  blue.addColorStop(0,'#80c9b0');blue.addColorStop(.45,forge?'#426f83':'#409993')
  blue.addColorStop(1,port?'#347798':'#417e85')
  fill(water,blue,'#54462d',1.4)
  for(const side of [-1,1]){
    line(bank(side,-.7),'#fff6ca',.87)
    line(bank(side,-2.1),'#f0fad0a8',.41,[2,1])
    line(bank(side,2),'#775837',.34,[.55,.93])
  }
  for(const a of w.river.samples){
    for(let j=0;j<a.width/6;j++){
      const x=a.x+r.range(-.43,.43)*a.width
      const z=a.z+r()
      line([[x,z],[x+.8,z+1.1],[x+1.4,z+2]],'#dbffe792',.28)
    }
  }
  for(let i=0;i<100;i++){
    const x=r.range(-.46,.46)*w.profile.width
    line([[x,-106],[x+r()-.5,r.range(-102,-98)]],cream,.32)
    circle(x,r.range(-100,-96),r.range(.45,2.1),'#faffdfb8')
  }
  landforms(w,{line,fill,circle})
  const flood=w.river.water>0
  const ways=w.roads.concat(w.buildings.filter(b=>!b.landmark).map(b=>({points:b.path,width:3})))
  for(const a of ways)line(a.points,'#77552f',a.width+1.05)
  for(const a of ways)line(a.points,'#f7dfac',a.width)
  for(const a of ways){
    line(a.points,'#cda66e85',a.width*.42,[.32,1.8])
    line(a.points,'#fff7ce',.5,[2,3])
  }
  if(flood)fill(water,'#316785bc')
  for(const {x,z,radius,kind} of w.trees){
    const a=radius*.91
    circle(x+a*.38,z+a*.53,a,'#42372a50')
    const points=Array.from({length:14},(_,i)=>{
      const t=tau*i/14, d=a*(i%2?.69:1)*r.range(.86,1.13)
      return [x+d*Math.cos(t),z+d*Math.sin(t)]
    })
    fill(points,kind==='pine'?'#355744':forge?'#a76437':'#5c7840','#3e4527',.49)
    fill(points.map(([u,v])=>[x+(u-x)*.68-a*.12,z+(v-z)*.68-a*.16]),kind==='pine'?'#89a269':forge?'#dca148':'#b0be58')
    circle(x-a*.33,z-a*.31,a*.144,'#fffac2')
  }
  for(const b of w.buildings){
    const P=(u,v)=>toWorld(b,u,v)
    const roof=(a,c,offset=0)=>{
      const corners=q(0,offset,a,c).map(t=>P(...t))
      fill(corners.map(([u,v])=>[u+2.5,v+3]),'#271f275a')
      fill(corners,b.roof,ink,.85)
      fill([P(0,offset-c),P(a,offset-c),P(a,offset+c),P(0,offset+c)],'#13172749')
      for(let j=-a+1;j<a;j+=1.82)line([P(j,offset-c),P(j,offset+c)],'#f8d59585',.33)
      for(let j=-c+1;j<c;j+=4.5)line([P(-a,j+offset),P(a,j+offset)],'#31232299',.33)
      line([P(0,offset-c),P(0,offset+c)],ink,1.42)
      line([P(0,offset-c),P(0,offset+c)],'#ffc665',.72)
    }
    if(b.wing)roof(8,6,-b.d/2-6)
    roof(b.w/2,b.d/2)
    if(!b.landmark)continue
    if(b.skyline)drawSkyline(g,b)
    else for(const {x,z,kind,scale} of roofFixtures(b)){
      if(kind==='vent'||kind==='lookout'){
        fill(q(x,z,3.7,3.7).map(t=>P(...t)),ochre,ink)
        fill(q(x,z,2.4,2.4).map(t=>P(...t)),kind==='vent'?'#df6c2e':b.roof,ink)
      }else if(kind==='mast'){
        line([P(x-4,z),P(x+4,z)],ink,1.43)
        circle(...P(x,z),1.67,cream,ink)
      }else {
        circle(...P(x,z),4.3*scale,ochre,ink)
        circle(...P(x,z),2.7*scale,b.roof)
      }
    }
    fill(q(b.bay,b.d/2+1.8,5,1.8).map(t=>P(...t)),b.roof,ink)
    if(b.wing)circle(...b.rear.center,1.48,cream,ink)
    if(b===w.buildings[index]){
      const loop=[...b.footprint,b.footprint[0]]
      line(loop,cream,1.73);line(loop,red,.82)
    }
    circle(...b.door.center,2.1,b===w.buildings[index]?red:pine,cream,.76)
  }
  const l=w.bridge.length/2
  fill(q(0,0,l,6.5),forge?'#aa8980':'#b97945',ink,.92)
  for(let x=-l+1;x<l;x+=2)line([[x,-6],[x,6]],ink,.36)
  for(const side of [-1,1])line([[-l,side*5.6],[l,side*5.6]],'#ffd484',.79)
  if(w.transit?.lifts){
    const path=w.transit.lifts.map(l=>[l.x,l.z])
    line(path,ink,6.8)
    line(path,ochre,4.6,[1.1,.65])
    for(const [x,z] of path){
      fill(q(x,z,5.2,5.2),pine,cream)
      text('↕',x,z+.5,7.2,cream,null,'DM')
    }
  }else if(!port)line(w.features.map(f=>f.at),ink,2.15,[.56,1])
  for(const {kind,at:[x,z]} of w.features){
    if(kind==='wharf'){
      const p=w.transit?.docks.find(d=>d.z===z)
      if(p)line([[x,z],[p.bank,z]],ink,5)
      fill(q(x+(p?4*p.side:0),z,7,13),flood?'#537c89':'#9c6236',ink)
      if(flood)for(const s of [-1,1])line([[x-4,z-4*s],[x+4,z+4*s]],'#fff2bd',1.73)
    }
    else if(kind==='sloop'){
      fill([[x-3,z-14],[x+4,z-6],[x+5,z+7],[x+2,z+14],[x-3,z+5],[x-6,z-8]],ink)
      fill([[x-6,z+3],[x,z-9],[x+8,z+3],[x,z]],cream,ink)
    }else {
      circle(x,z,8,forge?'#67454a':'#367960',ink,.81)
      circle(x,z,5.8,'#d59940',ink)
      circle(x,z,3.7,pine,cream)
    }
  }
  for(const b of w.transit?.district?.buildings??[]){
    if(b.tower){
      circle(b.x,b.z,5.9,ink,cream)
      circle(b.x,b.z,4.15,flood?'#ffc355':red,ink)
      circle(b.x,b.z,1.8,cream)
    }else{
      fill(q(0,0,b.width/2,b.depth/2).map(v=>toWorld(b,...v)),b.roof,ink,.7)
      line([toWorld(b,0,-4.5),toWorld(b,0,4.5)],ochre,1.15)
    }
  }
  if(flood)for(const p of w.transit.district.lamps)circle(p.x,p.z,1.45,'#ffca4e',ink)
  if(w.transit?.docks && (trace||w.wave===10)){
    const path=portPath(w,index?1:-1)
    line(path,cream,3.45)
    line(path,flood?'#7f2c18':'#2b6158',2.2,[3,1])
    circle(...path.at(-1),3.28,red,cream)
  }
  if(trace){
    const path=[[0,0],...w.buildings[index].approach]
    line(path,cream,2.3)
    line(path,red,1.46,[2,2])
  }
  // Keep the names outside the editable footprint and the landing.
  const fs=Math.max(5.2,Math.min(8.8,13/s))
  for(let i=0;i<2;i++){
    const b=w.buildings[i], x=b.origin[0]+(i?1:-1)*5
    const z=-74
    const width=fs*(b.name.length*.25+1.2)
    line([[x,z],[x,b.origin[1]-b.d/2-1]],ink,.59)
    fill(q(x,z,width,fs*.86),i===index?red:pine,cream,.75)
    text(b.name,x,z+.35,fs,cream,null)
  }
  if(!zoom){
    text(w.name.toUpperCase(),0,-126,10.5,ink)
    text('WEST BANK',-104,94,5.6);text('EAST BANK',107,94,5.6)
  }
  if(pose){
    const crossing=transitName(w,pose)
    if(crossing && w.transit?.lifts){
      const label=crossing.includes('street')?'LOWER':'UPPER'
      const unit=Math.max(5,11/s)
      fill(q(pose.x,pose.z+unit*2.6,unit*2.24,unit*.83),pine,cream)
      text(label,pose.x,pose.z+unit*2.6,unit,cream,null,'DM')
    }
    const a=Math.max(3.7,8/s)
    fill([[0,-a],[a*.77,a*.7],[0,a*.38],[-a*.77,a*.7]].map(t=>toWorld({origin:[pose.x,pose.z],turn:pose.yaw},...t)),red,cream,.94)
  }
  for(let i=0;i<11000;i++){
    g.fillStyle=i%2?'#6e42191b':'#fff2ca42'
    g.fillRect(r.range(-245,245),r.range(-190,190),r.range(.2,1.73),.28)
  }
  g.restore()
  g.save()
  g.translate(32,H-46)
  circle(0,0,21,cream,ink,1.1)
  for(let i=0;i<8;i++){
    g.rotate(tau/8)
    fill([[0,-19],[4,0],[-4,0]],i===7?red:pine)
  }
  text('N',0,-28,15)
  g.restore()
  g.save();g.translate(W-50*s-24,H-28)
  fill(q(25*s,0,25*s+10,15),'#fff4dcd4')
  line([[0,-5],[50*s,-5]],ink,5);line([[0,-5],[25*s,-5]],'#be6738',5)
  text('50 ft',25*s,6,12,ink,null,'DM')
  g.restore()
  return (x,z)=>w.buildings.slice(0,2).findIndex(b=>{
    const u=(x-X)/s,v=(z-Z)/s
    const [a,c]=toLocal(b,u,v)
    return Math.abs(a)<b.w/2+2 && Math.abs(c)<b.d/2+2 ||
      b.wing&&Math.abs(a)<8&&c<0&&c> -b.d/2-12 ||
      Math.abs(u-b.origin[0])<31&&Math.abs(v+74)<8
  })
}
