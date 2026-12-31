import {rng,mix} from '../../generation/random.mjs'
import {along} from './survey.mjs'

const colors=[['#b25937','#713429'],['#28817a','#134c50'],['#49657c','#263d59'],['#ab4b41','#652c30']]
const paper='#f5dfb5',ink='#412f30',jade='#134b50',brass='#ffc96c'
function sheet(c){
  function path(pts,closed=false){
    c.beginPath()
    for(const [i,p] of pts.entries())i?c.lineTo(...p):c.moveTo(...p)
    if(closed)c.closePath()
  }
  function stroke(pts,color,width=.2,dash=[]){
    path(pts)
    c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=width;c.stroke()
    if(dash.length)c.setLineDash([])
  }
  function shape(pts,fill,border,w=.25){
    path(pts,true)
    c.fillStyle=fill;c.fill()
    if(border){c.lineWidth=w;c.strokeStyle=border;c.stroke()}
  }
  function box(x,z,u,v,fill,border,w){
    shape([[x,z],[u,z],[u,v],[x,v]],fill,border,w)
  }
  function disc(x,z,r,color){
    c.beginPath();c.arc(x,z,r,0,2*Math.PI)
    c.fillStyle=color;c.fill()
  }
  return {stroke,shape,box,disc,path}
}
// Contour hachures follow the cliffs. Keep ink and highlights outside
// playable ground, leaving the bright paper for the two routes.
function cliff(c,x,z,rx,rz,r,m){
  const {shape,stroke}=sheet(c),n=9
  const ring=Array.from({length:n},(_,i)=>{
    const a=(i+r.range(-.19,.19))*Math.PI*2/n
    return [rx*Math.cos(a)*r.range(.82,1.04),rz*Math.sin(a)*r.range(.82,1.06)]
  })
  const row=(k,o)=>ring.map(([u,v])=>[x+u*k+o,z+v*k+o])
  shape(row(1,1.75),'#2e172233')
  const foot=row(1,0),mid=row(.63,-.9),cap=row(.47,-1.35)
  shape(foot,m?'#999':'#796364','#412e3555',.32)
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    shape([foot[i],foot[j],mid[j],mid[i]],i>4?'#fff7cd55':'#41233624')
    for(const t of [.16,.4,.64,.88]){
      const at=r=>[mix(r[i][0],r[j][0],t),mix(r[i][1],r[j][1],t)]
      stroke([at(foot),at(mid)],i>4?'#58393e69':'#261a2966',.19)
    }
  }
  shape(mid,m?'#bbb':'#bc996e','#593d436e',.22)
  shape(cap,m?'#ccc':r.pick(['#7a8148','#919453','#b99c72']),'#f9e2a2a1',.29)
}
function land(c,d,m){
  const {shape,box,stroke,disc}=sheet(c)
  const r=rng(d.profile+'/hatching')
  box(-520,-390,520,390,m?'#d7d7d7':'#b8a188')
  // Ridgelines echo the incision of the banks, leaving the river bare.
  for(let i=0;i<76;i++){
    const north=i%2===0,old=[]
    for(let x=-198;x<=200;x+=3){
      const z=(north?-45:122)+(north?-1:1)*(i*.84+3.4*Math.sin(x*.084+i*.04)+1.6*Math.cos(x*.16)+r.range(-.3,.3))
      old.push([x,z])
    }
    stroke(old,i%8===0?'#68463586':'#60453148',i%8===0?.37:.15)
  }
  for(let i=0;i<104;i++){
    const x=r.range(-174,151),z=r.pick([r.range(-86,-66),r.range(141,165)])
    cliff(c,x,z,r.range(7,16),r.range(7,13),r,m)
  }
  for(let i=0;i<42;i++){
    const x=r.pick([r.range(-172,-146),r.range(94,139)])
    cliff(c,x,r.range(-70,137),r.range(8,16),r.range(9,16),r,m)
  }
  for(let i=0;i<9;i++)cliff(c,r.range(-117,-81),r.range(-11,11),8,7,r,m)
  for(let i=0;i<21;i++){
    cliff(c,r.range(-175,-107),r.range(97,141),r.range(8,16),r.range(6,16),r,m)
    if(i%3===0)cliff(c,r.range(102,135),r.range(89,145),9,10,r,m)
  }
  const water=[[-246,19],[-155,21],[-133,29],[-66,30],[82,30],[97,38],[120,35],[121,66],[93,77],
    ...d.bank.slice().reverse(),[-130,73],[-177,88],[-245,73]]
  shape(water,m?'#bdbdbd':'#227980',ink,.7)
  c.save()
  for(let i=0;i<4;i++){
    const t=i*.021
    const row=water.map(([x,z])=>[x,mix(z,50,t)])
    stroke(row,i===0?ink:i===1?paper:'#8dc7b180',i===0?1:.48)
  }
  c.beginPath()
  const {path}=sheet(c)
  path(water,true);c.clip()
  for(let i=0;i<750;i++){
    const x=r.range(-168,121),z=r.range(25,88),w=r.range(1.4,9)
    stroke([[x,z],[x-w*.55,z+.17],[x-w,z-.25]],r()<.34?'#0725346b':'#e9f4de73',r.range(.08,.34))
  }
  for(let z=35;z<66;z+=.63)stroke([[122,z],[r.range(107,116),z+.36]],'#eff7eabd',r.range(.15,.48))
  c.restore()
  for(let i=0;i<150;i++){
    const x=r.range(-137,110),z=r.pick([r.range(-80,-60),r.range(134,154),r.range(-18,16)])
    if(z> -50&&(x> -73||x< -120)&&!(x>86||x< -139))continue
    disc(x+.75,z+1,2.8,'#52362f40')
    const pts=Array.from({length:12},(_,i)=>{
      const t=i*Math.PI/6,w=i%2?1.77:2.92
      return [x+w*Math.cos(t),z+w*Math.sin(t)]
    })
    shape(pts,m?'#898989':r.pick(['#346456','#ad6f2a','#617949']),ink,.18)
    disc(x-.47,z-.6,.85,'#f9df7890')
  }
  shape([[-66,-55],[82,-55],[82,30],[-66,30]],m?'#e3e3e3':'#d5ba90',ink,.62)
  shape([...d.bank,[92,128],[-92,128]],m?'#dfdfdf':'#d4b284',ink,.71)
  shape([...d.bank.filter(p=>p[0]>d.split),[92,128],[d.split,128],[d.split,along(d.bank,d.split)]],
    m?'#ededed':'#dcc296')
  box(-66,-55,82,-14,m?'#eeeeee':'#e3c89f')
  // The ledge shadow records height even in monochrome.
  shape([...d.bank,...d.bank.slice().reverse().map(([x,z])=>[x,z-(x<d.split?2.8:5.2)])],'#24162d66')
  box(-66,30,82,33,'#2111266a')
  box(-66,-14,82,-10,'#37232a3b')
  box(30,4,54,9,'#54332341')
  box(d.split-3,along(d.bank,d.split),d.split,114,'#52232442')
  for(let x=-65;x<82;x+=2)stroke([[x,30],[x+.5,32.3]],'#f0d99966',.24)
  for(let i=0;i<d.bank.length-1;i++){
    const [x,z]=d.bank[i],[u,v]=d.bank[i+1]
    for(let a=x;a<u;a+=1.3){
      const f=mix(z,v,(a-x)/(u-x))
      stroke([[a,f],[a-.53,f-(a<d.split?2.24:4.21)]],'#fff1bc77',.22)
    }
  }
  for(const e of [-1,1]){
    for(let i=0;i<7;i++){
      const x=e===1?r.range(-19,55):r.range(-90,-76),z=e===1?32:along(d.bank,x)-3
      cliff(c,x,z,2.7,2.2,r,m)
    }
  }
  box(-40,114,40,118,m?'#aaa':'#816151')
  box(-134,-28,-126,28,m?'#f4f4f4':paper,ink,.46)
  for(const p of d.flights)if(p.kind==='ramp'){
    box(p.x,p.z,p.u,p.v,m?'#fafafa':paper,ink,.42)
    const dir=Math.sign(p.end-p.y),z=(p.z+p.v)/2
    for(let x=p.x+9;x<p.u;x+=14)stroke([[x-dir*2,z-1.7],[x,z],[x-dir*2,z+1.7]],'#77573d',.48)
  }
}
function roof(c,l,m){
  const {shape,stroke,disc,box}=sheet(c)
  const [lit,shade]=m?['#b9b9b9','#757575']:colors[l.palette]
  c.save();c.translate(l.x,l.z);c.rotate(l.turn)
  const w=l.w/2+.72,h=l.depth/2+.75,v=h+l.projection-.6
  const count=l.kind==='saw'?2:1
  box(-w+1,-h+1.2,w+1,v+1.2,'#40271655')
  for(let i=0;i<count;i++){
    const x=-w+i*2*w/count,u=-w+(i+1)*2*w/count,t=x+(u-x)*(l.kind==='saw'?.83:l.kind==='saltbox'?.33:.5)
    box(x,-h,u,v,lit,ink,.57);box(t,-h,u,v,shade,ink,.3)
    for(let a=x+.7;a<u-.3;a+=1.23)stroke([[a,-h+.42],[a,v-.48]],'#fff1be66',.19)
    stroke([[t,-h],[t,v]],ink,1.04)
    stroke([[t,-h],[t,v]],m?'#fff':brass,.33)
  }
  for(const x of [-w+.27,w-.27])stroke([[x,-h],[x,v]],'#f8cd8f',.26)
  if(l.kind==='kiln'||l.kind==='saw'){
    for(const s of (l.kind==='kiln'?[-1,1]:[1])){
      const x=s*l.w*.226,w=l.kind==='kiln'?2.9:1.5
      disc(x,0,w+.25,ink);disc(x,0,w-.18,m?'white':brass);disc(x,0,w-.85,ink)
      disc(x-.26,-.26,w*.28,'#e37440')
    }
  }
  if(['bell','tin','charcoal'].includes(l.id)){
    const size=l.id==='bell'?4.35:3.38
    for(let i=0;i<4;i++){
      const end=i*Math.PI*.5
      shape([[0,0],[Math.sin(end)*size,Math.cos(end)*size],
        [Math.cos(end)*size,-Math.sin(end)*size]],i%2?jade:shade,ink,.27)
    }
    disc(0,0,.58,brass)
  }
  if(l.kind==='hoist'){
    box(-2.4,v-3,2.4,v+3,ink)
    box(-1.7,v-2,1.7,v+2,paper)
    stroke([[-2.7,v+2],[2.7,v+2]],brass,.72)
  }
  if(l.kind==='saw'&&l.h>=11||l.kind==='gable'&&l.h>13){
    const w=Math.min(l.w/2-.52,6.2)
    for(let i=0;i<7;i++)box(w*(2*i/7-1),v,w*(2*(i+1)/7-1),l.depth/2+3.63,
      i%2?paper:l.kind==='saw'?jade:'#af4733',ink,.11)
  }
  shape([[-1.4,v],[1.4,v],[1.4,v+.56],[-1.4,v+.56]],ink)
  c.restore()
}
function stair(c,p,m){
  const {stroke,box,shape}=sheet(c)
  const axis=p.axis==='x',w=axis?p.v-p.z:p.u-p.x
  c.save()
  c.translate(axis?p.x:(p.x+p.u)/2,axis?(p.z+p.v)/2:p.v)
  if(!axis)c.rotate(-Math.PI/2)
  box(0,-w/2,20,w/2,m?'#eee':'#dfaf71',ink,.7)
  for(let i=1;i<16;i++)stroke([[i*1.25,-w/2],[i*1.25,w/2]],ink,.31)
  stroke([[2,0],[16,0]],paper,2)
  stroke([[2,0],[16,0]],ink,.78)
  shape([[17.5,0],[13.3,-2.36],[13.3,2.36]],ink,paper,.32)
  c.restore()
}
function span(c,p,hidden,m){
  const {stroke,box}=sheet(c)
  if(hidden){
    for(const x of [p.x,p.u])stroke([[x,p.z],[x,p.v]],ink,.47,[1.3,1.2])
    return
  }
  box(p.x+1,p.z+1,p.u+1,p.v+1,'#381e2063')
  box(p.x,p.z,p.u,p.v,m?'#ddd':'#bb8054',ink,.56)
  for(let z=p.z+.4;z<p.v;z+=1.45)stroke([[p.x,z],[p.u,z]],ink,.22)
  for(const x of [p.x+.48,p.u-.48]){
    stroke([[x,p.z],[x,p.v]],ink,.96)
    stroke([[x,p.z],[x,p.v]],m?'white':brass,.35)
    for(let z=p.z;z<=p.v;z+=7)box(x-.58,z-.58,x+.58,z+.58,ink)
  }
}
export function draw(c,d,cfg,{level='all',mono=false,detail=true}={}){
  c.save()
  c.lineCap='round';c.lineJoin='round'
  const {stroke,disc}=sheet(c)
  land(c,d,mono)
  const {box,shape}=sheet(c)
  // Apron, bronze mill axle and the blades seen edge-on from above.
  box(-49,30,-25,38,'#34262870')
  box(-48.5,32,-25.5,36,mono?'#aaa':'#985435',ink,.35)
  for(let x=-48;x<=-26;x+=1.67)stroke([[x,32],[x,36]],mono?'#333':brass,.43)
  for(const z of [32,36])stroke([[-49,z],[-25,z]],ink,.45)
  stroke([[-37,30],[-37,38]],ink,1.5)
  for(const p of d.edges){
    if(p.style==='wall'||p.style==='split')continue
    if(p.layer==='upper'&&level==='lower')continue
    stroke([[p.x,p.z],[p.u,p.v]],ink,.38)
  }
  for(const [x,u] of [[-56,-18],[18,30],[54,65],[75,82]]){
    for(let a=x+1;a<u;a+=1.15)stroke([[a,-14],[a-.58,-12.56]],ink,.27)
    stroke([[x,-14],[u,-14]],ink,.72)
  }
  for(const pass of [0,1,2])for(const {points,y,width,id} of d.roads){
    c.lineCap='butt'
    const paint=(path,h)=>{
      c.globalAlpha=(level==='lower'&&h===10||level==='upper'&&h===0)?.33:1
      stroke(path,pass===0?'#633d2a99':pass===1?(mono?'#fff':paper):'#90673392',
        pass===0?width+.53:pass===1?width:.32,pass===2?[1.9,1.4]:[])
    }
    if(id==='kiln'){
      paint(points.slice(0,3),0)
      paint(points.slice(3),10)
    }else paint(points,y)
  }
  c.globalAlpha=1;c.lineCap='round'
  for(const p of d.roads){
    if(p.id==='kiln'||p.id==='return-high'||p.id==='return-low')continue
    for(const [x,z] of p.points)disc(x,z,.47,ink)
  }
  // Kiln Court's round inlay follows the actual control point.
  if(level!=='lower'){
    const {x,z}=d.handle
    for(let i=0;i<12;i++){
      const p=(a,r)=>[x+Math.cos(a*Math.PI/6)*r,z+Math.sin(a*Math.PI/6)*r]
      shape([p(i,3.45),p(i+1,3.45),p(i+1,5),p(i,5)],i%2?paper:mono?ink:jade,ink,.14)
    }
  }
  for(const p of d.pads){
    if(p.kind==='steps')stair(c,p,mono)
    if(p.kind==='span'||p.kind==='bridge'){
      c.globalAlpha=p.y===0&&level==='upper'?.4:1
      span(c,p,p.kind==='span'&&level==='lower',mono)
      c.globalAlpha=1
    }
  }
  for(const [a,b,w] of [[70,1,10],[70,d.bank[5][1]-1,10],[-60,d.bank[1][1]-1,12]]){
    if(level==='lower'&&a===70||level==='upper'&&a===-60)continue
    c.save();c.translate(a,b)
    box(-w/2-1,-2,w/2+1,2,mono?'#bbb':jade,ink,.43)
    box(0,-2,w/2+1,2,'#230d234d')
    stroke([[0,-2.4],[0,2.4]],mono?'white':brass,.65)
    c.restore()
  }
  if(level!=='upper'){
    // Trace the street beneath the span. Cased dashes end at its edges.
    for(const z of [19,29])stroke([[64,z],[76,z]],mono?'#444':ink,.52,[1.25,1.16])
  }
  for(const l of d.lots){
    c.globalAlpha=level==='upper'&&!l.y||level==='lower'&&l.y?.42:1
    stroke([...l.parcel,l.parcel[0]],detail?'#56331eac':'#56331e86',.31,[.62,.72])
    roof(c,l,mono)
    if(detail)disc(...l.apron,.32,mono?ink:jade)
  }
  const r=rng('paper')
  c.globalAlpha=.16
  for(let i=0;i<6200;i++){
    c.fillStyle=i%2?'#6c5140':'#fff7d7'
    c.fillRect(r.range(-157,149),r.range(-85,159),r.range(.15,.61),r.range(.12,.41))
  }
  c.restore()
}
