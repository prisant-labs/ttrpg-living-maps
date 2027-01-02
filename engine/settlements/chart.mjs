import {waterRows} from './water-strip.mjs'
import {sample} from './walk.mjs'

const roofs={clay:['#d78451','#944f3c'],slate:['#738491','#414f61'],verdigris:['#6aab9a','#337574']}
const ink='#273e39'
export function viewport(bounds,width,height,zoom,pan) {
  const {west,east,north,south}=bounds
  const scale=.91*Math.min(width/(east-west),height/(south-north))*zoom
  const cx=(east+west)/2,cz=(north+south)/2
  return {scale,X:x=>width/2+pan.x+(x-cx)*scale,Z:z=>height/2+pan.z+(z-cz)*scale}
}

export function chart(canvas,world,{path,distance,zoom,pan,closed,site,mini,dusk,props=[],roads=[],plots=[],bearing,position,marks}) {
  const c=canvas.getContext('2d')
  const W=canvas.clientWidth,H=canvas.clientHeight,r=Math.min(devicePixelRatio,2)
  const header=mini?0:56, footer=mini?0:50
  const {scale:s,X,Z:project}=viewport(world.bounds,W,H-header-footer,mini?1:zoom,mini?{x:0,z:0}:pan)
  const Z=z=>header+project(z)
  if(canvas.width!==Math.round(W*r)||canvas.height!==Math.round(H*r)){
    canvas.width=Math.round(W*r);canvas.height=Math.round(H*r)
  }
  c.setTransform(r,0,0,r,0,0)
  c.lineJoin=c.lineCap='round'
  function rect(x,y,w,h,color) {c.fillStyle=color;c.fillRect(x,y,w,h)}
  function line(coords,color,weight,fill) {
    c.beginPath()
    for(const [x,y] of coords)c.lineTo(x,y)
    if(fill){c.fillStyle=fill;c.closePath();c.fill()}
    if(weight){c.strokeStyle=color;c.lineWidth=weight;c.stroke()}
  }
  function dot(x,y,r,fill) {
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill()
  }
  const b=world.bounds
  const wash=c.createLinearGradient(0,0,W,H)
  wash.addColorStop(0,'#efe3c7');wash.addColorStop(.56,'#f8f1de');wash.addColorStop(1,'#d9ceb1')
  rect(0,0,W,H,wash)
  const majorTerrain=world.land.length<32
  if(!mini){
    for(let x=0;x<W;x+=44)rect(x,0,.7,H,'#65593e20')
    for(let z=0;z<H;z+=44)rect(0,z,W,.7,'#65593e20')
  }
  const tones=['#e3d6ad','#d8cfa7','#cdd0a0','#bcc592','#a2b781']
  const levels=world.land.map(t=>t.y),lowest=Math.min(...levels),highest=Math.max(...levels)
  for(const t of world.land){
    const x=X(t.x-t.w/2),z=Z(t.z-t.d/2)
    const k=Math.round((t.y-lowest)*4/Math.max(1,highest-lowest))
    rect(x,z,t.w*s+.8,t.d*s+.8,tones[k])
    if(!mini&&majorTerrain){
      const a=t.w*s,h=t.d*s
      c.strokeStyle='#745638';c.lineWidth=1.5;c.strokeRect(x,z,a,h)
      rect(x,z+h-6,a,6,'#75482940')
      for(let j=3;j<a&&j<12000;j+=7)line([[x+j,z+h],[x+j-3,z+h-6]],'#94614091',1)
    }
  }
  const nodes=new Map(world.nodes.map(n=>[n.id,n]))
  function points(a,b){return [[X(a.x),Z(a.z)],[X(b.x),Z(b.z)]]}
  const rows=waterRows(world.water)
  for(let i=1;i<world.water.length;i++){
    const a=world.water[i-1],d=world.water[i]
    const bank=(v,k)=>{
      const [x,,z]=rows[v===a?i-1:i](k/2)
      return [X(x),Z(z)]
    }
    line([bank(a,1),bank(d,1),bank(d,-1),bank(a,-1)],'#77a9a3',.7,'#77a9a3')
    for(const k of [-.87,.87])line([bank(a,k),bank(d,k)],'#c4e4ce',1)
    if(Math.min(a.width,d.width)>2*Math.hypot(a.x-d.x,a.z-d.z)){
      for(let j=0;j<95;j++){
        const start=bank(j%2?a:d,Math.sin(j*67)*.89)
        const px=start[0],py=start[1]+(j%2?1:-1)*Math.sin(j*11)**2*Math.abs(a.z-d.z)*s
        line([[px,py],[px+8,py-1],[px+13,py]],'#e0f2cf73',1)
      }
    }
  }
  marks?.(c,X,Z,s)
  let seed=771
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  if(!mini){
    for(let i=0;i<6200;i++)rect(rand()*W,rand()*H,rand()*4+.2,rand()+.3,i%2?'#8a654229':'#ffffe73d')
    // Decorative stippling follows the surveyed ground, without adding map objects.
    for(let i=0;i<1250;i++){
      const x=b.west+rand()*(b.east-b.west), z=b.north+rand()*(b.south-b.north)
      const size=Math.min(10,s*(majorTerrain?.88:2.5))
      if(!world.land.some(t=>Math.abs(t.x-x)<t.w/2&&Math.abs(t.z-z)<t.d/2))continue
      if(world.sites.some(t=>Math.abs(t.x-x)<t.w/2+2&&Math.abs(t.z-z)<t.d/2+2))continue
      const px=X(x),py=Z(z)
      if(Math.sin(x*.16)+Math.cos(z*.13)<.7)continue
      dot(px+1,py+2,size,'#4d5a443d')
      dot(px,py,size,'#426754');dot(px-size*.2,py-size*.28,size*.76,'#839e67')
      line([[px,py-size],[px,py+size],[px-size*.55,py]],'#475d48',.8)
    }
  }
  for(const {grain,area} of plots){
    const pts=area.map(([x,z])=>[X(x),Z(z)])
    line(pts,'#938258',1,grain?'#d7ae65':'#98ad56')
    for(let i=.04;i<1;i+=.09){
      const at=(a,b)=>pts[a].map((n,k)=>n+i*(pts[b][k]-n))
      line([at(0,1),at(3,2)],'#65472455',1)
    }
  }
  for(const {a,b,width} of roads)
    line([[X(a[0]),Z(a[1])],[X(b[0]),Z(b[1])]],'#ac885481',Math.max(1,width*s))
  for(const p of props){
    const x=X(p.x),z=Z(p.z)
    if(p.kind==='tree'){
      dot(x,z,Math.max(2,1.6*s),'#486140')
      dot(x-.4*s,z-.4*s,Math.max(1,s),'#97a35a')
    }else dot(x,z,Math.max(2,s),p.kind==='well'?'#357888':'#9c5033')
  }
  for(const outer of [true,false])for(const edge of world.edges){
    const a=nodes.get(edge.a),d=nodes.get(edge.b)
    const w=Math.max(2,s*edge.width),strong=edge.kind==='bridge'
    line(points(a,d),outer?(strong?'#684932':'#a48b66'):(strong?'#e1b376':'#fcf0cb'),w+(outer?2:0))
    if(!outer&&['stair','bridge'].includes(edge.kind)) {
      c.lineCap='butt';c.setLineDash([1,Math.max(3,s*.65)]);line(points(a,d),'#8c6946',w);c.setLineDash([]);c.lineCap='round'
    }
  }
  const lots=[]
  for(const t of world.sites){
    const x=X(t.x),z=Z(t.z),w=s*t.w,d=s*t.d,theta=(t.angle||0)*Math.PI/180
    const [sun,shade]=roofs[t.roof]
    const L=-w/2,T=-d/2,R=w/2,B=d/2
    lots.push({x,z,w,d,theta,id:t.id})
    c.save();c.translate(x,z);c.rotate(theta)
    const depth=Math.min(s*1.8,9)
    rect(L+depth,T+depth,w,d,'#473d3152')
    rect(L,T,w,d,sun)
    const inset=t.culture==='elven'?w*.32:t.culture==='dwarven'?0:w*.12
    line([[L,B],[L+inset,0],[R-inset,0],[R,B]],ink,.8,shade)
    line([[L,T],[L+inset,0],[R-inset,0],[R,T]],ink,.7)
    if(!mini&&w>13){
      for(let j=1;j<8;j++)rect(L,T+d*j/8,w,.7,'#42251552')
      line([[L+inset,0],[R-inset,0]],'#f1c47a',1.5)
      const f=Math.min(w,d)*.16
      rect(R-f*1.6,T+f*.25,f,f,'#583c2c');rect(R-f*1.6,T+f*.25,f,f*.4,'#e5bd86')
      if(t.culture==='dwarven')for(const end of [L,R-f])rect(end,T,f,d,'#322d2966')
    }
    if(t.culture==='gnomish')dot(-w*.22,0,Math.min(w,d)*.18,'#e6ac53')
    if(t.culture==='elven')line([[0,T],[w*.12,0],[0,B],[-w*.12,0]],ink,.6,'#fae1a2')
    c.lineWidth=mini?.6:1.2;c.strokeStyle=ink;c.strokeRect(L,T,w,d)
    if(t.id===site&&!mini){c.lineWidth=3;c.strokeStyle='#fffbed';c.strokeRect(L-3,T-3,w+6,d+6);c.lineWidth=1.5;c.strokeStyle='#a23e24';c.strokeRect(L-5,T-5,w+10,d+10)}
    c.restore()
    for(const id of t.doors){const p=nodes.get(id);dot(X(p.x),Z(p.z),4,ink);dot(X(p.x),Z(p.z),2,'#fffbe9')}
  }
  if(dusk)rect(0,0,W,H,'#242b5a40')
  if(path.length){
    const coords=path.map(t=>[X(t.x),Z(t.z)])
    line(coords,'#ffefc1',mini?3:6);line(coords,'#9e3e22',mini?1.5:3)
    const last=coords.at(-1);dot(...last,mini?3:6,'#9e3e22');dot(...last,mini?1:3,'#fff1cc')
  }
  for(const e of world.edges.filter(e=>closed.includes(e.id))){
    const a=nodes.get(e.a),d=nodes.get(e.b),x=X((a.x+d.x)/2),y=Z((a.z+d.z)/2)
    dot(x,y,10,'#9d3621');for(const i of [-1,1])line([[x-4,y-4*i],[x+4,y+4*i]],'#fff5cf',2)
  }
  if(!mini){
    const marker=position??(path.length?sample(path,distance):null)
    const used=marker?[{x:X(marker.x),z:Z(marker.z),w:26}]:[]
    const label=world.sites.find(t=>t.id===site)?.name??path.at(-1)?.name
    function text(str,x,z,w,align='center'){
      c.textAlign=align;c.lineWidth=3.7;c.strokeStyle='#fff4d8';c.fillStyle='#193332'
      c.strokeText(str,x,z,w);c.fillText(str,x,z,w)
    }
    c.font='700 '+(W<620?14:17)+'px EB,serif'
    for(const t of [...world.sites].sort((a,b)=>Number(b.id===site)-Number(a.id===site)||b.doors.length-a.doors.length)){
      const title=t.id===site?label:t.name
      if(!title||(t.id!==site&&title===label&&site))continue
      const x=X(t.x),z=Z(t.z)-t.d*s/2-(t.id===site?31:9)
      const w=Math.min(c.measureText(title).width,162)
      if(x<w/2+5||x>W-w/2-5||z<75||z>H-30||used.some(a=>Math.abs(x-a.x)<(a.w+w)/2+10&&Math.abs(z-a.z)<23))continue
      text(title,x,z,162);used.push({x,z,w})
    }
    c.font='700 12px DM,sans-serif'
    if(W>410){
      text('N',35,34,20)
      line([[35,40],[28,66],[35,60],[42,66]],ink,1,ink)
    }
    const metres=[1000,500,200,100,50,20,10,5,2,1,.5].find(v=>v*s<W*.21)
    if(metres){
      text(metres+' m',20,H-32,90,'left')
      line([[20,H-25],[20,H-20],[20+metres*s,H-20],[20+metres*s,H-25]],ink,1.7)
    }
  }
  if(path.length){
    const p=position??sample(path,distance),x=X(p.x),z=Z(p.z)
    const size=mini?5:10
    dot(x,z,size+2,'#fffaeb');dot(x,z,size,ink)
    c.save();c.translate(x,z);c.rotate(bearing??p.yaw)
    line([[0,-size*1.3],[size*.6,size*.6],[0,size*.25],[-size*.6,size*.6]],ink,.7,'#ffcd56');c.restore()
  }
  return (x,z)=>lots.findLast(t=>{
    const a=x-t.x,d=z-t.z,cos=Math.cos(t.theta),sin=Math.sin(t.theta)
    return Math.abs(a*cos+d*sin)<=t.w/2&&Math.abs(d*cos-a*sin)<=t.d/2
  })?.id
}
