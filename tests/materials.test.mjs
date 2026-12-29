import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { generate, edit } from '../engine/generation/world.mjs'
import { toWorld } from '../engine/geography/coordinates.mjs'
import { tide } from '../engine/geography/storm.mjs'
import { barAt, riverAt, wetBanks } from '../engine/geography/terrain.mjs'
import { project, size } from '../engine/animation/exposure.mjs'
import { climate } from '../engine/animation/light.mjs'

function sample(data,x,z) {
  const index=v=>Math.floor(v*2+size/2)
  const k=(index(z)*size+index(x))*4
  return [...data.subarray(k,k+4)]
}

for (const kind of ['canopy','forge','port']) {
  test(kind+' shelter and runoff follow an edited entry without resurveying the street',()=>{
    const w=generate(kind,'firth-9',{},7)
    const snapshot=structuredClone(w)
    const a=project(w),b=project(edit(w,'west',{bay:-7}))
    const hall=w.buildings.find(b=>b.id==='west')
    const cell=(field,u,v)=>sample(field.finish,...toWorld(hall,u,hall.d/2+v))
    for (const [moved,old,bay] of [[a,b,0],[b,a,-7]]) {
      const height=cell(moved,bay,3)[3]/2
      assert.ok(Math.abs(height-(hall.base+8.6))<.26)
      assert.equal(cell(old,bay,3)[3],0)
      assert.ok(cell(moved,bay,4.1)[1]>180)
      assert.ok(cell(old,bay,4.1)[1]<80)
      const [x,z]=toWorld(hall,bay-5,hall.d/2+3.5)
      assert.ok(moved.gutters.some(([[u,,v]])=>Math.hypot(x-u,z-v)<.001))
      assert.ok(!old.gutters.some(([[u,,v]])=>Math.hypot(x-u,z-v)<.001))
    }
    const wear=z=>sample(a.finish,0,z)[0]
    assert.ok(wear(0)>wear(5.75))
    assert.ok(wear(3)>wear(1.5))
    assert.deepEqual(sample(a.finish,0,0),sample(b.finish,0,0))
    const lip=w.river.fallZ
    const {x,width}=riverAt(w,lip)
    assert.ok(sample(a.finish,x,lip+5)[2]>245)
    assert.equal(sample(a.finish,x+width/2+38,lip+5)[2],0)
    assert.deepEqual(w,snapshot)
  })
}

test('delta shoals and high tide move the damp edge while dry land can be restored',()=>{
  const delta=generate('port','cormorant',{},7)
  const bar=delta.river.islands[0]
  const z=(bar.z+bar.end)/2, {x,radius}=barAt(bar,z)
  const a=project(delta).finish
  assert.ok(sample(a,x,z)[2]<sample(a,x-radius,z)[2])
  const w=generate('port','high-tide',{},10)
  const flooded=tide(w,true)
  const dry=project(w),wet=project(flooded)
  const mark=wetBanks(flooded).find(p=>p.z===90)
  const bankX=mark.x+mark.width/2
  assert.ok(sample(wet.finish,bankX,mark.z)[2]>150)
  assert.ok(sample(dry.finish,bankX,mark.z)[2]<30)
  assert.deepEqual(dry.finish,project(tide(flooded,false)).finish)
})

test('new pavilion roofs shelter the rear half of each workshop court',()=>{
  const w=generate('canopy','cedar-9',{west:{style:'gnomish'}},8)
  const hall=w.buildings.find(b=>b.id==='west')
  const field=project(w)
  assert.ok(hall.skyline.covers.length>0)
  for (const {x,z,h} of hall.skyline.covers) {
    const nearest=v=>sample(field.finish,...toWorld(hall,x,v))
    assert.ok(Math.abs(nearest(z)[3]/2-(hall.base+h))<.26)
    assert.equal(nearest(-z)[3],0)
    assert.ok(nearest(-z)[0]>0)
  }
})

test('clearing is repeatable, reuses textures, stops the rain and retains sparse drips',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const renderer={shadowMap:{},domElement:{height:810}}
  const sky=new T.HemisphereLight(),sun=new T.DirectionalLight(),group=new T.Group()
  const mat=new T.MeshLambertMaterial({vertexColors:true}), geometry=new T.BoxGeometry()
  const original=mat.onBeforeCompile
  group.add(new T.Mesh(geometry,mat))
  const weather=climate({scene,renderer,camera,sky,sun,group})
  const w=generate('forge','high-ground',{},7)
  const shader=()=>{
    const source={...T.ShaderLib.lambert,uniforms:{}}
    mat.onBeforeCompile(source,renderer)
    return source.uniforms
  }
  try {
    for(const prior of [generate(),generate('forge','high-ground',{},6),{...w,materials:false}]) {
      weather.load(prior)
      assert.ok(!shader().crossingFinish)
      assert.throws(()=>weather.set('clearing'))
    }
    weather.load(w)
    const {crossingFinish,crossingStorm,crossingTime,crossingClearing,crossingWet}=shader()
    const finish=crossingFinish.value.image.data
    const drips=scene.getObjectByName('Rainwater off the eaves')
    const rain=scene.getObjectByName('Water, light and weather').children.find(n=>n.isLineSegments&&n!==drips)
    for (const attr of Object.values(drips.geometry.attributes)) {
      assert.ok(attr.count>0 && attr.array.every(Number.isFinite))
    }
    let disposed=0
    drips.geometry.addEventListener('dispose',()=>disposed++)
    const frame=mode=>{
      weather.set(mode)
      weather.draw({eye:28},8.5)
      assert.equal(crossingFinish.value.image.data,finish)
      assert.equal(crossingTime.value,8.5)
      assert.equal(crossingStorm.value,Number(mode==='rain'))
      assert.equal(crossingClearing.value,Number(mode==='clearing'))
      assert.equal(rain.visible,mode==='rain')
      assert.equal(drips.visible,mode==='clearing'||mode==='rain')
      return [crossingWet.value,sun.intensity,sun.position.y,sun.color.getHex(),scene.fog.density]
    }
    const dry=frame('day'), rainLight=frame('rain'), clear=frame('clearing')
    assert.ok(dry[0]<clear[0] && clear[0]<rainLight[0])
    assert.ok(clear[1]>dry[1] && clear[2]<dry[2])
    frame('dusk')
    assert.deepEqual(frame('clearing'),clear)
    assert.deepEqual(frame('day'),dry)
    weather.load(w)
    assert.equal(disposed,1)
    assert.deepEqual(crossingFinish.value.image.data,finish)
    assert.notEqual(crossingFinish.value.image.data,finish)
    weather.set('clearing')
    weather.load(generate())
    assert.equal(crossingClearing.value,0)
    assert.equal(scene.getObjectByName('Rainwater off the eaves'),undefined)
  } finally {
    weather.dispose()
    geometry.dispose()
    mat.dispose()
  }
  assert.equal(scene.children.length,0)
  assert.equal(mat.onBeforeCompile,original)
})
