import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { ashbell, dry } from '../examples/settlements.mjs'
import { forge } from '../engine/settlements/scene-mesh.mjs'
import { compose } from '../engine/settlements/scene.mjs'
import { open, route } from '../engine/settlements/model.mjs'
import { detailLight } from '../engine/settlements/detail-light.mjs'
import { detailCity } from '../engine/settlements/detail-city.mjs'
import { thresholdLight, thresholdSurfaces } from '../engine/settlements/study-light.mjs'
import { thresholdUV } from '../engine/settlements/study-light-uv.mjs'
import { thresholdSky } from '../engine/settlements/study-light-maps.mjs'
import pack from '../assets/study-optics/packed.mjs'
import sources from '../assets/study-optics/sources.json' with { type: 'json' }

const near = (a, b) => assert.ok(Math.abs(a-b) < 1e-5, a + ' versus ' + b)
function box(root, name, material = new T.MeshStandardMaterial()) {
  const mesh = new T.Mesh(new T.BoxGeometry(2, 1, .2), material)
  mesh.name = name
  root.add(mesh)
  return mesh
}

test('reviewed CC0 pack, independent HDR captures and bounded radiance', () => {
  assert.equal(sources.license, 'CC0-1.0')
  const data = readFileSync(new URL('../assets/study-optics/packed.mjs', import.meta.url), 'utf8')
  assert.equal(createHash('sha256').update(data.replaceAll('\r\n', '\n')).digest('hex'),
    'dbf40a54bf3780a98bcacc5a850251c7d851e32451dc0256956bfa0f9fbc54ab')
  assert.notEqual(pack.overcast.rgbe, pack['low-sun'].rgbe)
  for (const key of ['overcast', 'low-sun']) {
    const { texture, altitude } = thresholdSky(key)
    const { data, width, height } = texture.image
    assert.equal(width, 256)
    assert.equal(height, 128)
    assert.equal(texture.colorSpace, T.LinearSRGBColorSpace)
    assert.equal(texture.mapping, T.EquirectangularReflectionMapping)
    assert.equal(texture.type, T.HalfFloatType)
    let peak = 0, top = 0, floor = 0
    for (let i = 0; i < data.length; i+=4) {
      const value = T.DataUtils.fromHalfFloat(data[i+1])
      peak = Math.max(peak, value)
      if (i < data.length/2) floor += value
      else top += value
    }
    assert.ok(peak > 2 && peak <= 12.1 && top > floor*2)
    if (key === 'low-sun') assert.ok(altitude > 0 && altitude < .2)
    texture.dispose()
  }
})

test('metric courses, pitch, beam grain and tangent handedness survive rotation and resizing', () => {
  for (const width of [.9, 1.2, 1.8]) {
    const root = new T.Group(), g = forge(root)
    g.frame(-5, 1, 8, Math.PI/3)
    g.use('stone')
    g.face(0xffffff, [0,0,0], [width,0,0], [width,2,0], [0,2,0])
    g.use('roof')
    g.face(0xffffff, [0,0,0], [width,0,0], [width,3,-4], [0,3,-4])
    g.use('timber')
    g.beam(0xffffff, [0,0,0], [3,4,0], .12)
    g.beam(0xffffff, [0,0,0], [0,2,0], .08)
    g.finish()
    const [wall, roof, timber] = root.children
    const a = thresholdUV(wall, 3.5), b = thresholdUV(roof, 3), c = thresholdUV(timber, 1.16, true)
    near(a.getX(1)-a.getX(0), width/3.5)
    near(a.getY(1), a.getY(0))
    near(a.getY(2)-a.getY(0), 2/3.5)
    near(b.getY(2)-b.getY(1), 5/3)
    near(b.getX(2), b.getX(1))
    for (const [offset, length] of [[0, 5], [24, 2]]) {
      near(c.getX(offset), c.getX(offset+3))
      near(c.getY(offset+3)-c.getY(offset), length/1.16)
      assert.ok(c.getX(offset+1) > c.getX(offset))
    }
  }
  const root = new T.Group(), beam = box(root, 'timber')
  root.rotation.y = .61
  beam.rotation.z = .74
  beam.scale.x = -3
  const uv = thresholdUV(beam, 1.16, true)
  near(Math.abs(uv.getY(17)-uv.getY(16)), 6/1.16)
  near(uv.getX(17), uv.getX(16))
  beam.scale.x = 0
  assert.equal(thresholdUV(beam, 1.16, true), null)
})

test('iron hardware, shared wood, dry room, wet paving, late roots and lifetime', () => {
  const scene = new T.Scene(), outdoor = new T.Group(), indoor = new T.Group()
  outdoor.userData.exterior = indoor.userData.interior = true
  scene.add(outdoor, indoor)
  const metal = box(outdoor, 'metal'), door = box(outdoor, 'timber'), road = box(outdoor, 'road')
  const other = box(outdoor, 'timber', door.material), floor = box(indoor, 'road', road.material)
  const mixed = box(scene, 'masonry'), prop = box(outdoor, 'iron')
  prop.userData.skipThresholdLight = true
  const originals = [metal, door, road, other, floor, mixed, prop].map(m => [m, m.geometry, m.material])
  const layer = thresholdLight(scene, { materials: true, environment: 'auto' })
  layer.update()
  assert.ok(metal.material.metalness > .7)
  assert.equal(door.material.metalness, 0)
  assert.equal(door.material, other.material)
  assert.equal(road.material.map, floor.material.map)
  assert.notEqual(road.material, floor.material)
  assert.equal(metal.material.metalnessMap, metal.material.roughnessMap)
  assert.ok(metal.material.metalnessMap.image.data.some((v,i) => i%4 === 2 && v > 0 && v < 255))
  assert.equal(prop.material.map, null)
  assert.equal(prop.material.envMap, null)
  for (const m of [door, metal, road, floor, mixed]) {
    assert.equal(m.material.map.colorSpace, T.SRGBColorSpace)
    assert.equal(m.material.normalMap.colorSpace, T.NoColorSpace)
    assert.equal(m.material.roughnessMap.colorSpace, T.NoColorSpace)
    assert.equal(m.material.normalMap.wrapS, T.RepeatWrapping)
    assert.ok(m.geometry.attributes.uv.array.every(Number.isFinite))
  }
  const dry = floor.material.color.clone(), rough = floor.material.roughness
  const env = road.material.envMap
  assert.ok(env && env === metal.material.envMap)
  assert.equal(scene.background, null)
  assert.equal(scene.environment, null)
  layer.update({ weather: 'rain' })
  assert.ok(road.material.roughness < rough)
  assert.equal(mixed.material.envMap, null)
  assert.equal(floor.material.envMap, null)
  assert.equal(floor.material.roughness, rough)
  assert.deepEqual(floor.material.color, dry)
  const late = new T.Group()
  late.userData.exterior = true
  const hinge = box(late, 'a custom hinge')
  hinge.material.name = 'iron'
  scene.add(late)
  layer.attach(late)
  layer.attach(late)
  layer.update()
  assert.equal(hinge.material.map, metal.material.map)
  assert.equal(hinge.material.envMap, env)
  assert.equal(road.material.roughness, rough)
  const disposed = new Map()
  for (const resource of [env, metal.geometry, metal.material, metal.material.map,
    metal.material.normalMap, metal.material.roughnessMap, door.material, door.material.map]) {
    disposed.set(resource, 0)
    resource.addEventListener('dispose', () => disposed.set(resource, disposed.get(resource)+1))
  }
  layer.detach(late)
  assert.equal(hinge.material.map, null)
  assert.equal(disposed.get(metal.material.map), 0)
  layer.dispose()
  layer.dispose()
  for (const count of disposed.values()) assert.equal(count, 1)
  for (const [m, geometry, material] of originals) {
    assert.equal(m.geometry, geometry)
    assert.equal(m.material, material)
  }
})

test('environment alone aligns sun, protects controls and releases every swapped sky', () => {
  const scene = new T.Scene(), sun = new T.DirectionalLight(), fill = new T.HemisphereLight()
  const patch = box(scene, 'gray card')
  patch.userData.exterior = true
  patch.material.color.setScalar(.18)
  sun.position.set(-8, 2, 6)
  scene.add(sun, fill)
  const control = patch.material
  const layer = thresholdLight(scene, { environment: 'auto' })
  let disposed = 0
  for (let i = 0; i < 10; i++) {
    const dusk = !(i%2)
    layer.update({ dusk })
    const name = dusk ? 'low-sun' : 'overcast'
    assert.equal(layer.status().environment, name)
    const env = patch.material.envMap
    env.addEventListener('dispose', () => disposed++)
    layer.update({ dusk })
    assert.equal(env, patch.material.envMap)
    assert.equal(disposed, i)
    assert.equal(patch.material.map, null)
    assert.deepEqual(patch.material.color, control.color)
    if (dusk) {
      const { azimuth: a, altitude: h } = pack[name]
      const dir = new T.Vector3(Math.cos(a)*Math.cos(h), Math.sin(h), Math.sin(a)*Math.cos(h))
      near(dir.applyEuler(patch.material.envMapRotation).dot(sun.position.clone().normalize()), 1)
    }
  }
  layer.update({ sheltered: true, weather: 'rain' })
  assert.equal(disposed, 10)
  assert.equal(patch.material.envMap, null)
  layer.update({ dusk: true, weather: 'rain' })
  assert.equal(layer.status().environment, 'overcast')
  layer.update({ night: true })
  assert.equal(layer.status().environment, 'off')
  assert.equal(fill.intensity, 1)
  layer.dispose()
  assert.equal(patch.material, control)
})

test('ten installs and a live switch restore shared originals and leave replacement assets alone', () => {
  const scene = new T.Scene()
  scene.background = new T.Color(0x504030)
  const before = scene.background.clone()
  const exterior = new T.Group()
  exterior.userData.exterior = true
  scene.add(exterior)
  const mesh = box(exterior, 'iron'), other = box(exterior, 'iron', mesh.material)
  const control = mesh.material, geometry = mesh.geometry
  let disposed = 0
  for (let i = 0; i < 10; ++i) {
    const layer = thresholdLight(scene, { materials: true })
    assert.equal(mesh.material, other.material)
    assert.equal(mesh.material.envMap, null)
    layer.update({ environment: 'overcast' })
    const mat = mesh.material
    for (const r of [mat.map, mat.normalMap, mat.roughnessMap, mat, mat.envMap, mesh.geometry, other.geometry]) {
      r.addEventListener('dispose', () => disposed++)
    }
    layer.update({ environment: 'off' })
    assert.equal(mat.envMap, null)
    layer.detach(other)
    assert.equal(other.material, control)
    assert.equal(disposed, i*7+2)
    layer.dispose()
    assert.equal(disposed, (i+1)*7)
    assert.equal(mesh.material, control)
    assert.equal(mesh.geometry, geometry)
    assert.equal(layer.status().meshes, 0)
    assert.deepEqual(scene.background, before)
  }
  const layer = thresholdLight(scene, { materials: true, environment: 'auto' })
  const replacement = new T.BoxGeometry(), next = new T.MeshStandardMaterial()
  mesh.geometry = replacement
  mesh.material = next
  replacement.addEventListener('dispose', () => assert.fail('replacement disposal'))
  layer.dispose()
  assert.equal(mesh.geometry, replacement)
  assert.equal(mesh.material, next)
})

test('missing and corrupt inputs keep scalar or control fallbacks. Lite stays untouched', () => {
  const scene = new T.Scene(), mesh = box(scene, 'iron')
  mesh.userData.exterior = true
  const source = mesh.material
  source.metalness = .52
  for (const options of [{}, { lite: true, materials: true, environment: 'auto' }]) {
    const layer = thresholdLight(scene, options)
    layer.update()
    assert.equal(layer.status().meshes, 0)
    assert.equal(mesh.material, source)
    layer.dispose()
  }
  const missing = thresholdLight(scene, { materials: true, environment: 'auto', pack: {} })
  missing.update()
  assert.equal(mesh.material.metalness, .52)
  assert.equal(mesh.material.envMap, null)
  assert.equal(missing.status().omissions.length, 2)
  missing.dispose()
  for (const channel of ['roughness', 'color', 'metalness', 'normal']) {
    const data = { iron: { ...pack.iron, [channel]: 'truncated' } }
    const layer = thresholdLight(scene, { materials: true, pack: data })
    layer.update()
    const mat = mesh.material
    assert.equal(layer.status().omissions.length, 1)
    assert.equal(!!mat.map, channel !== 'color')
    assert.equal(!!mat.normalMap, channel !== 'normal')
    assert.equal(!!mat.roughnessMap, channel !== 'roughness')
    assert.equal(!!mat.metalnessMap, channel !== 'metalness')
    if (!mat.metalnessMap) near(mat.metalness, thresholdSurfaces.iron.metalness)
    if (!mat.roughnessMap) near(mat.roughness, thresholdSurfaces.iron.roughness)
    layer.dispose()
  }
  mesh.geometry.deleteAttribute('normal')
  const invalid = thresholdLight(scene, { materials: true })
  assert.deepEqual(invalid.status().omissions, ['iron: missing projection'])
  assert.equal(mesh.material.map, null)
  invalid.dispose()
})

const read = name => open(readFileSync(new URL('../examples/' + name + '.json', import.meta.url), 'utf8'))
for (const make of [ashbell, dry, () => read('port-settlement'), () => read('trindle-chalk')]) {
  const world = make()
  test(world.name + ' preserves survey, camera and existing six-set control', () => {
    const before = structuredClone(world)
    const view = compose(world, { city: detailCity }), { scene, camera } = view
    const base = detailLight(scene, world, { materials: true, environment: true })
    const state = { mode: 'walk', path: route(world, world.targets[0]), distance: 1 }
    view.aim(state, 1.5)
    const pos = camera.position.clone(), roof = scene.getObjectByName('roof')
    const mat = roof.material, geo = roof.geometry, oldUV = geo.attributes.uv, map = mat.map
    const layer = thresholdLight(scene, { materials: true, environment: 'auto' })
    try {
      assert.notEqual(roof.geometry.attributes.position, geo.attributes.position)
      assert.equal(roof.geometry.attributes.position.array, geo.attributes.position.array)
      assert.notEqual(roof.geometry.index, geo.index)
      assert.equal(roof.geometry.index.array, geo.index.array)
      assert.notEqual(roof.geometry.attributes.uv, oldUV)
      for (const weather of ['clear', 'rain', 'clear']) {
        base.update(false, camera, weather)
        layer.update({ weather })
        assert.equal(layer.status().environment, 'overcast')
        assert.ok(layer.status().surfaces.includes('slate'))
        assert.equal(scene.getObjectByName('grass').material.envMap, roof.material.envMap)
        assert.equal(scene.getObjectByName('timber').material.envMap, null)
        assert.deepEqual(layer.status().omissions, [])
        assert.equal(!!roof.material.envMap, true)
        assert.ok(roof.geometry.attributes.uv.array.every(Number.isFinite))
        assert.equal(roof.material.roughness < .8, weather === 'rain')
        assert.deepEqual(camera.position, pos)
      }
      assert.deepEqual(world, before)
    } finally {
      layer.dispose()
      assert.equal(roof.material, mat)
      assert.equal(roof.geometry, geo)
      assert.equal(roof.material.map, map)
      assert.equal(roof.geometry.attributes.uv, oldUV)
      base.dispose()
      view.dispose()
    }
  })
}
