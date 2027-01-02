import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {ease, turn, lineAt, roadSampler, transition, installWalk} from '../engine/presentation/walk.mjs'

function fixture() {
  const dom = new EventTarget()
  dom.hidden = false
  const media = new EventTarget()
  media.matches = false
  let id = 0, time = 0
  const queue = new Map(), lights = []
  const host = Object.assign(new EventTarget(), {
    document:dom, matchMedia:() => media, performance:{now:() => time},
    requestAnimationFrame(callback) { queue.set(++id, callback); return id },
    cancelAnimationFrame(task) { queue.delete(task) },
    phLight:{ frame(renderer, scene, camera) { lights.push(camera.position.x) } }
  })
  const tick = dt => {
    const work = [...queue.values()]
    queue.clear()
    time += dt
    work.forEach(callback => callback(time))
  }
  return {dom, host, media, tick, lights, walk:installWalk(host)}
}

test('shortest turns and a distance-sampled lane, including duplicate vertices', () => {
  assert.equal(turn(355, 5), 10)
  assert.equal(turn(5, 355), -10)
  assert.equal(turn(2 * Math.PI, .5, 2 * Math.PI), .5)
  const lane = [[1,0], [1,0], [1,4], [3,4]]
  assert.deepEqual(lineAt(lane, 0), [1,0])
  assert.deepEqual(lineAt(lane, .5), [1,3])
  assert.deepEqual(lineAt(lane, 1), [3,4])
  assert.equal(ease(0), 0)
  assert.equal(ease(.5), .5)
  assert.equal(ease(1), 1)
})

test('cut on different sectors, excessive steps, bad dimensions and imperceptible drags', () => {
  for (const params of [[0,45,0,false],[5.1,0,5,true],[0,NaN,0,true],[3,5,Infinity,true],[0,1,1,true]]) {
    assert.equal(transition(...params), 0)
  }
  assert.ok(transition(0, 15, 0, true) > 0)
  assert.ok(transition(5, 0, 5, true) > 0)
})

test('renderer receives a temporary moving camera and settles on the exact native destination', () => {
  const {host, walk, lights, tick} = fixture()
  assert.equal(installWalk(host), walk)
  const scene = {}
  const renderer = {render(world, camera) { assert.equal(world, scene); this.eye = camera }}
  const camera = new PerspectiveCamera()
  const present = zone => walk.render(renderer, scene, camera, true, 8, zone)
  present(1)
  camera.position.x = 6
  camera.rotation.y = Math.PI / 2
  const final = camera.clone()
  present(1)
  assert.equal(renderer.eye.position.x, 0)
  tick(190)
  assert.ok(renderer.eye.position.x > 0 && renderer.eye.position.x < 6)
  assert.ok(renderer.eye.rotation.y > 0 && renderer.eye.rotation.y < Math.PI / 2)
  assert.equal(camera.position.x, 6)
  assert.deepEqual(camera.quaternion.toArray(), final.quaternion.toArray())
  assert.equal(lights.at(-1), renderer.eye.position.x)
  tick(1500)
  assert.equal(renderer.eye, camera)
  assert.equal(walk.stats.active, false)
  camera.position.x = 7
  present(2)
  assert.equal(renderer.eye, camera)
  assert.equal(walk.stats.cuts, 1)
  camera.position.x = 8
  present(2)
  host.dispatchEvent(new Event('pointerdown'))
  assert.equal(renderer.eye, camera)
  assert.equal(walk.stats.active, false)
})

test('software renderer checks passage, wraps turns and stops on a plan switch', () => {
  const {walk, tick} = fixture(), surface = {}
  const positions = []
  const draw = (p, ok) => walk.software(surface, p, true, 'west', () => ok, a => positions.push(a))
  draw([1, 2, 350], true)
  draw([3, 2, 10], true)
  tick(120)
  assert.ok(positions.at(-1)[2] > 350 || positions.at(-1)[2] < 10)
  walk.reset(surface)
  const count = positions.length
  tick(1200)
  assert.equal(positions.length, count)
  draw([5, 2, 10], true)
  draw([7, 2, 10], false)
  assert.equal(walk.stats.active, false)
  assert.deepEqual(positions.at(-1), [7, 2, 10])
})

test('pause, reduced motion, leaving a page and resuming do not replay stale frames', () => {
  const {walk, media, dom, tick} = fixture()
  const frames = []
  const go = () => walk.animate(100, value => frames.push(value))
  go()
  tick(20)
  walk.pause()
  assert.equal(frames.at(-1), 1)
  go()
  assert.equal(walk.stats.active, false)
  walk.play()
  go()
  media.matches = true
  media.dispatchEvent(new Event('change'))
  assert.equal(walk.stats.active, false)
  go()
  assert.equal(walk.stats.started, 2)
  media.matches = false
  go()
  dom.hidden = true
  dom.dispatchEvent(new Event('visibilitychange'))
  const count = frames.length
  tick(500)
  assert.equal(frames.length, count)
  assert.equal(frames.at(-1), 1)
})

test('an uphill road follows the bend in either direction and interpolates eye height', () => {
  const a = {x:0, y:5, z:0}, b = {x:6, y:12, z:0}
  const guide = {line:[[0,0],[3,4],[6,0]], axis:0, height:(x,z) => x + z}
  const outward = roadSampler(a, b, guide)
  const homeward = roadSampler(b, a, guide)
  assert.deepEqual(outward(.5), [3,12.5,4])
  assert.deepEqual(outward(1), [6,12,0])
  assert.deepEqual(outward(.25), homeward(.75))
  assert.deepEqual(guide.line, [[0,0],[3,4],[6,0]])
})
