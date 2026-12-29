import { toLocal } from './coordinates.mjs'
import { floorWalls } from './interiors.mjs'
import { surface } from './terrain.mjs'
import { deck } from './transit.mjs'

const standing = 5.5
const radius = 0.9
const stride = 0.24

export function floorLevel(b, p) {
  // The midpoint may fall either side of its ideal value after rotation.
  return Number(p?.eye >= b.base + standing + b.stair.rise / 2 - 1e-7)
}

// The same circle clearance handles square furniture and zero-width walls.
// Rounded endpoints leave the full usable width of a door and stair landing.
function touches(x, z, left, back, right, front) {
  const dx = Math.max(0, left - x, x - right)
  const dz = Math.max(0, back - z, z - front)
  return dx * dx + dz * dz < radius * radius
}

function interiorHeight(b, x, z, eye) {
  const level = floorLevel(b, { eye })
  const walls = floorWalls(b, level)
  if (walls.some(segment => touches(x, z, ...segment))) return null

  const s = b.stair
  const across = Math.abs(x - s.x)
  const half = s.width / 2
  const end = Math.max(0, s.head - z, z - s.foot)
  if (Math.hypot(across - half, end) < radius) return null
  if (across < half) {
    // Ride the pitch line of the treads in either direction. Only the foot
    // connects to the lower floor and only the head connects to the loft.
    if (end === 0) return b.base + s.rise * (s.foot - z) / (s.foot - s.head)
    if (Math.abs(z - (level ? s.foot : s.head)) < radius) return null
  }
  for (const f of b.furniture) {
    if (f.level !== level) continue
    if (touches(x - f.x, z - f.z, -f.w/2, -f.d/2, f.w/2, f.d/2)) return null
  }
  const inMain = Math.abs(x) <= b.w / 2 && Math.abs(z) <= b.d / 2
  if (level && !inMain) return null
  return b.base + level * s.rise
}

// A surface sample is either a world eye height or null. Remember the
// orientation at a blocked face so sliding follows the building, even if
// the entire landmark is rotated relative to the street grid.
function sample(w, X, Z, eye, obstacle) {
  if (![X, Z, eye].every(Number.isFinite)) return null
  const crossing = deck(w, X, Z, eye)
  if (crossing !== undefined) return crossing === null ? null : standing + crossing
  const terrain = surface(w, X, Z)
  if (!Number.isFinite(terrain)) return null
  for (const t of w.trees) {
    const trunk = Math.min(1.2, Math.max(.35, .15 * t.radius))
    if ((t.x-X)**2 + (t.z-Z)**2 < (radius + trunk)**2) return null
  }
  for (const b of w.buildings) {
    const bound = (b.w + b.d) / 2 + (b.wing ? 12 : 0) + radius
    if (Math.abs(X-b.origin[0]) > bound || Math.abs(Z-b.origin[1]) > bound) continue
    const [x, z] = toLocal(b, X, Z)
    const a = b.w / 2, c = b.d / 2
    const main = touches(x, z, -a, -c, a, c)
    const wing = b.wing && touches(x, z, -8, -c - 12, 8, -c)
    if (b.skyline) {
      if (b.skyline.walls.some(wall=>touches(x,z,...wall))) {
        if (obstacle) obstacle.angle=b.turn
        return null
      }
      if (!main && !wing && b.skyline.courts.some(f=>
        touches(x,z,f.x-f.w/2,f.z-f.d/2,f.x+f.w/2,f.z+f.d/2))) return standing+b.base
    }
    if (!main && !wing) continue
    if (obstacle) obstacle.angle = b.turn
    if (!b.landmark) return null
    const floor = interiorHeight(b, x, z, eye)
    return floor === null ? null : standing + floor
  }
  return standing + terrain
}

export function walkable(w, p) {
  if (!p) return false
  const eye = sample(w, p.x, p.z, p.eye)
  return eye !== null && Math.abs(eye - p.eye) < 1e-5
}

export function travel(w, p, dx, dz) {
  const q = { ...p }
  const length = Math.hypot(dx, dz)
  // Reject bad input before subdivision. A single frame cannot be larger
  // than the world. Substeps are shorter than any wall clearance.
  if (!Number.isFinite(length) || !length || length > 1024 || !walkable(w, p)) return q
  const count = Math.ceil(length / stride)
  const u = dx / count, v = dz / count
  const obstacle = { angle: 0 }

  function step(sx, sz) {
    const x = q.x + sx, z = q.z + sz
    obstacle.angle = 0
    const eye = sample(w, x, z, q.eye, obstacle)
    if (eye === null || Math.abs(eye - q.eye) > .65) return false
    q.x = x
    q.z = z
    q.eye = eye
    return true
  }

  for (let i = 0; i < count; i++) {
    if (step(u, v)) continue
    const c = Math.cos(obstacle.angle), s = Math.sin(obstacle.angle)
    const right = u * c + v * s, front = v * c - u * s
    if (Math.min(Math.abs(right), Math.abs(front)) < 1e-9) break
    const along = () => step(right * c, right * s)
    const across = () => step(-front * s, front * c)
    const moved = Math.abs(right) > Math.abs(front) ? along() || across() : across() || along()
    if (!moved) break
  }
  return q
}
