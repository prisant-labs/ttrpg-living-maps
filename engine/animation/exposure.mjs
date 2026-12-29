import { toWorld } from '../geography/coordinates.mjs'
import { barAt, wetBanks } from '../geography/terrain.mjs'
import { smooth } from '../generation/random.mjs'

// Two half-foot maps cover the 512 ft scene. Heights are stored in half feet.
// cover = rain cutoff, soft ambient shadow, paving, ground floor height.
// light = emitter altitude, strongest radiance, vector towards its source.
// All projection work happens when the world changes, never once per frame.
export const size = 1024
const band = value => Math.max(0, Math.min(255, Math.round(value)))
const index = x => Math.max(0, Math.min(size - 1, Math.floor(x * 2 + size / 2)))
const offset = (i,j) => 4 * (j * size + i)
export const weathered = w => w.wave >= 7 && w.materials !== false

export function project(w) {
  const cover = new Uint8Array(size * size * 4)
  const light = new Uint8Array(size * size * 4)
  // Half-foot texels, like the other fields. R is foot traffic, G is the
  // drip line, B is spray reach, A is the height of the lowest roof edge.
  const finish = weathered(w) ? new Uint8Array(size * size * 4) : null
  const lamps = []
  const gutters = []

  function paint(x,z,rx,rz,visit) {
    const top = index(z-rz), bottom = index(z+rz)
    const left = index(x-rx), right = index(x+rx)
    for (let j = top; j <= bottom; j++) {
      const dz = (j + .5 - size/2) * .5 - z
      for (let i = left; i <= right; i++) {
        visit(offset(i,j), (i + .5 - size/2) * .5 - x, dz)
      }
    }
  }

  function shadow(k,value) {
    cover[k+1] = Math.max(cover[k+1],band(255 * value))
  }

  // A signed box distance softens the foot of each building. Eaves continue
  // beyond the walls, while the dry patch at a doorway follows the actual bay.
  function roof(b,u,v,width,depth,height,eave,sill,awning=false) {
    const [x,z] = toWorld(b,u,v)
    const c = Math.cos(b.turn), s = Math.sin(b.turn)
    const a = width/2, d = depth/2
    const radius = Math.hypot(a,d) + 6
    paint(x,z,radius,radius,(k,dx,dz) => {
      const across = Math.abs(dx*c + dz*s) - a
      const along = Math.abs(dz*c - dx*s) - d
      const dist = Math.max(across,along)
      if (finish) {
        // An overlapping roof intercepts the drops. Accumulate possible
        // drip lines here and suppress the covered part in the shader.
        const distance = dist-eave
        const drip = 1-smooth(.2,1.52,Math.abs(distance-.52))
        finish[k+1] = Math.max(finish[k+1],band(drip*255))
        if (distance <= .35) {
          finish[k+3] = Math.max(finish[k+3],band((b.base+sill)*2))
        }
      }
      if (dist <= eave + .35) {
        cover[k] = Math.max(cover[k],band((b.base + height) * 2))
        cover[k+3] = band(b.base * 2)
      }
      if (dist < 5 && height > 10) {
        if (!cover[k]) cover[k+3]=band(b.base * 2)
        shadow(k,.63 * Math.exp(-.72 * Math.abs(dist)))
      }
    })
    if (finish) {
      // The long sides carry the main gutters. A door awning drains
      // across its front instead. Store both endpoints in world space.
      const edge = (i,j) => {
        const [X,Z] = toWorld(b,u+i,v+j)
        return [X,b.base+sill,Z]
      }
      if (awning) {
        gutters.push([edge(-a,d),edge(a,d),b.base])
      } else {
        for (const side of [-1,1]) {
          const i = side*(a+eave)
          gutters.push([edge(i,-d),edge(i,d),b.base])
        }
      }
    }
  }

  function paving(a,b,width) {
    const vx = b[0]-a[0], vz = b[1]-a[1], x = a[0]+vx/2, z = a[1]+vz/2
    const length2 = vx*vx + vz*vz || 1
    paint(x,z,Math.abs(vx)/2 + width,Math.abs(vz)/2 + width,(k,dx,dz) => {
      const t = Math.max(-.5,Math.min(.5,(dx*vx + dz*vz)/length2))
      const edge = width/2 - Math.hypot(dx-vx*t,dz-vz*t)
      if (edge > -.6) cover[k+2] = Math.max(cover[k+2],band(255 * (edge+.6)))
      if (finish && edge > 0) {
        // The crown of the road is scuffed to a lighter tone. Heavier,
        // paired wheel tracks either side retain pools after rain.
        const cross = 1-2*edge/width
        const crown = 1-smooth(0,.74,cross)
        const wheel = width>=7 ? 1-smooth(.014,.138,Math.abs(cross-.46)) : 0
        finish[k] = Math.max(finish[k],band(255*(.71*crown+.78*wheel)))
      }
    })
  }

  function lantern(x,y,z,power=1,glow=1) {
    if (glow > 0) lamps.push([x,y,z,glow])
    const r = 26
    paint(x,z,r,r,(k,dx,dz) => {
      const q = dx*dx + dz*dz
      if (q >= r*r) return
      const radiance = band(255 * power * (1-q/(r*r)) / (1+q/55))
      if (radiance <= light[k+1]) return
      light[k] = band(y * 2)
      light[k+1] = radiance
      light[k+2] = 128 - Math.round(4*dx)
      light[k+3] = 128 - Math.round(4*dz)
    })
  }

  for (const b of w.buildings) {
    const sill=b.landmark?(b.skyline?.profile.at(-1)[1]??20):b.h
    roof(b,0,0,b.w,b.d,b.landmark?40:24,b.landmark?2:1.25,sill)
    if (finish && !b.landmark) {
      if (b.tradition!=='dwarven') roof(b,0,b.d/2+1.35,11.4,2.7,7,0,6.9,true)
      for (let i=1;i<b.path.length;i++) paving(b.path[i-1],b.path[i],3.9)
    }
    if (!b.landmark) continue
    if (finish) {
      for (const c of b.skyline?.covers ?? []) roof(b,c.x,c.z,c.w,c.d,c.h,1,c.h)
      for (const c of b.skyline?.courts ?? []) {
        const run = Math.max(0,(c.d-c.w)/2)
        paving(toWorld(b,c.x,c.z-run),toWorld(b,c.x,c.z+run),Math.min(c.w,c.d))
      }
    }
    const source = (u,h,v,power,glow) => {
      const [x,z] = toWorld(b,u,v)
      lantern(x,b.base+h,z,power,glow)
    }
    roof(b,b.bay,b.d/2+1.75,10,3.5,10,0,8.6,true)
    for (const side of [-1,1]) source(b.bay + side*3.82,6.45,b.d/2+1.2,1.1,1.18)
    source(0,7.7,-3,1.08,1.03)
    source(0,18,-3,1.06,1)
    for (const f of b.furniture) {
      if (f.kind === 'hearth') source(f.x-Math.sign(f.x)*1.05,1.7,f.z,1.15,1.32)
    }
    if (b.wing) {
      roof(b,0,-b.d/2-6,16,12,21,1,9.6)
      source(0,8.86,-b.d/2-6,1.02,1.04)
    }
  }
  for (const tree of w.trees) {
    const r = Math.max(1,tree.radius * 1.25)
    paint(tree.x,tree.z,r,r,(k,x,z) => {
      const q = (x*x + z*z)/(r*r)
      if (q < 1) {
        if (!cover[k]) cover[k+3]=band(tree.y * 2)
        shadow(k,.42*(1-q)**2 + .34*Math.exp(-q*32))
      }
    })
  }
  for (const {x,y,z} of w.lamps) lantern(x,y,z)
  if(w.transit?.district&&w.river.water>0){
    for(const {x,y,z} of w.transit.district.lamps) lantern(x,y,z,1.25,1.2)
    for(const b of w.transit.district.buildings)if(b.tower)lantern(b.x,b.base+34,b.z,1.5,2.6)
  }
  for (const {points,width} of w.roads) {
    for (let i=1;i<points.length;i++) paving(points[i-1],points[i],width)
  }
  const {x,z,length,width} = w.bridge
  paving([x-length/2,z],[x+length/2,z],width)
  if (finish) {
    const {fallZ,water,top,islands} = w.river
    const samples=wetBanks(w)
    const poolZ = fallZ+3.2*Math.sqrt((top-water)/16.085)
    // Interpolate one cross-section per texel row. Limit work to a
    // sixteen-foot band outside the channel except at the plunge pool.
    for (let row=1;row<samples.length;row++) {
      const a=samples[row-1], b=samples[row]
      for (let j=index(a.z);j<index(b.z);j++) {
        const z=(j+.5-size/2)*.5
        const t=(z-a.z)/(b.z-a.z)
        const center=a.x+(b.x-a.x)*t, half=(a.width+(b.width-a.width)*t)/2
        const pool=1-smooth(4,33,Math.abs(z-poolZ))
        const radius=half+16+pool*15
        const bars=islands?.map(bar=>barAt(bar,z)).filter(Boolean)
        for (let i=index(center-radius);i<=index(center+radius);i++) {
          const x=(i+.5-size/2)*.5
          let edge=Math.abs(x-center)-half
          if (bars && edge<0) for (const bar of bars) {
            edge=Math.max(edge,bar.radius-Math.abs(x-bar.x))
          }
          const bank=1-smooth(.5,16,edge)
          const spray=pool*(1-smooth(6,31,edge))
          finish[offset(i,j)+2]=band(255*Math.max(.71*bank,spray))
        }
      }
    }
    return {cover,light,lamps,finish,gutters}
  }
  return {cover,light,lamps}
}
