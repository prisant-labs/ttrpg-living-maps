import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { forge } from '../engine/settlements/scene-mesh.mjs'
import { plant } from '../engine/settlements/detail-planting.mjs'

function grove(rows, lite) {
  const scene = new Group(), g = forge(scene)
  for(const row of rows) {
    g.frame(row.x, row.y, row.z, -row.angle*Math.PI/180)
    plant(g, row, lite)
  }
  g.finish()
  return scene
}

const trees = Array.from({ length:70 }, (_, i) => ({
  x: (i-26)*10, y:i/5, z:i%9*3.43, angle:i*43%360, kind:'tree'
}))

for(const lite of [true,false]){
  test((lite?'lite':'full')+' planting preserves the tree footprint and clear eye level', () => {
    const original = structuredClone(trees)
    const forest = grove(trees, lite)
    assert.deepEqual(trees, original)
    assert.deepEqual(forest.children.map(m => m.name), ['timber','trees'])
    const count = forest.children.reduce((sum,m) => sum+m.geometry.index.count/3, 0)
    assert.ok(count <= (lite ? 10_000 : 75_000), count)
    for(const mesh of forest.children){
      const { position, normal } = mesh.geometry.attributes
      assert.ok(normal.array.every(Number.isFinite))
      assert.ok(position.array.every(Number.isFinite))
      const step = position.count/trees.length
      for(let i=0; i<position.count; i++){
        const tree = trees[Math.floor(i/step)]
        const h = position.getY(i)-tree.y
        const r = Math.hypot(position.getX(i)-tree.x, position.getZ(i)-tree.z)
        if(mesh.name==='timber' && h<=2.3) assert.ok(r<=.275, 'trunk extends beyond obstacle')
        if(mesh.name==='trees') assert.ok(h<.5 || h>2.2, 'eye-level foliage')
      }
      if(mesh.name==='trees'){
        for(let i=0; i<mesh.geometry.index.count; i+=3){
          const heights = [i,i+1,i+2].map(j=>{
            const p = mesh.geometry.index.getX(j)
            return position.getY(p)-trees[Math.floor(p/step)].y
          })
          assert.ok(Math.max(...heights)<.5 || Math.min(...heights)>2.2)
        }
      }
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  })
}

test('plants use independent position seeds and keep the caller’s frame', () => {
  const a = grove(trees.slice(0,2), false).getObjectByName('trees').geometry.attributes.position.array
  const b = grove([trees[1]], false).getObjectByName('trees').geometry.attributes.position.array
  assert.deepEqual(a.slice(b.length), b)
  const root = new Group(), g = forge(root)
  g.frame(4,2,7)
  plant(g,trees[0],true)
  g.use('witness')
  g.face(0xffffff,[0,0,0],[0,0,1],[1,0,0])
  g.finish()
  const xyz = root.getObjectByName('witness').geometry.attributes.position.array
  assert.deepEqual([...xyz.slice(0,3)],[4,2,7])
})
