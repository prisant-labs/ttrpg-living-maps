import { clamp, mix, noise, rng, smooth } from '../generation/random.mjs'
import { toLocal } from './coordinates.mjs'

// Banks, grade and fall height are different. The channel and sampling
// conventions stay the same in the renderer, town planner and walk.
export function channel(profile,seed) {
  const { width, bend, fall, deck, estuary } = profile
  const r=rng(seed+'/watershed')
  const meander=r.range(.83,1.13), reach=r.range(146,165)
  const samples = []
  for (let z = -200; z <= 200; z += 2) {
    if(profile.layout){
      // Leave the fall, bridge abutments and both protected plots above
      // them untouched by migration of the channel below the crossing.
      const flow=smooth(12,82,z)
      const x=bend*meander*flow*Math.sin(z/30)
      const span=width+flow*(3+3*Math.sin(z/19))+estuary*smooth(12,reach,z)
      samples.push({x,z,width:span})
      continue
    }
    const turn = smooth(18, 91, Math.abs(z)) * smooth(-98, -64, z)
    const x = bend * turn * Math.sin(z / 39)
    const mouth = estuary * smooth(26, 192, z)
    const span = width + turn * (3 + 3 * Math.cos(z / 20)) + mouth
    samples.push({ x, z, width: span })
  }
  const river = { samples, water: 0, top: fall, fallZ: -106 }
  if(profile.layout==='delta'){
    // The point bars split the mouth into three channels. Cross sections
    // use feet along the same south axis as the main river.
    river.islands=[
      {x:-8,z:72,end:178,drift:r.range(-36,-28),radius:r.range(19,23),bend:-4},
      {x:10,z:85,end:187,drift:r.range(29,35),radius:r.range(14,17),bend:3}
    ]
  }
  const bridge = { x: 0, z: 0, length: width + 32, width: 13, y: deck }
  return { river, bridge }
}

export function barAt(bar,z) {
  if(z<bar.z || z>bar.end)return null
  const t=(z-bar.z)/(bar.end-bar.z), curve=Math.sin(t*Math.PI)
  return {x:bar.x+t*bar.drift+bar.bend*curve,
    radius:bar.radius*curve**.68*(.95+.09*Math.sin(t*11))}
}

export function riverAt(w, z) {
  const samples = w.river.samples
  const s = clamp((z + 200) / 2, 0, samples.length - 1)
  const i = Math.min(Math.floor(s), samples.length - 2)
  const a = samples[i], b = samples[i + 1]
  return { x: mix(a.x, b.x, s - i), width: mix(a.width, b.width, s - i) }
}

export function shore(w, x, z) {
  const r = riverAt(w, z)
  let edge=Math.abs(x - r.x) - r.width / 2
  if(edge<0 && w.river.islands)for(const bar of w.river.islands){
    const strip=barAt(bar,z)
    if(strip)edge=Math.max(edge,strip.radius-Math.abs(x-strip.x))
  }
  return edge
}

// The flood follows the existing terrain. Widen the water strip only to
// the first dry contour on each bank. Do not change the accepted survey.
export function wetBanks(w) {
  if(w.profile.layout!=='quay' || w.river.water<=0)return w.river.samples
  return w.river.samples.map(({x,z,width})=>{
    if(z<=w.river.fallZ)return {x,z,width}
    const edge=sign=>{
      let a=width/2,b=a+44
      for(let j=0;j<14;j++){
        const d=(a+b)/2
        if(terrain(w,x+sign*d,z)<w.river.water)a=d
        else b=d
      }
      return x+sign*b
    }
    const left=edge(-1),right=edge(1)
    return {x:(left+right)/2,z,width:right-left}
  })
}

export function groveCenter(side) {
  return [side*96,side<0?67:82]
}

function terrace(w,x,z,edge,stone,ridge) {
  const {deck,grade,layout}=w.profile
  const distance=Math.abs(x)
  const grain=(ridge-.5)*2.6+(stone-.5)*1.1
  let height=deck
  if(layout==='groves'){
    const [u,v]=groveCenter(Math.sign(x))
    const radius=Math.hypot(x-u,z-v)+grain*2
    // Nested benches around the two old trees.
    height+=grade*(.62*smooth(54,31,radius)+.99*smooth(18,6,radius))
    height+=5*smooth(33,87,distance)+grain
  }else if(layout==='scree'){
    // Tilt the basalt beds across the valley. The crossings descend the
    // pale seams between benches instead of running down the fall line.
    const depth=z+(distance-93)*.13+grain*2
    height+=grade*(.29*smooth(39,98,distance)-.35*smooth(15,43,depth)
      -.33*smooth(57,84,depth)-.29*smooth(99,134,depth))+grain
    height+=14*smooth(130,161,distance)+10*smooth(-55,-82,z)
  }else if(layout==='quay'){
    const south=smooth(4,36,z-.54*edge)
    const shelf=3+7*smooth(22,36,edge)+5*smooth(61,93,edge)
    height=mix(deck+3*smooth(30,68,edge),shelf,south)
  }else{
    height+=grade*smooth(15,96,edge)+grain*.65
  }
  const landing=smooth(7,28,Math.hypot(distance-w.bridge.length/2,z))
  return mix(deck,height,landing)
}

// Elevation before building pads. A floodplain becomes a steep ravine
// as the bank height increases. The center span always has flush ends.
export function relief(w, x, z) {
  const { river, bridge, profile } = w
  const edge = shore(w, x, z)
  const stone = noise(x / 23, z / 22)
  const ridge = noise(x / 52, z / 53)
  const back = smooth(-79, -112, z)
  const side = smooth(134, 206, Math.abs(x))
  if(profile.layout){
    const coast=w.kind==='port'?1-.92*smooth(-80,128,z):1
    const foothill=smooth(152,220,Math.abs(x)+13*(ridge-.5))
    const cliffs=(back*(1.08+ridge*.75)+foothill*(.51+stone*.68)*coast)*river.top
    if(z< -82 && edge<2){
      const crest=z<=river.fallZ?river.top-2:-6
      return mix(crest,cliffs,smooth(-1,2,edge))
    }
    if(edge<=0)return Math.max(-6,edge*.85)
    const bank=terrace(w,x,z,edge,stone,ridge)
    return bank*smooth(0,12,edge)+cliffs
  }
  const slope = smooth(5, 110, Math.abs(x)) * .48 + smooth(62, -87, z) * .52
  const rise = profile.grade * slope + (ridge - .45) * 3.2 + stone
  const bank = bridge.y + rise * smooth(11, 46, Math.hypot(Math.max(0, edge - 13), z))
  const base = edge <= 0 ? Math.max(-6, edge * .85) : bank * smooth(0, 13, edge)
  const cliffs = (back * (1.08 + ridge * .75) + side * (1 + stone * .68)) * river.top
  const crest = z <= river.fallZ ? river.top - 2 : -6
  if (z < -82 && edge < 2) return mix(crest, Math.max(base, cliffs), smooth(-1, 2, edge))
  return base + cliffs + smooth(151, 210, z) * profile.grade * ridge
}

export function terrain(w, x, z) {
  const h = relief(w, x, z)
  if (Math.abs(z) <= 7 && Math.abs(x) <= w.bridge.length / 2) return h
  let y=h
  for (const b of w.buildings) {
    if (Math.abs(b.origin[0] - x) > 48 || Math.abs(b.origin[1] - z) > 50) continue
    const [u, v] = toLocal(b, x, z)
    // Reserve the whole editable envelope so changing a wing cannot move a neighbor.
    const dx = Math.abs(u) - (b.landmark ? 22 : b.w / 2 + .75)
    const dz = b.landmark ? Math.max(-v - 32, v - 21) : Math.abs(v) - b.d / 2 - .75
    let gap = Math.max(dx, dz)
    if(w.wave && b.landmark)gap=Math.min(gap,Math.max(Math.abs(u)-28,Math.abs(v)-12))
    if(gap>=6)continue
    if(!w.wave)return mix(b.base,h,smooth(0,6,gap))
    // Do not switch abruptly between two adjacent foundation skirts.
    if(gap<=0)return b.base
    y=mix(b.base,y,smooth(0,6,gap))
  }
  return y
}

export function surface(w, x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z) ||
      Math.abs(x) > 154 || z < -93 || z > 145) return null
  if (Math.abs(x) <= w.bridge.length / 2) {
    if (Math.abs(z) <= w.bridge.width / 2 - 1) return w.bridge.y
    if (Math.abs(z) < w.bridge.width / 2 + .6) return null
  }
  if (shore(w, x, z) < 10.5) return null
  if (w.river.water>0 && terrain(w,x,z)<w.river.water) return null
  for (const f of w.features ?? []) {
    if ((f.kind === 'nest' || f.kind === 'tower') &&
        Math.hypot(x - f.at[0], z - f.at[1]) < f.radius) return null
  }
  return terrain(w, x, z)
}
