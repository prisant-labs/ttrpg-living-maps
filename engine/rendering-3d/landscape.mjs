import { Frame, pen, tone } from './kit.mjs'
import { terrain, shore, riverAt } from '../geography/terrain.mjs'
import { toLocal } from '../geography/coordinates.mjs'
import { rng, noise } from '../generation/random.mjs'

const { sin, cos, PI } = Math
const tau = PI * 2
const origin = new Frame(0,0,0)

// Layered irregular rings make distant ridges, rock formations and tree crowns.
// Facets vary in both value and angle, even underneath a flat overcast sky.
function mass(k,r,x,y,z,a,h,d,color,n=8,rough=.17) {
  const points=(level,scale)=>Array.from({length:n},(_,i)=>{
    const t=i*tau/n, q=scale*r.range(1-rough,1+rough)
    return [x+a*q*sin(t), y+h*(level+r.range(-.08,.08)), z+d*q*cos(t)]
  })
  const lower=points(-.19,.82), mid=points(.15,1), upper=points(.73,.67)
  const top=[x+.09*a,y+h,z-.21*d], base=[x,y-h*.45,z]
  const triangle=(a,b,c,m)=>k.poly('wood',[a,b,c],tone(color,m*r.range(.87,1.16)))
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    triangle(base,lower[j],lower[i],.54)
    triangle(lower[i],lower[j],mid[j],.69)
    triangle(lower[i],mid[j],mid[i],.76)
    triangle(mid[i],mid[j],upper[i],.95)
    triangle(mid[j],upper[j],upper[i],1.08)
    triangle(upper[i],upper[j],top,1.18)
  }
}

function topography(k,w) {
  const {profile,kind}=w
  const r=rng(kind+'/relief')
  const colors=profile.land
  const ground=(x,z)=>[x,terrain(w,x,z),z]
  function strip(x,z,step){
    const a=ground(x,z),b=ground(x,z+step),c=ground(x+step,z+step),d=ground(x+step,z)
    const edge=shore(w,x,z)
    const slope=Math.max(Math.abs(a[1]-b[1]),Math.abs(a[1]-d[1]))/step
    const grass=noise(x/32,z/32)
    const pigment=edge<3?'#90765e':slope>.58?profile.rock:colors[grass<.33?2:grass>.67?1:0]
    const value=r.range(.91,1.08)*(.88+.24*grass)
    k.poly('wood',[a,b,c],tone(pigment,value))
    k.poly('wood',[a,c,d],tone(pigment,value*r.range(.94,1.05)))
  }
  for(let x=-236;x<236;x+=4)for(let z=-196;z<200;z+=4) strip(x,z,4)
  for(let j=0;j<68;j++){
    const a=tau*j/68, R=r.range(277,382)
    const h=profile.fall*r.range(1.25,3.35)
    mass(k,r,R*sin(a),-15,R*cos(a),r.range(56,114),h,r.range(45,83),r.pick(['#756f89','#5b7182','#857b86']),8,.28)
  }
  // Leave the actual watercourse clear. Frame the cataract with bedrock.
  for(const s of [-1,1])for(let j=0;j<45;j++){
    const z=r.range(-104,-88),x=s*(w.profile.width/2+r.range(9,158))
    const h=r.range(.62,1.35)*profile.fall
    const color=r.pick(kind==='forge'?['#513f49','#705763','#524d60','#806055']:['#78726b','#8d7766','#716861','#9f9678'])
    const size=Math.min(r.range(6,23),Math.abs(x)-w.profile.width/2)
    const root=terrain(w,x,Math.max(-83,z+10))-7
    const summit=root+h
    for(let l=0;l<4;l++){
      const width=size*(1.26-l*.12)
      mass(k,r,x,root+l*h*.23,z,width,h*.43,width*.75,color,7,.13)
    }
    if(kind!=='forge') {
      mass(k,r,x,summit,z,size*.74,5,size*.58,r.pick(colors),7)
      if(j%2===0)tree(k,w,{x,y:summit-2,z,radius:r.range(3,7),height:r.range(15,30),kind:'pine'},r)
    }
  }
  for(let i=0;i<270;i++){
    const z=r.range(-98,162), q=riverAt(w,z),sign=i%2?1:-1
    const x=q.x+sign*(q.width/2+r.range(-2,6))
    if(Math.abs(z)<11 || kind==='port' && z>22)continue
    const a=r.range(.65,3.8),h=terrain(w,x,z)
    mass(k,r,x,Math.max(h-.7,-.4),z,a,a*r.range(.6,1.5),a*1.3,profile.rock,5)
  }
}

function tree(k,w,t,r){
  const {x,y,z,height:h,radius:a,kind}=t
  const {vase,line,face}=pen(k,new Frame(x,y,z))
  const big=kind==='elder', evergreen=kind==='pine'
  const trunk=big?'#63412d':'#684630'
  const scale=big?2:evergreen?.76:1
  vase(0,-1,0,scale*1.35,scale*.38,h*.91,trunk,8)
  if(evergreen){
    for(let j=0;j<4;j++){
      const cap=j===3
      vase(0,h*(.22+.177*j),0,a*(1-.17*j),cap?0:.14,h*(cap?.29:.42),['#20443d','#2c6151','#397058','#639163'][j],7)
    }
    return
  }
  const colors=big?['#196452','#27724c','#49843f','#69a13c']:w.kind==='forge'?
    ['#cf6c23','#9e3524','#c69a45']:['#55843d','#7fa141','#c98f2e','#388061']
  const hue=r.pick(colors)
  for(let i=0;i<(big?8:4);i++){
    const u=i*2.4,tier=h*r.range(.64,.9),wobble=r.range(.36,.78)
    const tip=[cos(u)*a*wobble,tier,sin(u)*a*wobble]
    line([0,tier-h*.3,0],tip,big?.94:.43,trunk)
    const rad=a*r.range(.46,.78)
    mass(k,r,x+tip[0],y+tier,z+tip[2],rad,rad*r.range(.7,1.35),rad,i%3?hue:r.pick(colors),big?7:5)
    if(big){
      line([0,5,0],[4*cos(u),-.4,4*sin(u)],.81,trunk)
      const p=[tip[0],tip[1],tip[2]]
      for(let j=0;j<4;j++){
        const q=[p[0]+.45*sin(u+j),p[1]-2.04,p[2]+.27*cos(j)]
        line(p,q,.12,'#4f8141')
        face([p,[p[0]+.65,p[1]-.7,p[2]+.28],q],j%2?'#9ba544':'#609637')
        p.splice(0,3,...q)
      }
    }
  }
  mass(k,r,x,y+h*.92,z,a*.73,a*.84,a*.82,big?'#91b64c':hue,7)
}

function undergrowth(k,w,r){
  const {face}=pen(k,origin)
  for(let i=0;i<5100;i++){
    const x=r.range(-155,155),z=r.range(-94,150),h=terrain(w,x,z)
    if (z< -78 || Math.abs(x)>137 || shore(w,x,z)<14 || w.buildings.some(b=>{
      const [u,v]=toLocal(b,x,z)
      return Math.abs(u)<b.w/2+2 && v<b.d/2+6 && v> -b.d/2-(b.wing?15:2)
    })) continue
    if(w.roads.some(({points,width})=>points.slice(1).some(([u,v],j)=>{
      const [a,b]=points[j],dx=u-a,dz=v-b
      const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
      return Math.hypot(x-a-dx*t,z-b-dz*t)<width/2+.52
    })))continue
    const c=w.kind==='forge'?'#c79c5f':r.pick(['#81a74d','#5a8233','#a8b845','#498253'])
    for(const dx of [-.55,0,.55]){
      face([[x-.21,h-.13,z],[x+.21,h-.13,z+.14],[x+dx,h+r.range(.4,1.64),z+.27]],c)
    }
    if(i%4===1){
      const bloom=r.pick(['#fff0b8','#ff9f2d','#e86874','#9e73de'])
      face([[x-.27,h+.84,z],[x,h+.64,z+.21],[x+.34,h+.84,z],[x,h+1.27,z]],bloom,1.5)
    }
  }
}

export function landscape(k,w){
  topography(k,w)
  for(const t of w.trees)tree(k,w,t,rng([t.x,t.z]))
  undergrowth(k,w,rng(w.kind+'/flowers'))
}
