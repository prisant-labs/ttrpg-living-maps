import { rng } from '../../generation/random.mjs'
import { roofFixtures, stackBase } from '../../geography/roofs.mjs'
import { branch, crest, hoist, kiln } from './crests.mjs'
import { mechanism } from './clockwork.mjs'

// Progress from the ridge to the eaves. An extra oversailing course turns
// upward on the canopy roofs and steps down on the forge and harbor roofs.
function section(half, p) {
  if (p.elf) return [[0,36],[.12*half,30.8],[.31*half,26.1],[.57*half,22.9],[.82*half,21.1],[half,20.6],[half+2,21.3]]
  if (p.dwarf) return [[0,28],[.38*half,28],[.68*half,25.5],[half,20.7],[half+2,20]]
  return [[0,33],[.67*half,24],[half,20.54],[half+2,20]]
}

function pennant({ line, face, vase }, x, y, z, p) {
  vase(x, y, z, .18, .1, 5, p.frame, 6)
  vase(x, y+4.9, z, .31, 0, .91, p.metal, 6)
  const flag = (i, upper) => [x + i, y + (upper ? 4.74 : 2.45) + .26*Math.sin(1.6*i), z + .49*Math.sin(i)]
  for (let i = 0; i < 6; i++) {
    const a = flag(i, true), b = flag(i, false)
    if (i === 5) {
      face([a,b,flag(i+1,false)], p.cloth)
      face([a,b,flag(i+1,true)], p.cloth)
    } else face([a,b,flag(i+1,false),flag(i+1,true)], i === 1 ? p.light : p.cloth)
    line(a, flag(i+1,true), .055, p.metal)
  }
}

function lanternSpire(t, b, p, x, z, y, scale) {
  const { vase, line, face } = t
  const r = scale * 3.2
  vase(x,y-5,z,r,r,5.3,p.frame,8)
  vase(x,y,z,r*1.38,r,1,p.metal,8)
  vase(x,y+1,z,r*.94,r*.98,3.41,p.accent,8)
  const ring = (i, h, radius) => {
    const a = i * Math.PI / 4
    return [x+Math.sin(a)*r*radius, y+h, z+Math.cos(a)*r*radius]
  }
  const tiers = [[4.35,1.61],[5.4,1.13],[7.12,.66],[11.41,.05]]
  for (let i = 0; i < 8; i++) {
    line(ring(i,1,1), ring(i,4.4,1), .24, p.frame)
    face([ring(i+.5,1.31,1.084),ring(i+.16,2.57,1.044),
          ring(i+.5,4.19,1.084),ring(i+.84,2.57,1.044)], '#ffdd8a', 2.4)
    for (let j = 1; j < tiers.length; j++) {
      const a = tiers[j-1], c = tiers[j]
      face([ring(i,...a),ring(i+1,...a),ring(i+1,...c),ring(i,...c)], b.roof, i%2 ? .76 : 1.13)
      line(ring(i,...a), ring(i,...c), .135, p.metal)
    }
    line(ring(i,4.35,1.61), ring(i+1,4.35,1.61), .21, p.metal)
  }
  vase(x, y+11.33, z, .45, 0, 1.77, p.metal, 7)
}

function watchtower(t, b, p, x, z, y) {
  const { box, line, face, vase } = t
  const r = p.dwarf ? 3.98 : 3.05
  const sill = b.skyline && p.dwarf ? 20 : y-7
  box(x,sill,z,r*2,y+2.4-sill,r*2,p.wall)
  for (const side of [-1,1]) {
    for (const sign of [-1,1]) {
      box(x+side*(r-.19),y-6,z+sign*(r-.19),.57,13.3,.57,p.frame)
    }
    for (const i of [-1,0,1]) {
      const u = i*r*.51
      box(x+u,y+.23,z+side*r,.6,1.54,.14,p.dark)
      box(x+side*r,y+.23,z+u,.14,1.54,.6,p.dark)
    }
  }
  box(x,y+2.26,z,2*r+.89,.63,2*r+.89,p.frame)
  box(x,y+2.89,z,2*r+.98,.18,2*r+.98,p.metal)
  const h = y + 6.92
  if (p.dwarf) {
    // A tiered vent stack with the orange light of the foundry behind slats.
    box(x,y+3,z,2*r-1,4,2*r-1,p.dark)
    for (let i = 0; i < 4; i++) {
      box(x,y+3.41+i*.88,z,2*r-.9,.28,2*r-.9,'#ff9331',2.6)
    }
    box(x,h,z,2*r+1,.84,2*r+1,p.frame)
    for (const s of [-1,1]) {
      for (const j of [-1,0,1]) {
        box(x+s*(r-.67),h+.8,z+j*(r-.67),1.77,2,1.77,p.wall)
        box(x+s*(r-.67),h+2.61,z+j*(r-.67),2,.41,2,p.metal)
      }
      box(x,h+.8,z+s*(r-.67),1.77,2,1.77,p.wall)
    }
  } else {
    // An open belfry with a flared bell and a steep, four-sided cap.
    vase(x,h-.49,z,.1,.11,.6,p.dark,6)
    vase(x,h-2.34,z,1.52,.68,1.92,p.metal,10)
    vase(x,h-2.51,z,1.73,1.52,.21,p.light,10)
    vase(x,h-2.93,z,.2,.38,.52,p.dark,6)
    box(x,h,z,2*r+1,.56,2*r+1,p.frame)
    const a = r+1.1, top = [x,h+7.3,z]
    const corners = [[-a,a],[a,a],[a,-a],[-a,-a]].map(([u,v])=>[x+u,h+.54,z+v])
    corners.forEach((pt,i) => {
      face([pt,corners[(i+1)%4],top],b.roof,i%2 ? .8 : 1.04)
      line(pt,top,.2,p.metal)
    })
    pennant(t,x,h+7.1,z,p)
  }
}

function towers(t, b, p) {
  const D = b.d/2
  const twin = b.id === 'east'
  for (const fixture of roofFixtures(b)) {
    const {kind,x,y,z,scale} = fixture
    if (kind === 'spire') {
      if (b.skyline && x) branch(t,p,fixture)
      lanternSpire(t,b,p,x,z,y,scale)
      if (b.skyline && !x) pennant(t,x,y+12.75,z,p)
      else if (!b.skyline && twin && z>0) pennant(t,x,48,z,p)
    } else if (kind === 'vent') {
      watchtower(t,b,p,x,z,b.skyline ? y-7.76 : stackBase)
      t.box(x,y,z,4.82,.09,4.82,p.dark)
      for (const u of [-1.5, -.5, .5, 1.5]) {
        t.box(x+u,y+.09,z,.61,.046,4.16,'#ff8128',3.25)
      }
    } else if (kind === 'mast') {
      t.vase(x,y,z,.73,.24,9.4,p.frame,8)
      t.box(x,y+7,z,8,.2,.2,p.metal)
      pennant(t,x,y+9.3,z,p)
      if (b.skyline) {
        for (const s of [-1,1]) {
          t.line([x,y+8,z],[x,y,z+s*7],.12,p.dark)
          t.line([x+s*3.97,y+7,z],[x,y,z+s*7],.09,p.metal)
        }
      }
    } else if (kind === 'kiln') {
      kiln(t,p,fixture)
    } else if (kind === 'hoist') {
      hoist(t,p,fixture)
    } else if (p.gnome) {
      mechanism(t,p,b,fixture)
    } else {
      watchtower(t,b,p,x,z,y)
    }
  }
  if (p.dwarf && !b.skyline) {
    for (let i = -2; i <= 2; i++) {
      const height = twin ? 6.1-Math.abs(i)*1.83 : 1.9
      t.box(2.8*i,28,D+.84,1.79,height,2.21,p.frame)
      if (twin) t.box(2.8*i,28+height,D+.84,2.14,.48,2.57,p.metal)
    }
  }
  const hearth = b.furniture.find(item => item.kind === 'hearth')
  if (!hearth) return
  const { x, z } = hearth
  const top = p.dwarf ? 31.5 : 28.5
  t.box(x,18,z,2.8,top-18,3.2,p.frame)
  for (let j = 0; j < 5; j++) t.box(x,top-5.7+j,z,2.95,.91,3.39,p.dwarf ? '#665e68' : '#a75e43')
  t.box(x,top-.68,z,3.58,.74,3.89,p.metal)
  for (const s of [-1,1]) {
    t.vase(x,top,z+s*.77,.7,.52,1.54,p.frame,8)
    t.vase(x,top+1.54,z+s*.77,.51,.77,.35,p.metal,8)
    t.vase(x,top+1.89,z+s*.77,.56,.56,.01,p.dark,8)
  }
}

function gable(t, p, z) {
  const { line, wheel, box } = t
  for (const s of [-1,1]) {
    if (p.elf) {
      line([0,20,z],[s*2.4,25,z],.41,p.frame)
      line([s*2.4,25,z],[0,31,z],.41,p.frame)
      line([s*2.4,25,z],[s*7.5,20,z],.3,p.frame)
    } else if (p.dwarf) {
      line([0,20,z],[s*6,27.65,z],.81,p.frame)
      line([s*6,27.65,z],[s*10.9,20,z],.82,p.frame)
    } else {
      line([s*10.5,20,z],[0,31,z],.54,p.frame)
      for (const x of [3,6,9]) box(s*x,20,z,.35,11-.98*x,.45,p.frame)
    }
  }
  wheel(0,24.4,z+.32,p.dwarf ? 2.26 : 2.15,p.dwarf ? 4 : p.elf ? 8 : 6,p.accent,p.metal,p.light)
}

export function crown(t, b, p) {
  const { face, box, line } = t
  const half = b.w / 2, depth = b.d / 2
  const profile = b.skyline?.profile ?? section(half,p)
  const random = rng(b.id + '/tiles')
  const end = depth + 2
  for (const s of [-1,1]) {
    if (b.skyline && (p.gnome || p.port)) {
      const [x,y] = profile.reduce((a,b) => a[1] > b[1] ? a : b)
      box(s*x,y-.15,0,.61,.57,end*2+.7,p.metal)
    }
    for (let j = 1; j < profile.length; j++) {
      const [a,y] = profile[j-1], [c,h] = profile[j]
      const point = (f,z,lift=0) => [s*(a+f*(c-a)), y+f*(h-y)+lift,z]
      face([point(0,-end,-.12),point(1,-end,-.12),point(1,end,-.12),point(0,end,-.12)],p.frame)
      const rows = Math.ceil(Math.hypot(c-a,h-y)/(p.dwarf ? 3.6 : 1.48))
      for (let i = 0; i < rows; i++) {
        for (let z = -end; z < end;) {
          const next = Math.min(end,z+(p.dwarf ? 4 : z===-end && i%2 ? 1 : 2))
          const u = i/rows, v = (i+1)/rows
          face([point(u,z),point(v,z,.054),point(v,next,.054),point(u,next)],b.roof,random.range(.73,1.32))
          if (p.elf) {
            face([point(v,z,.065),point(v,next,.065),point(v-.38/rows,(z+next)/2,.054)],'#82c3a1',.68)
          }
          z = next
        }
      }
      if (c <= half) {
        for (const z of [-depth,depth]) face([[s*a,19.95,z],[s*c,19.95,z],point(1,z),point(0,z)],p.wall)
      }
      for (const z of [-end,end]) {
        line(point(0,z),point(1,z),p.dwarf ? .92 : .52,p.frame)
        const edge = z + Math.sign(z)*.28
        line(point(0,edge),point(1,edge),.17,p.metal,1.26)
      }
      for (let z = -depth+2; z < depth; z+=6) line(point(0,z,.1),point(1,z,.1),p.dwarf ? .31 : .13,p.dwarf ? p.dark : p.metal)
    }
    const edge = half+2, y = profile.at(-1)[1]
    box(s*half,19.74,0,.54,1.13,b.d+.3,p.frame)
    box(s*edge,y-.54,0,.54,.72,end*2+.36,p.frame)
    box(s*edge,y-.09,0,.65,.13,end*2+.57,p.metal)
  }
  box(0,profile[0][1]-.15,0,p.dwarf ? 1.42 : .61,.57,end*2+.7,p.metal)
  if (b.skyline) crest(t,p,b,depth+.32)
  else gable(t,p,depth+.32)
  towers(t,b,p)
}
