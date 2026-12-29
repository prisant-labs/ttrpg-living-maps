import { toWorld } from './coordinates.mjs'

const roofs = {
  elven: ['#127266', '#337e67'],
  dwarven: ['#953e2b', '#58444d'],
  gnomish: ['#118685', '#1a7278'],
  human: ['#aa3c27', '#ba5730'],
}

// Heights above finished floor. A steep lot trades a second yard for a
// higher ridge. Quarter spans keep the two workshops' vaults over the bays.
function roofline(style, a, c, steep, east) {
  const rise = (steep ? 2 : 0) + (a - 16) / 2
  const pair = fn => [-1, 1].map(fn)
  if (style === 'elven') {
    const y = 39 + rise
    const profile = [[0,y],[.09*a,32],[.21*a,27],[.39*a,23.4],[.64*a,21.2],
      [.85*a,20.7],[a,21.2],[a+2,22.8]]
    const fixtures = [
      {kind:'spire', x:0, y:y-.3, z:-.32*c, scale:1.08},
      ...pair(s => ({kind:'spire', x:s*(a-1), y:27+(s===1 ? 2 : 0), z:c*(east ? -.48 : .42), scale:.72}))
    ]
    return { profile, fixtures }
  }
  if (style === 'dwarven') {
    const y = 30 + rise
    const profile = [[0,y],[.31*a,y],[.31*a+.18,y-3],[.52*a,y-3],
      [.52*a+.18,24],[.77*a,24],[.77*a+.18,21.4],[a,21.4],[a+2,21.4]]
    const fixtures = pair(s => ({kind:'vent',x:s*(a-4),z:c*.57,y:34+rise}))
    fixtures.push(...pair(s => ({kind:'kiln',x:s*a*.47,z:-c*.48,y:42+rise+(east ? s*2 : 0)})))
    return { profile, fixtures }
  }
  if (style === 'gnomish') {
    const y = 7 + rise*.6
    const profile = Array.from({length:13}, (_,i) => [
      a*(1-Math.cos(i*Math.PI/12))/2, 21+y*Math.sin(i*Math.PI/12)
    ])
    profile.push([a+2,20.7])
    const fixtures = [
      {kind:'orrery',x:a/2,z:-c*.21,y:21+y},
      {kind:'pipe',x:-a*.66,z:-c*.54,y:34+rise},
      {kind:'pipe',x:-a*.43,z:-c*.26,y:38+rise},
      {kind:'clock',x:-a/2,z:c+1,y:23.3},
    ]
    return { profile, fixtures }
  }
  const y = 33 + rise
  const profile = [[0,22],[a*.53,y],[a,20.6],[a+2,20]]
  return { profile, fixtures: [
    {kind:'hoist',x:-a*.53,z:c,y:y-3},
    {kind:'mast',x:a*.53,z:-c*.46,y:y-1}
  ] }
}

function yards(b, style, lot, steep) {
  const a = b.w/2
  const courts = [], covers = [], walls = []
  // Stay within both the radial setback and the flattened part of the pad.
  // Leave a foot of roof overhang at the two far corners.
  const d = Math.min(22, b.d/2 + 6)
  const limit = Math.sqrt(Math.max(0, lot.space**2 - (d/2+1)**2)) - 1
  const w = Math.min(style === 'gnomish' ? 8 : 11, 27-a, Math.floor(limit)-a)
  if (w < 7) return { courts, covers, walls, extent:a, gate:null }
  const side = -Math.sign(b.stair.x)
  const extent = a+w
  const gate = {side, x:side*a, z:5.5, width:6, center:toWorld(b, side*a, 5.5)}
  const sides = !steep && w >= 9 ? [side,-side] : [side]
  for (const s of sides) {
    const x = s*(a+w/2), width = Math.min(6, w-2)
    const end = d/2
    courts.push({side:s, x, z:0, w, d, width})
    const depth = (s === side ? .4 : .58)*d
    const h = {elven:18, dwarven:15, gnomish:14, human:16}[style]
    covers.push({x, z:-end+depth/2, w, d:depth, h})
    walls.push([s*extent,-end,s*extent,end])
    for (const z of [-end,end]) {
      walls.push([x-w/2,z,x-width/2,z], [x+width/2,z,x+w/2,z])
    }
  }
  return { courts, covers, walls, extent, gate }
}

// Only the new street-level gate changes the existing hall. The loft still
// has a continuous wall and the opposite stair remains against a closed bay.
export function skylineWalls(b, level, walls) {
  const gate = b.skyline?.gate
  if (level || !gate) return walls
  return walls.flatMap(segment => {
    const [x,back,u,front] = segment
    if (x !== gate.x || u !== x || back > gate.z || front < gate.z) return [segment]
    return [[x,back,x,gate.z-gate.width/2],[x,gate.z+gate.width/2,x,front]]
  })
}

export function styleLandmark(b, style, lot) {
  if (!Object.hasOwn(roofs, style)) throw new RangeError('Choose a landmark tradition')
  if (!Number.isFinite(lot?.space) || lot.space <= 0 || !Number.isFinite(lot.grade)) {
    throw new RangeError('Provide a lot radius and grade')
  }
  const east = b.id === 'east', steep = lot.grade >= 20
  const skyline = {
    lot: {kind:lot.kind, grade:lot.grade, space:lot.space},
    ...yards(b, style, lot, steep),
    ...roofline(style, b.w/2, b.d/2, steep, east),
  }
  return { ...b, style, tradition:style, roof:roofs[style][Number(east)], skyline }
}
