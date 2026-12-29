import { rng } from '../../generation/random.mjs'
import { gear } from './clockwork.mjs'

const tau = Math.PI * 2
const ring = (r, angle, y, z) => [r * Math.sin(angle), y, z + r * Math.cos(angle)]

// Flush inlays leave the crossing between table, hearth, stair and wing free.
function inlay({ face }, p) {
  const count = p.elf ? 7 : p.port ? 8 : 12
  const at = (index, radius, y) => ring(radius, tau*index/count, y, 3)
  for (let i = 0; i < count; i++) {
    const a = i-.5, c = i+.5
    const band = (r, s, y, color) => {
      face([at(a,r,y),at(c,r,y),at(c,s,y),at(a,s,y)], color)
    }
    band(3.18,3,.158,p.metal)
    band(3,2.76,.157,p.frame)
    face([at(a,2.76,.161),at(c,2.76,.161),at(i,0,.161)],p.accent)
    if (p.dwarf) {
      band(2.6,1.94,.17,i%2 ? p.frame : p.metal)
      const center = at(0,0,.17)
      face([center,at(a,1.86,.17),at(c,1.86,.17)],p.dark)
    } else {
      const tip = at(i,p.port && i%2 ? 1.71 : 2.46,.183)
      const middle = at(i,0,.183)
      face([at(a,.76,.183),middle,tip],p.elf ? '#9aba4b' : p.cloth)
      face([at(c,.76,.183),middle,tip],p.light)
    }
  }
  if (p.dwarf) {
    // An anvil in the center of the brass ring.
    const course = (x, z, width, depth) => {
      face([[x-width,.18,z-depth],[x+width,.18,z-depth],[x+width,.18,z+depth],[x-width,.18,z+depth]],p.metal)
    }
    course(.17,2.42,1.11,.31)
    course(.1,3.06,.47,.4)
    course(.1,3.69,.97,.26)
    face([[-.94,.18,2.11],[-1.57,.18,2.11],[-.94,.18,2.73]],p.metal)
  }
}

function chandelier(t, p) {
  const { box, line, face } = t
  const shade = (i,r,y) => ring(r,tau*i/10,y,-3)
  for (let i = 0; i < 10; i++) {
    const a = shade(i,2.43,7.92), c = shade(i+1,2.43,7.92)
    line(a,c,.43,p.frame)
    line(shade(i,2.45,7.69),shade(i+1,2.45,7.69),.11,p.metal)
    if (i%2 === 0) line(a,shade(0,0,9.5),.085,p.dark)
    const [x,,z] = a
    box(x,7.18,z,.46,.61,.46,p.metal)
    face([[x-.32,7.55,z+.24],[x,7.82,z+.24],[x+.32,7.55,z+.24],[x,7.02,z+.24]],'#ffb24b',2.31)
  }
}

function canopy(t, p, b) {
  const { line, face } = t
  const r = rng(b.id + '/wreath')
  const side = Math.sign(b.stair.x)
  for (const z of [-b.d/2 + 3.71, 2]) {
    const stem = u => [u*side,8.28+.013*(u+3)**2,z+.18*Math.sin(u)]
    for (let i = -12; i < 7; i++) {
      const a = stem(i), c = stem(i+1)
      line(a,c,.14,p.metal)
      for (const s of [-1,1]) {
        const [x,y,v] = stem(i+.45)
        const length = r.range(.54,1.37)
        const tip = [x+s*.59,y-length,v+.24]
        face([a,[x+.41*s,y-.21,v+.18],tip],r.pick(['#518139','#93ae40','#d0d341']))
        face([a,[x-.07*s,y-.41,v+.06],tip],'#216046')
      }
      if (i%4 === 0) {
        const [x,y,v] = a
        line(a,[x,y-1.1,v],.046,p.metal)
        t.vase(x,y-1.29,v,.07,.27,.48,'#ffda81',6)
      }
    }
  }
}

function bunting(t, p, b) {
  const { line, face } = t
  const side = Math.sign(b.stair.x)
  for (const z of [-b.d/2 + 3.83, 1.9]) {
    const cord = i => [i*side,7.98+1.53*((i+2.5)/9.5)**2,z]
    for (let i = -12; i < 7; i++) {
      const a = cord(i), c = cord(i+1), bottom = cord(i+.5)
      line(a,c,.059,p.metal)
      bottom[1] -= i%3 === 0 ? .95 : .61
      face([a,bottom,c],i%3 === 0 ? p.cloth : (i+12)%3 === 1 ? p.light : p.accent)
    }
  }
}

export function guildDetails(t, p, b) {
  inlay(t,p)
  if (p.elf) canopy(t,p,b)
  else if (p.dwarf) chandelier(t,p)
  else if (p.gnome) {
    const v = -b.d/2 + .57
    gear(t,p,0,14.84,v,2.85,12,true)
    gear(t,p,-3.84,13.57,v+.1,1.46,9)
    gear(t,p,3.67,16.58,v+.1,1.34,9)
  }
  else bunting(t,p,b)

  // Hang the emblems flush beside the back passage, away from the window bays.
  const z = -b.d/2 + .4
  for (const s of [-1,1]) {
    const x = s*(b.w/2-8.34)
    t.box(x,2.45,z,2.25,5.28,.09,p.accent)
    t.box(x,7.71,z,2.91,.14,.15,p.metal)
    t.wheel(x,5.52,z+.14,.91,p.port ? 8 : p.dwarf ? 4 : 6,p.frame,p.metal,p.light)
    for (const m of [-1,1]) t.line([x,2.49,z+.11],[x+1.06*m,3.72,z+.11],.1,p.metal)
  }
}
