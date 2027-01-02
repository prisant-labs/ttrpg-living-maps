import test from 'node:test'
import assert from 'node:assert/strict'
import {ashbell,dry} from '../examples/settlements.mjs'
import {checkStudy,preview,approach,profiles} from '../engine/settlements/detail-edition.mjs'
import {studyKit} from '../engine/settlements/detail-scene.mjs'
import {compose} from '../engine/settlements/scene.mjs'

test('a pinned preview keeps its survey and checks route and optional dressing',()=>{
  const world=ashbell(),copy=structuredClone(world)
  const s=preview(world)
  assert.ok(approach(world).length)
  for(const patch of [{runtime:'future'}, {props:[{}]}, {roads:[{a:[1,1],b:[1,1],width:1}]},{visit:1}])
    assert.throws(()=>checkStudy({...s,...patch}))
  assert.throws(()=>preview({...world,version:99}))
  assert.deepEqual(world,copy)
})

test('the same camera and survey survive all six treatments including recovery from rain',()=>{
  const study=preview(dry()),{world}=study,path=approach(world)
  const before=JSON.stringify(world)
  let pose
  for(const mode of Object.keys(profiles)){
    const view=compose(world,studyKit(study,mode))
    for(const weather of ['rain','clear'])view.aim({mode:'walk',weather,path,distance:1},1.5)
    const at=view.camera.position.toArray()
    pose??=at
    assert.deepEqual(at,pose)
    view.dispose()
    assert.equal(view.scene.children.length,0)
  }
  assert.equal(JSON.stringify(world),before)
})
