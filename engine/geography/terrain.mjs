import { clamp, mix, noise, smooth } from '../generation/random.mjs'
import { toLocal } from './coordinates.mjs'

// Banks, grade and fall height are different. The channel and sampling
// conventions stay the same in the renderer, town planner and walk.
export function channel(profile) {
  const { width, bend, fall, deck, estuary } = profile
  const samples = []
  for (let z = -200; z <= 200; z += 2) {
    const turn = smooth(18, 91, Math.abs(z)) * smooth(-98, -64, z)
    const x = bend * turn * Math.sin(z / 39)
    const mouth = estuary * smooth(26, 192, z)
    const span = width + turn * (3 + 3 * Math.cos(z / 20)) + mouth
    samples.push({ x, z, width: span })
  }
  const river = { samples, water: 0, top: fall, fallZ: -106 }
  const bridge = { x: 0, z: 0, length: width + 32, width: 13, y: deck }
  return { river, bridge }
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
  return Math.abs(x - r.x) - r.width / 2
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
  for (const b of w.buildings) {
    if (Math.abs(b.origin[0] - x) > 48 || Math.abs(b.origin[1] - z) > 50) continue
    const [u, v] = toLocal(b, x, z)
    // Reserve the whole editable envelope so changing a wing cannot move a neighbor.
    const dx = Math.abs(u) - (b.landmark ? 22 : b.w / 2 + .75)
    const dz = b.landmark ? Math.max(-v - 32, v - 21) : Math.abs(v) - b.d / 2 - .75
    const gap = Math.max(dx, dz)
    if (gap < 6) return mix(b.base, h, smooth(0, 6, gap))
  }
  return h
}

export function surface(w, x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z) ||
      Math.abs(x) > 154 || z < -93 || z > 145) return null
  if (Math.abs(x) <= w.bridge.length / 2) {
    if (Math.abs(z) <= w.bridge.width / 2 - 1) return w.bridge.y
    if (Math.abs(z) < w.bridge.width / 2 + .6) return null
  }
  if (shore(w, x, z) < 10.5) return null
  for (const f of w.features ?? []) {
    if ((f.kind === 'nest' || f.kind === 'tower') &&
        Math.hypot(x - f.at[0], z - f.at[1]) < f.radius) return null
  }
  return terrain(w, x, z)
}
