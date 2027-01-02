import {clamp,mix,noise} from '../generation/random.mjs'

const palettes={
  spring:[0xa4b473,0x688853,0x66934a],
  summer:[0xc3b170,0x769052,0x517038],
  autumn:[0xc79858,0x977141,0x994f24],
  winter:[0xa79c7d,0x79806a,0x6f674f]
}
const css=n=>'#'+n.toString(16).padStart(6,'0')
function blend(a,b,k){
  let value=0
  for(const shift of [16,8,0])value=value*256+Math.round(mix((a>>shift)&255,(b>>shift)&255,k))
  return value
}
const treatments=new WeakMap()
function paint(land){
  if(treatments.has(land))return treatments.get(land)
  const colors=palettes[land.state.season]
  const ground=land.terrain.faces.map(points=>{
    const [a,b,c]=points
    const x=(a.x+b.x+c.x)/3,z=(a.z+b.z+c.z)/3,y=(a.y+b.y+c.y)/3
    const {snow,wetness}=land.field(x,z,y)
    const tone=blend(colors[0],colors[1],noise(x/14,z/16))
    const color=blend(blend(tone,0x3d514c,.5*wetness),0xe7eeee,snow)
    // One two-metre contour per facet at most, keeping steep slopes legible.
    const low=Math.min(a.y,b.y,c.y),level=Math.floor(low/2)*2+2
    const contour=[]
    for(let i=0;i<3;i++){
      const p=points[i],q=points[(i+1)%3]
      if((p.y<level)!==(q.y<level)){
        const t=(level-p.y)/(q.y-p.y)
        contour.push({x:mix(p.x,q.x,t),z:mix(p.z,q.z,t)})
      }
    }
    return {points,color,plan:css(blend(color,0xfdf3cf,.48)),contour}
  })
  const plants=land.plants.map(p=>{
    const base=p.variety==='rush'?0x847138:p.variety==='fern'?0x386c54:colors[2]
    return {...p,color:blend(base,0xe1ece7,p.snow),
      dx:p.height*p.exposure*land.state.wind.x*.4,dz:p.height*p.exposure*land.state.wind.z*.4}
  })
  const data={ground,plants}
  treatments.set(land,data)
  return data
}

export function drawLandscape(c,land,{X,Z,scale,mini=false}){
  const {ground,plants}=paint(land)
  c.save()
  function path(points,color,width,fill=false){
    c.beginPath()
    c.moveTo(X(points[0].x),Z(points[0].z))
    for(let i=1;i<points.length;i++)c.lineTo(X(points[i].x),Z(points[i].z))
    if(fill){c.closePath();c.fillStyle=color;c.fill()}
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  for(const {points,plan} of ground)path(points,plan,.7,true)
  if(!mini)for(const {contour} of ground)if(contour.length===2)path(contour,'#76593c70',.8)
  for(const {points,ice} of land.water.facets)
    path(points,ice?'#c8e2e4':land.state.tide?'#407b90':'#5c9897',.65,true)
  for(const {poly:[a,b,d,e]} of land.water.reaches){
    path([a,b],'#466362',1.1);path([d,e],'#466362',1.1)
  }
  if(!mini){
    for(const drain of land.drains)if(drain.input&&drain.path.length)
      path(drain.path,'#257a95b0',1.1)
    for(const p of plants){
      const x=X(p.x),z=Z(p.z),size=clamp(scale*p.height,1,6)
      c.beginPath()
      c.moveTo(x-size,z-size*.6);c.lineTo(x,z);c.lineTo(x+size,z-size)
      c.moveTo(x,z);c.lineTo(x+p.dx*scale,z-size*1.65+p.dz*scale)
      c.strokeStyle=css(p.color);c.lineWidth=.95;c.stroke()
    }
  }
  c.restore()
}

const pos=({x,y,z})=>[x,y,z]
export function buildLandscape(g,land,{bottom}){
  const {ground,plants}=paint(land)
  g.frame(0,0,0)
  g.use('grass')
  for(const {points,color} of ground)g.face(color,...points.map(pos))
  g.use('terrain')
  for(const [a,b] of land.terrain.walls)
    g.face(0x806751,pos(a),pos(b),[b.x,bottom,b.z],[a.x,bottom,a.z])
  for(const {points,ice} of land.water.facets){
    g.use(ice?'ice':'water')
    g.face(ice?0xb3d6dc:land.state.tide?0x286782:0x267c7c,...points.map(pos))
  }
  // Close exposed water edges at cuts, high stage and the map boundary.
  // Inset the foot of the skirt slightly to avoid coplanar bank walls.
  const {reaches}=land.water
  function skirt(p,q,u,v){
    const foot=(a,b)=>[mix(a.x,b.x,.002),bottom,mix(a.z,b.z,.002)]
    g.face(0x28646a,pos(p),pos(q),foot(q,v),foot(p,u))
  }
  g.use('terrain')
  for(const [i,{poly:[a,b,c,d]}] of reaches.entries()){
    skirt(a,b,d,c);skirt(c,d,b,a)
    if(i===0)skirt(d,a,c,b)
    if(i===reaches.length-1)skirt(b,c,a,d)
  }
  for(const drain of land.drains)if(drain.input&&drain.path.length){
    g.use('runoff')
    const path=drain.path
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i]
      if(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.001)continue
      g.beam(0x669ba6,[a.x,a.y+.023,a.z],[b.x,b.y+.023,b.z],.034)
    }
  }
  if(plants.length)g.use('trees')
  for(const p of plants){
    const {x,y,z,height:h,color,dx,dz,phase}=p
    for(let j=0;j<5;j++){
      const angle=phase+j*2.4,u=Math.cos(angle),v=Math.sin(angle)
      const w=p.variety==='rush'?.032:.068
      g.face(g.tint(color,.77+j*.09),[x+w*v,y-.035,z-w*u],[x-w*v,y-.035,z+w*u],
        [x+dx+u*h*.49,y+h*(1-j*.105),z+dz+v*h*.49])
    }
  }
}
