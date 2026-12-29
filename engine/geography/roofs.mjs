// Both maps and the moving forge sparks use local roof coordinates in feet.
// Height identifies the spire base, mast base, watchtower sill or flue mouth.
export const stackBase = 25.1
export function roofFixtures(b) {
  if (b.skyline) return b.skyline.fixtures
  const D = b.d/2
  const pair = make => [-1,1].map(make)
  const twin = b.id === 'east'
  if (b.tradition === 'dwarven') {
    return pair(s => ({kind:'vent', x:s*(b.w/2-3.6), y:stackBase+6.92+.84, z:D-3.67}))
  }
  if (b.tradition === 'elven') {
    return twin ? pair(s => ({kind:'spire', x:0, y:35.8, z:D*.64*s, scale:.93})) : [
      {kind:'spire', x:0, y:35.8, z:-D*.39, scale:1},
      ...pair(s => ({kind:'spire', x:s*(b.w/2-2.1), y:23.5, z:D-3.6, scale:.58}))
    ]
  }
  return twin ? pair(s => ({kind:'mast', x:0, y:31, z:s*(D-2)})) :
    [{kind:'lookout', x:0, y:34, z:D*.69}]
}

export function vents(b) {
  return roofFixtures(b).filter(f=>f.kind==='vent').map(({x,y,z})=>[x,y,z])
}
