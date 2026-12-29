import { toWorld } from '../geography/coordinates.mjs'

// Two half-foot maps cover the 512 ft scene. Heights are stored in half feet.
// cover = rain cutoff, soft ambient shadow, paving, ground floor height.
// light = emitter altitude, strongest radiance, vector towards its source.
// All projection work happens when the world changes, never once per frame.
export const size = 1024
const band = value => Math.max(0, Math.min(255, Math.round(value)))
const index = x => Math.max(0, Math.min(size - 1, Math.floor(x * 2 + size / 2)))
const offset = (i,j) => 4 * (j * size + i)

export function project(w) {
  const cover = new Uint8Array(size * size * 4)
  const light = new Uint8Array(size * size * 4)
  const lamps = []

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
  function roof(b,u,v,width,depth,height,eave) {
    const [x,z] = toWorld(b,u,v)
    const c = Math.cos(b.turn), s = Math.sin(b.turn)
    const a = width/2, d = depth/2
    const radius = Math.hypot(a,d) + 6
    paint(x,z,radius,radius,(k,dx,dz) => {
      const across = Math.abs(dx*c + dz*s) - a
      const along = Math.abs(dz*c - dx*s) - d
      const dist = Math.max(across,along)
      if (dist <= eave + .35) {
        cover[k] = Math.max(cover[k],band((b.base + height) * 2))
        cover[k+3] = band(b.base * 2)
      }
      if (dist < 5 && height > 10) {
        if (!cover[k]) cover[k+3]=band(b.base * 2)
        shadow(k,.63 * Math.exp(-.72 * Math.abs(dist)))
      }
    })
  }

  function paving(a,b,width) {
    const vx = b[0]-a[0], vz = b[1]-a[1], x = a[0]+vx/2, z = a[1]+vz/2
    const length2 = vx*vx + vz*vz || 1
    paint(x,z,Math.abs(vx)/2 + width,Math.abs(vz)/2 + width,(k,dx,dz) => {
      const t = Math.max(-.5,Math.min(.5,(dx*vx + dz*vz)/length2))
      const edge = width/2 - Math.hypot(dx-vx*t,dz-vz*t)
      if (edge > -.6) cover[k+2] = Math.max(cover[k+2],band(255 * (edge+.6)))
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
    roof(b,0,0,b.w,b.d,b.landmark?40:24,b.landmark?2:1.25)
    if (!b.landmark) continue
    const source = (u,h,v,power,glow) => {
      const [x,z] = toWorld(b,u,v)
      lantern(x,b.base+h,z,power,glow)
    }
    roof(b,b.bay,b.d/2+1.75,10,3.5,10,0)
    for (const side of [-1,1]) source(b.bay + side*3.82,6.45,b.d/2+1.2,1.1,1.18)
    source(0,7.7,-3,1.08,1.03)
    source(0,18,-3,1.06,1)
    for (const f of b.furniture) {
      if (f.kind === 'hearth') source(f.x-Math.sign(f.x)*1.05,1.7,f.z,1.15,1.32)
    }
    if (b.wing) {
      roof(b,0,-b.d/2-6,16,12,21,1)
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
  for (const {points,width} of w.roads) {
    for (let i=1;i<points.length;i++) paving(points[i-1],points[i],width)
  }
  const {x,z,length,width} = w.bridge
  paving([x-length/2,z],[x+length/2,z],width)
  return {cover,light,lamps}
}
