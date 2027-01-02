import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {createStudyOptics} from '../engine/settlements/study-optics.mjs'

function fixture() {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera()
  scene.add(new T.DirectionalLight())
  const canvas = new EventTarget()
  const gl = {isContextLost:()=>false}
  let draws = 0
  const renderer = {
    domElement:canvas, getContext:()=>gl, getRenderTarget:()=>null,
    getDrawingBufferSize:s=>s.set(360,240), capabilities:{maxTextureSize:4096},
    extensions:{has:()=>true}, render:()=>draws++
  }
  const mat = new T.MeshStandardMaterial(), geo = new T.BoxGeometry()
  const add = (surface, zone) => {
    const item = new T.Mesh(geo,mat)
    item.userData = {surface,[zone]:true}
    scene.add(item)
    return item
  }
  const outside = add('stone','exterior'), inside = add('stone','interior')
  const optics = createStudyOptics(renderer, scene, camera, {surface:'study'})
  return {canvas, scene, renderer, optics, mat, geo, outside, inside, add, draws:()=>draws}
}
const enabled = {materials:true,environment:'auto',weather:'clear',dusk:true}

test('combined study · only an explicitly identified study host can draw',()=>{
  for(const surface of ['field','presentation','player','plan','print',undefined]){
    const off = createStudyOptics(null,null,null,{surface})
    assert.equal(off.render(enabled).finish.mode,'off')
    off.dispose()
  }
  const {optics,renderer,outside,mat,draws} = fixture()
  optics.render(Object.create(enabled))
  assert.equal(outside.material,mat)
  renderer.getRenderTarget=()=>({})
  optics.render(enabled)
  assert.equal(outside.material,mat)
  assert.equal(draws(),1)
  optics.dispose()
})

test('combined study · switching assets, weather and lite restores shared objects',()=>{
  const {optics,scene,add,mat,geo,outside,inside} = fixture()
  assert.deepEqual(optics.render(enabled).light.surfaces,['stone'])
  const sky = outside.material.envMap
  assert.ok(sky)
  assert.equal(inside.material.envMap,null)
  const dry=inside.material.roughness
  const variant=outside.geometry
  assert.notEqual(variant,geo)
  const iron=add('iron','exterior'),baked=add('timber','exterior')
  baked.userData.skipThresholdLight=true
  optics.attach(baked);optics.attach(iron)
  assert.equal(baked.material,mat)
  assert.equal(baked.geometry,geo)
  assert.ok(iron.material.metalnessMap)
  const rain=optics.render({...enabled,weather:'rain'})
  assert.equal(rain.light.environment,'overcast')
  assert.notEqual(outside.material.envMap,sky)
  assert.equal(outside.geometry,variant)
  assert.ok(outside.material.roughness<dry)
  assert.equal(inside.material.roughness,dry)
  assert.equal(optics.render({...enabled,sheltered:true}).light.environment,'off')
  assert.equal(optics.render({...enabled,night:true}).light.environment,'off')
  optics.detach(iron)
  scene.remove(iron)
  optics.attach(iron)
  assert.equal(iron.material,mat)
  assert.equal(iron.geometry,geo)
  for(const state of [{...enabled,lite:true},{}]){
    optics.render(enabled)
    assert.equal(optics.render(state).light.meshes,0)
    assert.equal(outside.geometry,geo)
    assert.equal(outside.material,mat)
    assert.equal(inside.material,mat)
  }
  optics.dispose()
})

test('combined study · unsupported HDR falls back and loss defers redraw',()=>{
  const {renderer,draws,canvas,optics,outside,mat} = fixture()
  renderer.extensions.has=()=>false
  const status=optics.render({...enabled,finish:{glow:true}})
  assert.equal(status.finish.mode,'fallback')
  assert.equal(status.light.environment,'off')
  assert.match(status.light.omissions[0],/Sky unavailable/)
  assert.equal(draws(),1)
  canvas.dispatchEvent(new Event('webglcontextlost'))
  assert.equal(optics.render(enabled).finish.mode,'lost')
  assert.equal(draws(),1)
  renderer.extensions.has=()=>true
  canvas.dispatchEvent(new Event('webglcontextrestored'))
  assert.equal(optics.render(enabled).light.environment,'low-sun')
  assert.equal(draws(),2)
  optics.dispose()
  assert.equal(outside.material,mat)
  assert.equal(optics.render(enabled).finish.mode,'disposed')
  assert.equal(draws(),2)
})
