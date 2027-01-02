// Distance sampling promoted from the port walk and the field-kit diagram.
// At a joint, face the outgoing leg. The viewer adds eye height separately.
export function length(path) {
  return path.slice(1).reduce((sum, p, i) => sum + stride(path[i], p), 0)
}
function stride(a,b) {
  return Math.hypot(b.x-a.x, b.y-a.y, b.z-a.z)
}
export function sample(path, distance) {
  if (!path.length || !Number.isFinite(distance)) throw new RangeError('Choose a reachable path and distance')
  if (path.length === 1) return {...path[0], yaw:0}
  let start=0
  for (let i=1; i<path.length; i++) {
    const a=path[i-1], b=path[i], span=stride(a,b)
    if (!Number.isFinite(span) || (a.x===b.x && a.z===b.z)) throw new RangeError('Leg needs horizontal travel')
    if (distance < start+span || i===path.length-1) {
      const t=Math.min(1,Math.max(0,(distance-start)/span))
      const mix=k=>t===0?a[k]:t===1?b[k]:a[k]+(b[k]-a[k])*t
      return {x:mix('x'),y:mix('y'),z:mix('z'),yaw:Math.atan2(b.x-a.x,a.z-b.z)}
    }
    start+=span
  }
}
