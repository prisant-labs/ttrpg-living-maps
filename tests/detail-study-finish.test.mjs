import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { makeThresholdFinish } from '../engine/settlements/study-finish.mjs'
import { preview, approach } from '../engine/settlements/detail-edition.mjs'
import { studyKit } from '../engine/settlements/detail-scene.mjs'
import { compose } from '../engine/settlements/scene.mjs'
import { ashbell, dry } from '../examples/settlements.mjs'

const names = ['contact','smoothing','exposure','glow']
const all = Object.fromEntries(names.map(k => [k,true]))

// Real Three passes, targets, uniforms and disposal events. The renderer only
// records submission order and simulates faults. No raster or timing claims.
function fixture(scene=new T.Scene(), camera=new T.PerspectiveCamera()) {
  const calls = [], frames = new Set(), materials = new Set(), released = []
  const canvas = new EventTarget()
  const gl = {
    samples:4, supported:[4], complete:true, lost:false, error:0,
    FRAMEBUFFER_COMPLETE:1, NO_ERROR:0, isContextLost:()=>gl.lost,
    getParameter:()=>gl.samples, getInternalformatParameter:()=>gl.supported,
    checkFramebufferStatus:()=>Number(gl.complete), getError:()=>gl.error
  }
  function track(set,item) {
    if (set.has(item)) return
    set.add(item)
    item.addEventListener('dispose',()=>released.push(item))
  }
  const renderer = {
    domElement:canvas, getContext:()=>gl, capabilities:{maxTextureSize:8192},
    extensions:{has:()=>true}, info:{autoReset:true}, autoClear:true,
    debug:{checkShaderErrors:false,onShaderError:null},
    toneMapping:T.ACESFilmicToneMapping, toneMappingExposure:1.07,
    width:1280,height:720, target:null, clear(){},
    getDrawingBufferSize:v=>v.set(renderer.width,renderer.height),
    getRenderTarget:()=>renderer.target,
    setRenderTarget(target) {
      renderer.target=target
      if (target) track(frames,target)
    },
    render(object,eye) {
      const stage = object===scene ? renderer.target ? 'linear' : 'direct' : 'output'
      calls.push({stage,object,eye,target:renderer.target,reset:renderer.info.autoReset})
      if (stage==='output') track(materials,object.material)
      renderer.fault?.(stage)
    }
  }
  const lens = makeThresholdFinish(renderer,scene,camera,{surface:'study'})
  return {renderer,lens,scene,camera,gl,canvas,calls,frames,materials,released}
}

test('only an explicit study surface can draw, off is direct and no external target is touched', () => {
  for (const surface of [undefined,'player','field','plan','presentation','print','Study']) {
    const lens = makeThresholdFinish(null,null,null,{surface})
    assert.equal(lens.render(all).mode,'off')
    lens.dispose()
  }
  const {lens,renderer,calls,frames} = fixture()
  for (const bad of [undefined,null,{},Object.create(all),{glow:'true',contact:1,exposure:[],smoothing:{}}])
    assert.deepEqual(lens.render(bad),{mode:'off',reason:'',active:[]})
  assert.equal(calls.length,5)
  assert.ok(calls.every(c=>c.stage==='direct'))
  const external = renderer.target = {}
  assert.equal(lens.render(all).mode,'off')
  assert.equal(renderer.target,external)
  assert.equal(calls.length,5)
  assert.equal(frames.size,0)
  lens.dispose()
})

test('all 15 nonempty combinations use one linear scene and one display conversion', () => {
  const {lens,renderer,calls,scene,camera,frames,materials,released} = fixture()
  for (let mask=1; mask<=15; mask++) {
    const active = names.filter((_,i)=>mask&(1<<i))
    const options = Object.freeze(Object.fromEntries(active.map(k=>[k,true])))
    assert.deepEqual(lens.render(options),{mode:'active',reason:'',active})
    assert.equal(calls.length,2)
    const [first,last] = calls.splice(0)
    assert.equal(first.object,scene)
    assert.equal(first.eye,camera)
    assert.ok(first.reset)
    assert.equal(first.target.texture.type,T.HalfFloatType)
    assert.equal(first.target.texture.colorSpace,T.NoColorSpace)
    assert.equal(first.target.samples,4)
    assert.ok(first.target.depthTexture.isDepthTexture)
    assert.equal(last.stage,'output')
    assert.equal(last.target,null)
    assert.equal(last.reset,false)
    const {uniforms,fragmentShader,toneMapped} = last.object.material
    assert.equal(uniforms.source.value,first.target.texture)
    assert.equal(uniforms.depthMap.value,first.target.depthTexture)
    for (const k of names) assert.equal(uniforms[k].value,active.includes(k))
    assert.equal(toneMapped,true)
    assert.deepEqual(fragmentShader.match(/#include <\w+>/g),
      ['#include <tonemapping_fragment>','#include <colorspace_fragment>'])
    for (const k of names) {
      const branch = fragmentShader.indexOf('if ('+k+')')
      assert.ok(branch >= 0 && branch < fragmentShader.indexOf('#include'))
    }
    assert.equal(renderer.toneMappingExposure,1.07)
    assert.equal(renderer.toneMapping,T.ACESFilmicToneMapping)
    assert.equal(renderer.info.autoReset,true)
    assert.equal(renderer.target,null)
  }
  assert.equal(frames.size,1)
  assert.equal(materials.size,1)
  assert.equal(released.length,0)
  assert.equal(lens.render({}).mode,'off')
  lens.dispose()
  lens.dispose()
  assert.deepEqual(released,[...materials,...frames])
})

test('narrow and reduced buffers use drawing pixels, current clipping and fresh uniforms without temporal history', () => {
  const {lens,gl,renderer,camera,calls} = fixture()
  gl.samples = 0
  renderer.info.autoReset = false
  for (const [w,h,near,far] of [[1280,720,.045,1000],[321,671,1,2800],[137,79,.1,100],[1,1,.05,120]]) {
    Object.assign(renderer,{width:w,height:h})
    Object.assign(camera,{near,far})
    assert.equal(lens.render(all).mode,'active')
    const [base,resolve] = calls.splice(0)
    const u = resolve.object.material.uniforms
    assert.deepEqual([base.target.width,base.target.height,base.target.samples],[w,h,0])
    assert.deepEqual(u.clipPlanes.value.toArray(),[near,far])
    assert.deepEqual(u.pixel.value.toArray(),[1/w,1/h])
    assert.equal(renderer.info.autoReset,false)
    assert.equal(lens.render(all).mode,'active')
    assert.deepEqual(calls.splice(0).map(c=>c.stage),['linear','output'])
  }
  lens.dispose()
})

for (const fault of ['linear','output','link','buffer','gl']) {
  test(fault+' failure restores state, redraws directly and avoids repeated failed allocations', () => {
    const {lens,renderer,calls,gl,frames,materials,released} = fixture()
    let errors = 0
    const prior = renderer.debug.onShaderError = ()=>errors++
    renderer.fault = stage=>{
      if (fault===stage) throw new Error('simulated failure')
      if (fault==='link' && stage==='output') renderer.debug.onShaderError()
    }
    gl.complete = fault!=='buffer'
    gl.error = fault==='gl' ? 1285 : 0
    const result = lens.render(all)
    assert.equal(result.mode,'fallback')
    assert.deepEqual(result.active,[])
    assert.match(result.reason,/base view/)
    assert.equal(calls.at(-1).stage,'direct')
    assert.equal(renderer.target,null)
    assert.equal(renderer.autoClear,true)
    assert.equal(renderer.info.autoReset,true)
    assert.equal(renderer.debug.onShaderError,prior)
    assert.equal(renderer.debug.checkShaderErrors,false)
    assert.equal(errors,Number(fault==='link'))
    assert.ok(released.includes([...frames][0]))
    for (const item of materials) assert.ok(released.includes(item))
    renderer.fault = undefined
    gl.complete = true
    gl.error = 0
    assert.equal(lens.render(all).mode,'fallback')
    assert.equal(frames.size,1)
    assert.equal(calls.at(-1).stage,'direct')
    assert.equal(lens.render({glow:true}).mode,'active')
    assert.equal(frames.size,2)
    lens.dispose()
  })
}

test('unsafe buffers, unsupported HDR or projection fall back before allocation and can recover', () => {
  const {lens,renderer,camera,gl,calls,frames} = fixture()
  renderer.extensions.has = ()=>false
  assert.match(lens.render(all).reason,/Half-float/)
  renderer.extensions.has = ()=>true
  gl.supported = []
  assert.match(lens.render({exposure:true}).reason,/antialiasing/)
  gl.supported = [4]
  camera.near = 0
  assert.match(lens.render({contact:true}).reason,/perspective/)
  camera.near = .045
  for (const width of [0,8193,5000]) {
    renderer.width = width
    assert.match(lens.render(all).reason,/budget/)
  }
  assert.equal(frames.size,0)
  assert.ok(calls.every(c=>c.stage==='direct'))
  renderer.width = 1280
  assert.equal(lens.render(all).mode,'active')
  lens.dispose()
})

test('lost contexts suppress drawing, restored contexts refresh resources and disposal detaches listeners', t => {
  const disposeMaterial = t.mock.method(T.ShaderMaterial.prototype,'dispose')
  const {lens,canvas,gl,frames,materials,calls,released,renderer} = fixture()
  for (let i=1; i<=10; i++) {
    assert.equal(lens.render(all).mode,'active')
    assert.equal(frames.size,i)
    gl.lost = true
    const loss = new Event('webglcontextlost',{cancelable:true})
    canvas.dispatchEvent(loss)
    assert.ok(loss.defaultPrevented)
    assert.equal(lens.status().mode,'lost')
    assert.deepEqual(lens.render().active,[])
    assert.equal(calls.length,2*i)
    assert.equal(released.length,2*i)
    gl.lost = false
    canvas.dispatchEvent(new Event('webglcontextrestored'))
    assert.equal(lens.status().mode,'off')
  }
  renderer.fault = stage=>{ if (stage==='linear') gl.lost=true }
  assert.equal(lens.render(all).mode,'lost')
  assert.equal(calls.at(-1).stage,'linear')
  assert.equal(renderer.target,null)
  // The last target was submitted but its shader never reached the screen.
  assert.equal(released.length,21)
  assert.equal(frames.size,11)
  assert.equal(materials.size,10)
  assert.equal(disposeMaterial.mock.callCount(),11)
  assert.equal(new Set(disposeMaterial.mock.calls.map(c=>c.this)).size,11)
  lens.dispose()
  const loss = new Event('webglcontextlost',{cancelable:true})
  canvas.dispatchEvent(loss)
  assert.equal(loss.defaultPrevented,false)
  canvas.dispatchEvent(new Event('webglcontextrestored'))
  assert.equal(lens.render(all).mode,'disposed')
  assert.equal(calls.length,21)
})

test('late draw failure, restored graphics and a failed base draw reach the right fallback', () => {
  const {lens,renderer,gl,canvas,calls} = fixture()
  assert.equal(lens.render(all).mode,'active')
  gl.error = 1282
  assert.equal(lens.render(all).mode,'fallback')
  assert.equal(calls.at(-1).stage,'direct')
  gl.error = 0
  canvas.dispatchEvent(new Event('webglcontextlost'))
  canvas.dispatchEvent(new Event('webglcontextrestored'))
  assert.equal(lens.render(all).mode,'active')
  renderer.fault = stage=>{
    if (stage==='output') throw new Error('optional pass failed')
    if (stage==='direct') throw new Error('plan required')
  }
  assert.throws(()=>lens.render(all),/plan required/)
  assert.equal(renderer.target,null)
  assert.equal(renderer.info.autoReset,true)
  lens.dispose()
})

test('ten on/off trials release every submitted material and target once', () => {
  const {lens,frames,materials,released} = fixture()
  for (let i=1; i<=10; i++) {
    assert.equal(lens.render({smoothing:true}).mode,'active')
    assert.equal(lens.render().mode,'off')
    assert.equal(released.length,i*2)
  }
  lens.dispose()
  assert.equal(new Set(released).size,20)
  assert.deepEqual(new Set(released),new Set([...frames,...materials]))
})

const read = name=>JSON.parse(readFileSync(new URL('../examples/'+name+'.json',import.meta.url),'utf8'))
for (const [name,make] of [['port',()=>read('port-settlement')],['valley',ashbell],
                           ['dry loop',dry],['chalk',()=>read('trindle-chalk')]]) {
  test(name+' · switching finish preserves the study, camera, scene and route', () => {
    const study = preview(make()), original = structuredClone(study)
    const route = approach(study.world), before = structuredClone(route)
    const view = compose(study.world,studyKit(study,'lite'))
    const {lens} = fixture(view.scene,view.camera)
    try {
      for (const mode of ['air','walk']) {
        view.aim({mode,path:route,distance:1,weather:'rain',dusk:true},1.4)
        const {camera,scene} = view
        const position = camera.matrixWorld.clone(), projection = camera.projectionMatrix.clone()
        const children = scene.children.slice()
        assert.equal(lens.render(all).mode,'active')
        assert.equal(lens.render().mode,'off')
        assert.ok(position.equals(camera.matrixWorld))
        assert.ok(projection.equals(camera.projectionMatrix))
        assert.equal(scene.children.length,children.length)
        assert.ok(scene.children.every((child,i)=>child===children[i]))
      }
      assert.deepEqual(study,original)
      assert.deepEqual(route,before)
    } finally {
      lens.dispose()
      view.dispose()
    }
  })
}
