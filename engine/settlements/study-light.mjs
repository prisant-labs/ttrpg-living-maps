import { Color, Euler, Quaternion, Vector3 } from 'three'
import { thresholdMaps, thresholdSky, thresholdSurfaces } from './study-light-maps.mjs'
import { projectedGeometry, thresholdUV } from './study-light-uv.mjs'

export { thresholdSurfaces } from './study-light-maps.mjs'
const aliases = new Map([['metal', 'iron'], ['roof', 'slate'], ['masonry', 'stone']])
const landscape = new Set(['grass', 'terrain', 'trees', 'water'])
function slot(label) {
  return aliases.get(label) ?? (Object.hasOwn(thresholdSurfaces, label) ? label : null)
}

function zone(mesh, name) {
  let outside = name === 'road' || name === 'slate' ||
    (mesh.material.vertexColors && landscape.has(mesh.name))
  let inside = false
  for (let node = mesh; node; node = node.parent) {
    if (node.userData.skipThresholdLight) return 'skip'
    if (node.userData.interior) inside = true
    if (node.userData.exterior) outside = true
  }
  if (inside) return 'inside'
  // The forge can batch furniture and exterior fittings into one mesh.
  return outside ? 'outside' : 'mixed'
}

function finish(mat, name, maps) {
  const spec = thresholdSurfaces[name]
  Object.assign(mat, maps)
  mat.roughness = maps.roughnessMap ? spec.multiplier : spec.roughness
  mat.metalness = maps.metalnessMap ? .92 : spec.metalness
  mat.normalScale.setScalar(spec.relief)
  // The old control multiplied the neutral dye. Avoid applying that twice.
  if (mat.vertexColors) mat.color.setScalar(!maps.map ? 1 : name === 'iron' ? 6 : 1.58)
  else if (name === 'iron' && maps.map) {
    // The plate averages 73/255 sRGB. Multiplying by a second dark iron
    // swatch would crush the reflections. Retain a small authored tint.
    mat.color.lerp(new Color(1, 1, 1), .7).multiplyScalar(4)
  } else if (maps.map) mat.color.multiplyScalar(1.58)
}

// Three samples the panorama with the inverse of envMapRotation. Turn the
// brightest azimuth to the scene key, then lift the low sun to its elevation.
function orient(sky, sun) {
  const key = new Vector3().subVectors(sun.position, sun.target.position).normalize()
  const heading = Math.atan2(key.z, key.x)
  const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), sky.azimuth - heading)
  if (sky.name === 'low-sun') {
    const side = new Vector3(-Math.sin(heading), 0, Math.cos(heading))
    q.premultiply(new Quaternion().setFromAxisAngle(side, Math.asin(key.y) - sky.altitude))
  }
  return new Euler().setFromQuaternion(q)
}

function choose(mode, state) {
  if (state.sheltered || state.night) return 'off'
  if (mode === 'auto') return state.dusk && (state.weather ?? 'clear') === 'clear' ? 'low-sun' : 'overcast'
  return mode === 'overcast' || mode === 'low-sun' ? mode : 'off'
}

// Install after detailLight. This layer only borrows the control's resources.
// Restoring the original handles before the scene is released keeps ownership
// local, including when an imported mesh shares a material with indoor props.
export function thresholdLight(scene, { materials = false, environment = 'off', lite = false, pack } = {}) {
  const meshes = new Map(), variants = new Map(), textures = new Map(), omissions = new Set()
  const sun = scene.getObjectByProperty('isDirectionalLight', true)
  let sky = null, current = 'off', closed = false
  function attach(root) {
    if (closed || lite || (!materials && environment === 'off')) return
    root.traverse(mesh => {
      const source = mesh.material
      if (!mesh.isMesh || !source?.isMeshStandardMaterial || meshes.has(mesh)) return
      const name = mesh.userData.surface !== undefined ? slot(mesh.userData.surface)
        : slot(source.name) ?? slot(mesh.name)
      const where = zone(mesh, name)
      if (where === 'skip' || (!name && where !== 'outside')) return
      const spec = thresholdSurfaces[name]
      const geometry = mesh.geometry
      let maps = null, uv = null
      if (materials && spec) {
        if (!textures.has(name)) textures.set(name, thresholdMaps(spec.key, pack))
        maps = textures.get(name)
        if (!maps || !Object.values(maps).some(Boolean)) {
          omissions.add(name + ': control retained')
          maps = null
        } else {
          uv = thresholdUV(mesh, spec.metres, name === 'timber')
          if (!uv) {
            omissions.add(name + ': missing projection')
            maps = null
          } else {
            for (const channel of Object.keys(maps)) {
              if (!maps[channel] && (name === 'iron' || channel !== 'metalnessMap')) omissions.add(name + ': ' + channel)
            }
          }
        }
      }
      if (!maps && (where === 'mixed' || (!name && environment === 'off'))) return
      const key = [source.uuid, where, name, !!maps].join('/')
      if (!variants.has(key)) {
        const mat = source.clone()
        if (maps) finish(mat, name, maps)
        variants.set(key, { mat, source, where, name, mapped: !!maps, refs: 0,
          color: mat.color.clone(), rough: mat.roughness })
      }
      const item = variants.get(key)
      item.refs++
      if (uv) mesh.geometry = projectedGeometry(geometry, uv)
      mesh.material = item.mat
      meshes.set(mesh, { key, geometry, projected: uv ? mesh.geometry : null })
    })
  }
  function update(state = {}) {
    if (closed || lite) return
    if (state.environment !== undefined && state.environment !== environment) {
      environment = state.environment
      if (environment !== 'off') attach(scene)
    }
    const rain = state.weather === 'rain'
    const outdoor = [...variants.values()].some(v => v.where === 'outside')
    const next = outdoor ? choose(environment, state) : 'off'
    if (current !== next) {
      sky?.texture.dispose()
      sky = next === 'off' ? null : thresholdSky(next, pack)
      if (!sky && next !== 'off') omissions.add(next + ': hemisphere only')
      current = next
    }
    const rotation = sky && sun ? orient(sky, sun) : null
    const intensity = (state.dusk ? .115 : .24) * (rain ? .7 : state.weather === 'mist' ? .85 : 1)
    for (const { mat, source, where, name, mapped, color, rough } of variants.values()) {
      // The base hook animates its own materials. Follow them for a pure
      // environment comparison. Explicit indoor surfaces always stay dry.
      if (!mapped && where !== 'inside') {
        mat.color.copy(source.color)
        mat.roughness = source.roughness
      } else {
        const wet = rain && where === 'outside' && (name === 'road' || name === 'slate' || name === 'stone')
        mat.color.copy(color).multiplyScalar(wet ? .74 : 1)
        mat.roughness = rough * (wet ? .48 : 1)
      }
      const lit = sky && where === 'outside'
      const env = lit ? sky.texture : source.envMap
      if (mat.envMap !== env) {
        mat.envMap = env
        mat.needsUpdate = true
      }
      mat.envMapIntensity = lit ? intensity : source.envMapIntensity
      mat.envMapRotation.copy(lit && rotation ? rotation : source.envMapRotation)
    }
  }
  function release(mesh) {
    const entry = meshes.get(mesh)
    if (!entry) return
    const { key, geometry, projected } = entry, item = variants.get(key)
    if (mesh.material === item.mat) mesh.material = item.source
    if (projected) {
      if (mesh.geometry === projected) mesh.geometry = geometry
      projected.dispose()
    }
    meshes.delete(mesh)
    if (--item.refs === 0) {
      item.mat.dispose()
      variants.delete(key)
    }
  }
  function prune() {
    const live = [...variants.values()]
    if (!live.some(item => item.where === 'outside')) {
      sky?.texture.dispose()
      sky = null
      current = 'off'
    }
    for (const [name, maps] of textures) {
      if (live.some(v => v.mapped && v.name === name)) continue
      for (const t of new Set(Object.values(maps ?? {}))) t?.dispose()
      textures.delete(name)
    }
  }
  function detach(root) {
    root.traverse(release)
    prune()
  }
  function dispose() {
    if (closed) return
    closed = true
    for (const mesh of meshes.keys()) release(mesh)
    prune()
  }
  function status() {
    const active = [...variants.values()].filter(v => v.mapped)
    return { environment: sky?.name ?? 'off', meshes: meshes.size, materials: variants.size,
      surfaces: [...new Set(active.map(v => v.name))], omissions: [...omissions] }
  }
  attach(scene)
  return { attach, detach, update, dispose, status }
}
