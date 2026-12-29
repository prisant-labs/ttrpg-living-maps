// Every random stream starts from a feature's own id, so one edit never disturbs another feature.
export function rng(id) {
  let h = 2166136261
  for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  const next = () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  next.range = (a, b) => a + next() * (b - a)
  next.pick = (list) => list[Math.floor(next() * list.length)]
  return next
}
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

const hash = (x, y) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
// Value noise in 0..1. A period makes it tile, for textures.
export function noise(x, y, period = 0) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j
  const w = period ? (n) => ((n % period) + period) % period : (n) => n
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g)
  return mix(mix(hash(w(i), w(j)), hash(w(i + 1), w(j)), u), mix(hash(w(i), w(j + 1)), hash(w(i + 1), w(j + 1)), u), v)
}
export function fbm(x, y, octaves = 4, period = 0) {
  let sum = 0, amp = 0.5, total = 0
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x, y, period)
    total += amp
    x *= 2; y *= 2; period *= 2; amp *= 0.5
  }
  return sum / total
}
