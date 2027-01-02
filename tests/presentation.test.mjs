import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,rmSync,mkdirSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {checkEdition,edition,features} from '../engine/presentation/contract.mjs'
import {relight,sceneClock} from '../engine/presentation/scene.mjs'
import {verify,upgrade} from '../scripts/presentation.mjs'

const map=id=>({id,version:edition,features,view:'scene',profile:'outdoor',sheets:[{key:id,title:'Survey'}]})
test('An edition must cover the original inventory and all required gestures',()=>{
  const a=map('hall'), b=map('lane')
  checkEdition([a,b],['hall','lane'])
  for (const bad of [{features:features.slice(1)},{version:'old'},{sheets:[]},{profile:'bad'},{view:'no'}])
    assert.throws(()=>checkEdition([a,{...b,...bad}],['hall','lane']))
  assert.throws(()=>checkEdition([a,a],['hall','lane']))
  assert.throws(()=>checkEdition([a],['hall','lane']))
})
test('A failed scene draw restores native lighting and an active walk cannot be overwritten',()=>{
  const lamp={isLight:true,isPointLight:true,intensity:7}
  const scene={traverseVisible:fn=>fn(lamp)}
  const frame={weather:'fire',time:2}
  assert.throws(()=>relight(scene,frame,()=>{assert.notEqual(lamp.intensity,7);throw Error('failed')}),/failed/)
  assert.equal(lamp.intensity,7)
  const surface={isConnected:true}
  const clock=sceneClock(()=>{})
  clock.capture({domElement:surface, getContext:()=>({isContextLost:()=>false}),render:()=>{}},scene,{})
  clock.step(frame,surface,true)
  assert.equal(clock.frames,0)
  clock.step(frame,surface,false)
  assert.equal(clock.frames,1)
})
test('Rebuild into a new copy only and reject broken startup or changed dependencies',()=>{
  const dir=mkdtempSync(join(tmpdir(),'presentation-'))
  const root=join(dir,'old'),copy=join(dir,'copy')
  const hash=s=>createHash('sha256').update(s).digest('hex')
  const write=(f,s)=>{writeFileSync(join(root,f),s);return hash(s)}
  try{
    mkdirSync(join(root,'hall'),{recursive:true})
    const scripts=['../presentation.js','player-art.js','../start.js','local.js','../viewer.js']
    const html='<html data-map="hall">'+scripts.map(f=>'<script src="'+f+'"></script>').join('')
    const entry={url:'hall/index.html',sha256:write('hall/index.html',html)}
    write('inventory.json',JSON.stringify([entry]))
    const assets=Object.fromEntries(['viewer.js','start.js','light.js','field.js','state.js','hall/local.js'].map(f=>[f,write(f,'// local')]))
    const meta={engine:write('presentation.js','v1'),assets,maps:[{...map('hall'),art:write('hall/player-art.js','// art')}]}
    write('presentation.json',JSON.stringify(meta))
    assert.equal(upgrade(root,copy,'v2'),1)
    assert.equal(readFileSync(join(root,'presentation.js'),'utf8'),'v1')
    assert.throws(()=>upgrade(root,copy,'v3'))
    assert.throws(()=>verify(root,'v2'))
    for (const path of ['viewer.js','start.js','hall/local.js']) {
      write(path,'')
      assert.throws(()=>verify(root,'v1'))
      write(path,'// local')
    }
    entry.sha256=write('hall/index.html',html.replace('../start.js','../light.js'))
    write('inventory.json',JSON.stringify([entry]))
    assert.throws(()=>verify(root,'v1'),/Missing/)
  }finally{rmSync(dir,{recursive:true,force:true})}
})
