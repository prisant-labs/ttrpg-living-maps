import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildRainwardLite} from '../studio/crossing/lite.mjs'
import {createPorchKit,assessPorchSurvey,createStudyOptics} from '../studio/crossing/lite-runtime.mjs'

test('Lite preserves the shared host and control IDs but holds optional models and lens controls',async()=>{
  const html = await buildRainwardLite([{name:'Control </script> & more'}])
  assert.ok(Buffer.byteLength(html) < 1_200_000)
  assert.equal(html.match(/<\/script>/gi)?.length,1)
  assert.doesNotMatch(html,/<script\b[^>]*\bsrc=|GLTFLoader|moon-rock-01|\/\*LAB\*\/|data:image\//i)
  const markup = html.split('<script>')[0]
  assert.match(markup,/<h1>Rainward Lite<\/h1>/)
  assert.match(markup,/id="rich" hidden disabled/)
  const visible = markup.replace(/<fieldset hidden disabled>[\s\S]*?<\/fieldset>/,'')
  assert.doesNotMatch(visible,/Material maps|Carved timber|Stone detail|Baked occlusion/)
  assert.match(visible,/Hinge detail/)
  assert.match(visible,/GM atlas/)
  for(const id of ['country','aerial','entrance','world','season','mile','leaf','cross','block',
    'flood','avoid','distance','send','still','black','audience','restore','atlas']) {
    assert.match(visible,new RegExp('id="?'+id+'\\b'))
  }
  const ids = [...markup.matchAll(/\bid="?([\w-]+)/g)].map(m=>m[1])
  assert.equal(new Set(ids).size,ids.length)
})

test('Lite draws directly, observes context loss and never stages an optional model',async()=>{
  let lost=false, target=null
  const draws=[]
  const camera={}, scene={}
  const optics=createStudyOptics({getContext:()=>({isContextLost:()=>lost}),
    getRenderTarget:()=>target,render:(...args)=>draws.push(args)},scene,camera)
  assert.equal(optics.render({materials:true,environment:'auto'}).finish.mode,'direct')
  lost=true
  optics.render()
  lost=false
  target={}
  optics.render()
  target=null
  optics.render()
  optics.dispose()
  optics.render()
  assert.deepEqual(draws,[[scene,camera],[scene,camera]])
  assert.equal(assessPorchSurvey().eligible,false)
  await assert.rejects(createPorchKit().place(),/unavailable/)
})
