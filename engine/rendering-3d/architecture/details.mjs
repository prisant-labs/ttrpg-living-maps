import { rng } from '../../generation/random.mjs'
import { lamp } from './rooms.mjs'
import { guildDetails } from './guilds.mjs'

/** The front frame is centered on the wall, with +z facing the street. */
export function porch(t, p, b) {
  const { box, face, line } = t
  const x = b.bay
  box(x,0,1.68,10,.125,3.63,p.dark)
  for (let j = -3; j <= 3; j++) {
    box(x+j*1.4,.125,1.78,1.37,.032,3.4,j%2 ? '#c59562' : '#d9b789')
  }
  for (const side of [-1,1]) {
    const u = x + side*4.39
    // Cantilevered brackets keep walkable ground clear of porch posts.
    line([u,6.41,0],[u,8.42,3.16],.35,p.frame)
    box(u,8.38,1.69,.48,.36,3.51,p.frame)
    box(x+side*3.82,7.09,1.2,.088,1.55,.088,p.dark)
    lamp(t,p,x+side*3.82,6.45,1.2,.72)
  }
  const canopy = (u,z) => {
    const rise = 1-Math.abs(u/5)
    const y = p.elf ? 8.86+1.19*rise**2-.08*z : p.port ? 9.83-z*.36 : 8.68+rise*.36
    return [x+u,y,z]
  }
  for (let i = -5; i < 5; i++) {
    const a = canopy(i,3.5), c = canopy(i+1,3.5)
    const stripe = p.port ? (i%2 ? p.light : p.cloth) : (i%2 ? p.accent : b.roof)
    face([canopy(i,0),a,c,canopy(i+1,0)],stripe)
    line(canopy(i,0),a,.094,p.metal)
    line(a,c,.24,p.frame)
    if (p.dwarf) {
      box(x+i+.5,8.18,3.33,.67,.58,.37,p.frame)
      box(x+i+.5,8.34,3.56,.21,.22,.16,p.metal)
    } else {
      face([a,c,[a[0]+.5,Math.min(a[1],c[1])-.41,a[2]]],p.port ? stripe : i%2 ? p.light : p.cloth)
    }
  }
  line(canopy(5,0),canopy(5,3.5),.1,p.metal)
}

export function balcony(t, p) {
  const { box, face, line } = t
  // A shallow projecting sill with rails below the lookout. It remains part
  // of the façade, with a full ten-foot sight line from the upstairs room.
  box(0,10.2,1.07,12.8,.33,2.52,p.frame)
  box(0,10.46,1.2,12.81,.12,2.43,p.metal)
  box(0,11.61,2.33,12.7,.24,.24,p.frame)
  for (let i = -6; i <= 6; i++) {
    const x = i*1.025
    box(x,10.51,2.33,.16,1.16,.16,p.frame)
    if (i%2 === 0) {
      face([[x-.39,11.1,2.44],[x,11.53,2.44],[x+.39,11.1,2.44],[x,10.67,2.44]],p.metal)
    }
  }
  for (const s of [-1,1]) {
    box(6.15*s,11.61,1.19,.24,.24,2.27,p.frame)
    line([6.05*s,9.54,0],[6.05*s,10.38,2.36],.25,p.frame)
    for (let i = 0; i < 4; i++) {
      const fold = (y,w,d) => [s*(5.08+w+i*.21),y,-.61+d]
      const edge = [fold(19.59,0,0),fold(14.31,.25,-.08),fold(10.32,0,-.31)]
      for (let j = 0; j < 2; j++) {
        const a = edge[j], c = edge[j+1]
        const pleat = ([x,y,z]) => [x+s*.24,y,z+.17*(i%2 ? 1 : -1)]
        face([a,pleat(a),pleat(c),c],i === 0 ? p.metal : p.cloth,i%2 ? 1.1 : .81)
      }
    }
    box(s*5.62,14.14,-.71,1.05,.28,.36,p.metal)
  }
}

function garden(t, p, x, y, random) {
  const { box, face } = t
  box(x,y-.71,.57,4.14,.52,.82,p.accent)
  box(x,y-.68,.91,4.21,.1,.26,p.metal)
  const greens = ['#47784a','#397350','#95b944','#d0cc59','#6e9b42']
  for (let j = 0; j < 20; j++) {
    const u = x+random.range(-1.94,1.94), z = random.range(.78,1.17)
    const middle = y+random.range(-.64,-.29)
    const root = [u,middle,z]
    for (const s of [-1,1]) {
      const d = s*random.range(.2,.53), rise = random.range(-.68,.68)
      const c = random.pick(greens), tip = [u+d,middle+rise,z+.23]
      const right = [u+d*.5+.2*rise,middle+.5*rise-.36*d,z+.22]
      const left = [u+d*.5-.2*rise,middle+.5*rise+.36*d,z+.23]
      face([root,right,tip],c)
      face([tip,left,root],c,.79)
    }
    if (j%2 === 0) {
      const a = middle+.08
      face([[u-.14,a,z+.3],[u,a+.19,z+.32],[u+.18,a,z+.3],[u+.02,a-.18,z+.31]],j%4 ? '#f8444d' : p.light,1.3)
    }
  }
}

function buttress(t, p, x, extent) {
  const { box, line } = t
  for (let j = 0; j < 7; j++) {
    const n = j%2 === 0 ? 2 : 3
    for (let i = 0; i < n; i++) {
      box(x+extent*((i+.5)/n-.5),.13+j*1.33,.18,extent/n-.05,1.28,.69,j%2 ? '#6c6164' : '#776769')
    }
  }
  box(x,1.25,.65,1.14,7.8,.45,p.frame)
  for (const y of [1.21,7.96]) {
    for (let j = -1; j <= 1; j++) box(x,y+j*.41,.74,2.1+Math.abs(j)*.92,.38,.3,j===0 ? p.metal : p.dark)
  }
  for (const j of [-1,1]) {
    line([x,7.6,.94],[x+j*1.39,5.2,.94],.28,p.metal)
    line([x+j*1.39,5.2,.94],[x,2.83,.94],.28,p.metal)
  }
}

function banner(t, p, x) {
  const { box, line, face } = t
  box(x,18.37,.57,4.1,.18,.34,p.metal)
  function strip(w,h,z,c) {
    face([[x-w,18.36,z],[x-w,11.43,z],[x,h,z],[x+w,11.43,z],[x+w,18.36,z]],c)
  }
  strip(1.54,10.58,.57,p.metal)
  strip(1.39,10.82,.61,p.cloth)
  if (p.port) {
    face([[x-.91,13.56,.67],[x,16.89,.67],[x,13.56,.67]],p.light)
    face([[x+.13,13.56,.67],[x+.13,16.18,.67],[x+.96,13.56,.67]],p.light)
    line([x-1,13.2,.67],[x+1,13.2,.67],.2,p.metal)
    return
  }
  for (const m of [-1,1]) {
    line([x,16.9,.68],[x+m,15.2,.68],.14,p.metal)
    line([x+m,15.2,.68],[x,13.56,.68],.14,p.metal)
  }
  line([x,16.7,.68],[x,12.34,.68],.13,p.light)
  if (p.dwarf) box(x+.29,12.46,.68,.61,.29,.12,p.metal)
}

export function trim(t, p, b) {
  const { box, line } = t
  const end = b.w / 2
  for (const u of [-7,0,7]) {
    if (u === b.bay) continue
    box(u,.15,0,7,.73,.73,p.frame)
    box(u,.87,0,7,.16,.76,p.metal)
    if (p.elf) garden(t,p,u,3,rng(b.id+'/sill/'+u))
    for (const s of [-1,1]) {
      box(u+s*2.54,2.94,.33,.95,4.46,.21,p.accent)
      for (const y of [3.56,6.55]) box(u+s*2.54,y,.48,1.06,.14,.13,p.metal)
      line([u,8.91,.41],[u+2.27*s,7.66,.41],.19,p.frame)
    }
  }
  for (const s of [-1,1]) {
    const edge = s * (10.5+end)/2
    banner(t,p,edge)
    box(s*10.63,0,.07,.42,19.9,.68,p.frame)
    if (p.elf) {
      garden(t,p,s*9,12,rng(b.id+'/sill/'+s))
      const stem = [[5.69,10],[6.6,12.4],[6.18,14.6],[6.86,17.39],[8.37,19.62]]
      for (let i = 1; i < stem.length; i++) {
        const [a,y] = stem[i-1], [c,h] = stem[i]
        line([s*a,y,.43],[s*c,h,.43],.21,p.frame)
        line([s*a,y,.54],[s*c,h,.54],.081,p.metal)
        if (i < stem.length-1) {
          t.face([[s*c,h,.56],[s*(c-.78),h+.55,.66],[s*(c-.99),h+1.72,.55],[s*(c-.23),h+.81,.66]],p.accent)
        }
      }
      line([s*10.72,1,.33],[s*(end-.44),9.61,.33],.37,p.frame)
      line([s*(end-.44),1,.33],[s*10.72,9.61,.33],.37,p.frame)
    } else if (p.dwarf) {
      buttress(t,p,edge,end-10.72)
      for (let i = 1; i < end/2; i++) box(s*i*2,10.27,.37,1.1,.53,.43,p.frame)
    } else {
      const width = end-10.95
      box(edge,0,.14,width,9.6,.38,p.accent)
      for (let i = 0; i < 9; i++) box(edge,1+i*.92,.34,width,.072,.06,p.dark)
      t.wheel(edge,5.1,.42,2.09,8,p.accent,p.metal,p.light)
    }
  }
}

export function interior(t, p, b) {
  const { box, line } = t
  const side = Math.sign(b.stair.x), D = b.d/2
  guildDetails(t,p,b)
  if (b.skyline && (p.gnome || p.port)) {
    for (const s of [-1,1]) t.wheel(s*b.w/4,23.62,-D+.63,2.63,8,p.dark,p.metal,p.accent)
  } else {
    t.wheel(0,23.86,-D+.63,2.92,p.dwarf ? 6 : 9,p.dark,p.metal,p.accent)
  }
  // Point away from the stair on the upper landing. A mirrored stair also
  // mirrors this sign, while the front emblem and the furniture stay upright.
  const x = b.stair.x+side*.62
  box(x,14.17,-D+.31,4.49,2.24,.24,p.metal)
  box(x,14.29,-D+.46,4.27,1.97,.12,p.accent)
  for (const q of [-1.28,0,1.28]) {
    for (const s of [-1,1]) line([x+q-.4*side,15.29,-D+.59],[x+q+.29*side,15.29+s*.69,-D+.59],.18,p.light)
  }
}
