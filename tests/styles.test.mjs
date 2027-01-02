import test from 'node:test'
import assert from 'node:assert/strict'
import {makeFinish,paperPixels} from '../engine/styles/finish.mjs'
import {attachLighting,renderStyle} from '../engine/styles/scene.mjs'
import {makeKit} from '../scripts/style-kit.mjs'

test('native styles restore shared materials, transparencies and lights on failure',()=>{
  const opaque={isMeshStandardMaterial:true,roughness:.8,metalness:.4}
  const glass={...opaque,transparent:true}
  const lamp={isLight:true,isDirectionalLight:true,intensity:1}
  const mesh={isMesh:true,material:[opaque,opaque,glass]}
  const scene={traverseVisible:f=>[lamp,mesh].forEach(f)}
  const original=structuredClone([mesh,lamp])
  for(const mode of ['illustrated','miniature','realistic']){
    assert.throws(()=>renderStyle(scene,mode,()=>{
      assert.notEqual(lamp.intensity,1)
      assert.notEqual(opaque.roughness,.8)
      assert.equal(glass.roughness,.8)
      if(mode==='realistic')assert.equal(opaque.roughness,.8*.84)
      throw Error('interrupted')
    }),/interrupted/)
    assert.deepEqual([mesh,lamp],original)
  }
})

test('recapture does not stack lighting or draw into an unrelated camera',()=>{
  const lamp={isLight:true,isPointLight:true,intensity:1}
  const scene={traverseVisible:f=>f(lamp)}, camera={}, draws=[]
  const renderer={domElement:{isConnected:true},render:()=>draws.push(lamp.intensity)}
  const adapter=attachLighting({mode:'realistic',frame:()=>draws.push('frame')})
  adapter.capture(renderer,scene,camera)
  adapter.capture(renderer,scene,camera)
  renderer.render(scene,{})
  adapter.refresh()
  assert.deepEqual(draws,[1,1.35,'frame'])
  renderer.domElement.isConnected=false
  assert.equal(adapter.refresh(),false)
})

test('software styles are distinct, repeatable, alpha-safe and reject unknown selections',()=>{
  const base={width:16,height:12,data:Uint8ClampedArray.from({length:16*12*4},(_,i)=>i%251)}
  const versions=new Set()
  for(const mode of ['illustrated','miniature','realistic']){
    const pass=makeFinish()
    pass.set(mode)
    pass.set('constructor')
    const image=pass.software(structuredClone(base),{})
    assert.deepEqual(image,paperPixels(structuredClone(base),mode))
    assert.notDeepEqual(image,base)
    for(let i=3;i<base.data.length;i+=4)assert.equal(image.data[i],base.data[i])
    versions.add(image.data.join(','))
    pass.dispose()
  }
  assert.equal(versions.size,3)
})

test('refuse arbitrary hosts before producing any output',async()=>{
  await assert.rejects(makeKit('tests/fixtures','tests/fixtures'),/ENOENT|Unsupported/)
})
