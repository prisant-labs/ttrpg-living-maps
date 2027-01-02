// Distance sampling promoted from the port walk and the field-kit diagram.
// At a joint, face the outgoing leg. The viewer adds eye height separately.
export function length(path) {
  return path.slice(1).reduce((sum, p, i) => sum + stride(path[i], p), 0)
}
function stride(a,b) {
  return Math.hypot(b.x-a.x, b.y-a.y, b.z-a.z)
}
// Only opt in for a known moving support. A vertical run holds the incoming
// heading, or the supplied starting yaw (north by default) if it starts the trip.
export function sample(path, distance, {vertical=false, yaw=0}={}) {
  if (!Array.isArray(path) || !path.length || !Number.isFinite(distance) || !Number.isFinite(yaw))
    throw new RangeError('Choose a reachable path and distance')
  if (path.length === 1) {
    checkPoint(path[0])
    return {...path[0], yaw}
  }
  let start=0
  let result
  checkPoint(path[0])
  for (let i=1; i<path.length; i++) {
    const a=path[i-1], b=path[i]
    checkPoint(b)
    const span=stride(a,b)
    if (!Number.isFinite(start+span) || start+span<=start) throw new RangeError('Leg needs measurable travel')
    if (a.x===b.x && a.z===b.z) {
      if (vertical!==true) throw new RangeError('Leg needs horizontal travel')
    } else yaw=Math.atan2(b.x-a.x,a.z-b.z)
    if (!result && (distance < start+span || i===path.length-1)) {
      const t=distance>=start+span?1:Math.max(0,(distance-start)/span)
      const mix=k=>t===0?a[k]:t===1?b[k]:a[k]+(b[k]-a[k])*t
      result={x:mix('x'),y:mix('y'),z:mix('z'),yaw}
      // Check the entire opted-in itinerary before admitting the rider.
      if (vertical!==true) return result
    }
    start+=span
  }
  return result
}
function checkPoint(p) {
  if (!Number.isFinite(p?.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z))
    throw new RangeError('Choose a finite route point')
}
