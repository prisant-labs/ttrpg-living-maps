// Ground plane coordinates in feet. Local +v points out through the front wall.
export function toWorld(b, u, v) {
  const c = Math.cos(b.turn), s = Math.sin(b.turn)
  return [b.origin[0] + u * c - v * s, b.origin[1] + u * s + v * c]
}

export function toLocal(b, x, z) {
  const dx = x - b.origin[0], dz = z - b.origin[1]
  const c = Math.cos(b.turn), s = Math.sin(b.turn)
  return [dx * c + dz * s, dz * c - dx * s]
}

export function rect(b, width = b.w, depth = b.d) {
  return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([u,v]) => toWorld(b, u * width/2, v * depth/2))
}
