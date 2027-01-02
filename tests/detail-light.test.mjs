import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ashbell, dry } from '../examples/settlements.mjs'
import { compose } from '../engine/settlements/scene.mjs'
import { forge } from '../engine/settlements/scene-mesh.mjs'
import { detailLight } from '../engine/settlements/detail-light.mjs'
import { open, route } from '../engine/settlements/model.mjs'

const read = id => open(readFileSync(new URL('../examples/'+id+'.json', import.meta.url), 'utf8'))
const port = () => read('port-settlement')
const trindle = () => read('trindle-chalk')

test('all six surface families tile a rotated wall and share textures within one scene', () => {
  const world = ashbell(), view = compose(world)
  const g = forge(view.scene)
  g.frame(12, 0, -3, Math.PI/5)
  const names = ['masonry', 'roof', 'timber', 'plaster', 'grass', 'road']
  for (const key of names) {
    g.use(key)
    g.face(0xaaaaaa, [0,0,0], [3.5,0,0], [3.5,2,0], [0,2,0])
  }
  g.finish()
  const before = view.scene.getObjectByName('stone')
  assert.equal(before.material.map, null)
  const detail = detailLight(view.scene, world, { materials: true })
  const resources = new Set()
  try {
    for (const m of view.scene.children.filter(m => names.includes(m.name))) {
      const { map, normalMap, roughnessMap } = m.material
      for (const t of [map, normalMap, roughnessMap]) {
        resources.add(t)
        assert.ok(t.isDataTexture && t.generateMipmaps)
        assert.equal(t.image.data.length, t.image.width*t.image.height*4)
        assert.ok(t.image.data.some(byte => byte > 0 && byte < 255))
      }
      assert.equal(map.image.width, normalMap.image.width*2)
      assert.ok(m.geometry.attributes.uv.array.every(Number.isFinite))
    }
    assert.equal(resources.size, 6*3)
    const stone = view.scene.getObjectByName('masonry')
    assert.equal(stone.material.map, before.material.map)
    const uv = stone.geometry.attributes.uv
    assert.ok(Math.abs(uv.getX(1) - uv.getX(0) - 1) < 1e-5)
    assert.ok(Math.abs(uv.getY(0) - uv.getY(1)) < 1e-5)
    assert.ok(uv.getY(2) > uv.getY(1))
  } finally {
    let released = 0
    for (const t of resources) t.addEventListener('dispose', () => released++)
    detail.dispose()
    detail.dispose()
    view.dispose()
    assert.equal(released, resources.size)
  }
})

for (const make of [port, ashbell, dry, trindle]) {
  test(make.name + ' · lighting and surface choices preserve geography and eye positions', () => {
    const world = make(), before = structuredClone(world)
    const view = compose(world), { scene, camera } = view
    const path = route(world, world.targets[0])
    const options = { mode: 'walk', path, distance: 1 }
    view.aim(options, 1.4)
    const position = camera.position.clone()
    const lite = make === dry || make === trindle
    const detail = detailLight(scene, world, { materials: true, environment: true, lite })
    try {
      const sun = scene.children.find(m => m.isDirectionalLight)
      const roof = scene.getObjectByName('roof').material
      assert.equal(sun.shadow.mapSize.x, lite ? 1024 : 2048)
      assert.ok(roof.map)
      assert.equal(Boolean(roof.normalMap), !lite)
      assert.equal(Boolean(roof.roughnessMap), !lite)
      const water = scene.getObjectByName('water')
      if (water) assert.equal(Boolean(water.material.normalMap), !lite)
      detail.update(false, camera)
      const noon = sun.position.clone()
      const dryRoof = roof.color.clone()
      const roughness = roof.roughness, sunPower = sun.intensity, clearFar = scene.fog.far
      detail.update(false, camera, 'mist')
      assert.ok(scene.fog.far < clearFar)
      detail.update(false, camera, 'rain')
      assert.ok(roof.roughness < roughness && roof.color.r < dryRoof.r)
      assert.ok(sun.intensity < sunPower)
      const wet = roof.color.clone()
      detail.update(false, camera, 'rain')
      assert.deepEqual(roof.color, wet)
      detail.update(false, camera, 'clear')
      assert.deepEqual(roof.color, dryRoof)
      assert.equal(roof.roughness, roughness)
      assert.equal(sun.intensity, sunPower)
      assert.equal(scene.fog.far, clearFar)
      assert.equal(!!scene.getObjectByName('Distant ridge 0')?.visible, !lite)
      view.aim({ ...options, dusk: true }, 1.4)
      detail.update(true, camera)
      assert.ok(sun.position.y < noon.y)
      assert.deepEqual(camera.position, position)
      assert.ok(scene.fog.near < scene.fog.far)
      view.aim({}, 1.4)
      detail.update(false, camera)
      assert.ok(!scene.getObjectByName('Distant ridge 0')?.visible)
      assert.deepEqual(world, before)
    } finally {
      detail.dispose()
      assert.equal(scene.getObjectByName('Distant ridge 0'), undefined)
      view.dispose()
    }
  })
}

test('environment alone leaves construction surfaces unmapped', () => {
  const world = dry(), view = compose(world)
  const detail = detailLight(view.scene, world, { environment: true })
  try {
    view.aim({}, 1)
    detail.update(false, view.camera)
    assert.equal(view.scene.getObjectByName('roof').material.map, null)
  } finally {
    detail.dispose()
    view.dispose()
  }
})
