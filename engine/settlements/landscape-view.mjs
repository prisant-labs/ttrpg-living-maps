import {bankHeight} from './landscape.mjs'

// These are transient overlays on the same projected survey. Chart labels,
// the route, closure symbols and visitor marker are drawn afterwards.
export function seasonMarks(c,visit,X,Z,scale) {
  if(!visit||visit.season==='dry')return
  const {season,banks,world}=visit
  const frozen=season==='frost'
  c.save()
  c.lineCap='round'
  c.strokeStyle=frozen?'#eefafa':'#eef8e4'
  for(let i=1;i<world.water.length;i++){
    const a=world.water[i-1],b=world.water[i]
    const u=X(b.x)-X(a.x),v=Z(b.z)-Z(a.z)
    const len=Math.hypot(u,v)
    if(len<6)continue
    const n=Math.min(12,Math.ceil(len/25))
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,w=Math.min(9,(a.width*(1-t)+b.width*t)*scale*.25)
      c.save()
      c.translate(X(a.x)+t*u,Z(a.z)+t*v)
      c.rotate(Math.atan2(v,u))
      c.lineWidth=frozen?1.5:1
      c.beginPath()
      c.moveTo(-w*.4,-w)
      c.lineTo(w*.4,0)
      c.lineTo(-w*.4,w)
      if(frozen){c.moveTo(-w*.35,0);c.lineTo(w*.6,-w*.7)}
      c.stroke()
      c.restore()
    }
  }
  c.strokeStyle=frozen?'#95afbf':'#44877f'
  c.lineWidth=1
  for(const b of banks){
    const r=Math.min(7,Math.min(b.w,b.d)*scale*.36)
    if(r<2)continue
    c.save()
    c.translate(X(b.x),Z(b.z));c.rotate(Math.atan2(b.dz,b.dx))
    c.beginPath()
    c.moveTo(-r,0);c.lineTo(r,0);c.lineTo(.4*r,-.4*r)
    c.moveTo(r,0);c.lineTo(.4*r,.4*r)
    c.stroke();c.restore()
  }
  if(frozen){
    c.fillStyle='#e6f6ff45'
    for(const b of world.land)c.fillRect(X(b.x-b.w/2),Z(b.z-b.d/2),b.w*scale,b.d*scale)
  }
  c.restore()
}

function banks(g,visit){
  const frost=visit.season==='frost'
  g.frame(0,0,0)
  g.use('stream bank')
  for(const b of visit.banks){
    const points=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v])=>{
      const x=b.x+u*b.w/2,z=b.z+v*b.d/2
      return [x,bankHeight(b,x,z),z]
    })
    g.face(frost?0xc5d8e3:visit.season==='thaw'?0x8d9a6b:0x758655,...points)
    for(let i=0;i<4;i++){
      const a=points[i],q=points[(i+1)%4]
      g.face(0x857156,q,a,[a[0],b.y-.11,a[2]],[q[0],b.y-.11,q[2]])
    }
  }
  for(const {x,y,z,size} of visit.tufts){
    for(let j=-1;j<=1;j++)
      g.face(frost?0xb7aa80:0x6c8338,[x-.045,y-.025,z],[x+j*.11,y+size*(1-Math.abs(j)*.24),z+.08],[x+.045,y-.025,z])
  }
}

// Mutate only geometry owned by a fresh composition. Do not adjust materials
// in the shared texture cache or tint the player sheet.
function seasonColour(scene,season) {
  scene.traverse(mesh=>{
    const colour=mesh.geometry?.attributes?.color
    if(!colour||!['grass','trees','water','roof'].includes(mesh.name))return
    const normal=mesh.geometry.attributes.normal
    for(let i=0;i<colour.count;i++){
      const r=colour.getX(i),g=colour.getY(i),b=colour.getZ(i)
      if(season==='frost'){
        const amount=mesh.name==='water'?.76:mesh.name==='trees'?.24:
          mesh.name==='roof'?.62*Math.max(0,normal.getY(i)):.82
        colour.setXYZ(i,r*(1-amount)+.73*amount,g*(1-amount)+.86*amount,b*(1-amount)+.95*amount)
      }else if(mesh.name==='water'){
        colour.setXYZ(i,r*1.26+.02,g*.78,b*.71)
      }else if(mesh.name==='grass'){
        colour.setXYZ(i,r*.84,g*.90,b*.92)
      }
    }
    colour.needsUpdate=true
  })
}

export function seasonalKit(kit,visit) {
  if(!visit||visit.season==='dry')return kit
  return {...kit,
    seasonalClosures:visit.closed,
    dress(g,world){
      if(world!==visit.world)throw new TypeError('Rebuild the seasonal view from its visit')
      kit.dress?.(g,world)
      if(visit.banks.length)banks(g,visit)
    },
    install(scene,world){
      seasonColour(scene,visit.season)
      return kit.install?.(scene,world)
    }
  }
}
