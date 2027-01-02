import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { acceptsFlight, createFlight } from '../engine/animation/flight.mjs'

const green = Object.freeze({ version: 'flight/1', units: 'ft', space: 'outdoor', clock: 'scene',
  count: 16, x: 440, z: 290, altitude: 120, highestRoof: 98, radius: 130 })

test('an unknown or unsafe volume never activates flight', () => {
  assert.ok(acceptsFlight(green))
  for (const field of Object.keys(green)) assert.equal(acceptsFlight({...green, [field]: undefined}), false)
  for (const change of [{version: 'flight/2'}, {space:'room'}, {units:'m'}, {count:65}, {count:1.5},
    {highestRoof:98.1}, {altitude:Infinity}, {radius:0}, {z:NaN}, {clock:'wall'}]) {
    assert.throws(() => createFlight(T, {...green,...change}), TypeError)
  }
})

for (const layout of [green, {...green, count:7, x:-79, z:20, altitude:61, highestRoof:23, radius:46}]) {
  test('stable scene clock, height, heading and recovery for ' + layout.count + ' birds', () => {
    const input = JSON.stringify(layout)
    const {mesh,update,dispose} = createFlight(T, layout)
    const scene = new T.Scene()
    scene.add(mesh)
    assert.equal(mesh.count, layout.count)
    const position = mesh.geometry.getAttribute('position')
    assert.ok(position.count / 3 > 120)
    assert.equal(position.count, mesh.geometry.getAttribute('tone').count)
    mesh.geometry.computeBoundingBox()
    const box = mesh.geometry.boundingBox
    assert.ok(box.max.y - box.min.y > .3 && box.min.z < -1 && box.max.z > .7)
    const snapshot = () => Array.from(mesh.instanceMatrix.array)
    const matrix = new T.Matrix4()
    for (const seconds of [0, 1, 11, 108, 605]) {
      update(seconds)
      const saved = snapshot()
      const poses = Array.from({length:mesh.count}, (_,i) => {
        mesh.getMatrixAt(i, matrix)
        const pos = new T.Vector3().setFromMatrixPosition(matrix)
        assert.ok(pos.y > layout.highestRoof + 5)
        return [pos, new T.Vector3(0,0,1).transformDirection(matrix)]
      })
      update(seconds + .01)
      assert.notDeepEqual(snapshot(), saved)
      poses.forEach(([start, direction], i) => {
        mesh.getMatrixAt(i, matrix)
        const delta = new T.Vector3().setFromMatrixPosition(matrix).sub(start).normalize()
        assert.ok(delta.dot(direction) > .999, 'bill tracks direction of travel')
      })
      update(seconds)
      assert.deepEqual(snapshot(), saved)
      update(seconds, .5)
      assert.equal(mesh.visible, false)
      update(seconds, 0)
      assert.equal(mesh.visible, true)
      assert.equal(mesh.material.uniforms.uTime.value,seconds)
    }
    assert.throws(() => update(NaN), RangeError)
    dispose()
    assert.equal(scene.children.length,0)
    assert.equal(JSON.stringify(layout), input)
  })
}
