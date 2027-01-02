import * as T from 'three'
import control from '../../assets/detail-textures.mjs'
import packed from '../../assets/study-optics/packed.mjs'

// Roughness scalar is the fallback for a missing map. The multiplier is used
// only with an authored roughness texture (green channel in MeshStandard).
export const thresholdSurfaces = Object.freeze(Object.fromEntries([
  ['stone', 'masonry', 3.5, .84, .98, .78],
  ['timber', 'timber', 1.16, .73, .91, .63],
  ['iron', 'iron', 2, .46, .81, .82],
  ['plaster', 'plaster', 1.55, .89, 1, .42],
  ['slate', 'roof', 3, .67, .92, .86],
  ['road', 'road', 2.35, .86, 1, 1]
].map(([name, key, metres, roughness, multiplier, relief]) => [name,
  Object.freeze({ key, metres, roughness, multiplier, relief, metalness: name === 'iron' ? .72 : 0 })])))

function bytes(encoded, count) {
  if (typeof encoded !== 'string' || encoded.length !== Math.ceil(count/3)*4) return null
  try {
    const raw = atob(encoded)
    return raw.length === count ? Uint8Array.from(raw, c => c.charCodeAt(0)) : null
  } catch {
    return null
  }
}

function tile(size, pixel, colorSpace = T.NoColorSpace) {
  const data = new Uint8ClampedArray(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    pixel(data, 4*i, i)
    data[4*i+3] = 255
  }
  const t = new T.DataTexture(new Uint8Array(data.buffer), size, size)
  t.colorSpace = colorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.generateMipmaps = true
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

function rgb(size, encoded, space) {
  const src = bytes(encoded, size * size * 3)
  return src && tile(size, (out, j, i) => {
    out[j] = src[3*i]
    out[j+1] = src[3*i+1]
    out[j+2] = src[3*i+2]
  }, space)
}

function ironMaps(iron) {
  if (!iron) return null
  const rough = bytes(iron.roughness, 128**2)
  const metal = bytes(iron.metalness, 128**2)
  const rm = (rough || metal) && tile(128, (out, j, i) => {
    if (rough) out[j+1] = Math.max(62, rough[i])
    if (metal) out[j+2] = metal[i]
  })
  return { map: rgb(256, iron.color, T.SRGBColorSpace), normalMap: rgb(128, iron.normal, T.NoColorSpace),
    roughnessMap: rough && rm, metalnessMap: metal && rm }
}

export function thresholdMaps(key, pack = packed, base = control) {
  if (key === 'iron') return ironMaps(pack?.iron)
  if (!Object.hasOwn(base, key) || !Array.isArray(base[key])) return null
  const [n, diffuse, detail] = base[key]
  if (n !== 256 && n !== 384) return null
  const dye = bytes(diffuse, n*n), xy = bytes(detail, n*n/2)
  // The control is grayscale. Recenter the sRGB brightness around the
  // vertex dye. Normal and roughness bytes never undergo a color transform.
  const mean = dye && dye.reduce((a, b) => a+b, 0) / dye.length
  const map = mean ? tile(n, (out, j, i) => {
    out[j] = out[j+1] = out[j+2] = 200 * dye[i] / mean
  }, T.SRGBColorSpace) : null
  const normalMap = xy && tile(n/2, (out, j, i) => {
    const x = (xy[2*i] & 252) + 1.5, y = (xy[2*i+1] & 252) + 1.5
    out[j] = x
    out[j+1] = y
    out[j+2] = 127.5 + Math.sqrt(Math.max(0, 127.5**2 - (x-127.5)**2 - (y-127.5)**2))
  })
  const roughnessMap = xy && tile(n/2, (out, j, i) => {
    out[j+1] = Math.max(84, ((xy[2*i] & 3)*4 + (xy[2*i+1] & 3))*17)
  })
  return { map, normalMap, roughnessMap, metalnessMap: null }
}

export function thresholdSky(name, pack = packed) {
  const sky = pack?.[name]
  if (!Number.isFinite(sky?.azimuth) || !Number.isFinite(sky.altitude)) return null
  const src = bytes(sky.rgbe, 256 * 128 * 4)
  if (!src) return null
  const pixels = new Uint16Array(src.length)
  for (let j = 0; j < src.length; j += 4) {
    if (src[j+3] < 112 || src[j+3] > 132) return null
    const k = 2 ** (src[j+3] - 128) / 255
    for (let c = 0; c < 3; ++c) pixels[j+c] = T.DataUtils.toHalfFloat(src[j+c]*k)
    pixels[j+3] = 0x3c00
  }
  const texture = new T.DataTexture(pixels, 256, 128, T.RGBAFormat, T.HalfFloatType)
  texture.mapping = T.EquirectangularReflectionMapping
  texture.colorSpace = T.LinearSRGBColorSpace
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.wrapS = T.RepeatWrapping
  texture.needsUpdate = true
  return { name, texture, azimuth: sky.azimuth, altitude: sky.altitude }
}
