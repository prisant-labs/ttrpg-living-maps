import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {sockets,loadThreshold,changeKit,photographicLight,installThreshold} from '../engine/settlements/threshold.mjs'
import {floorPlate,drawPlate,destinationSite,underRoof} from '../engine/settlements/floor-atlas.mjs'
import {approach} from '../engine/settlements/detail-edition.mjs'
import {angledHall} from '../examples/angled-hall.mjs'
import {freeWalk} from '../engine/settlements/detail-walk.mjs'

const read=file=>readFileSync(new URL('../'+file,import.meta.url))
const kit=JSON.parse(read('assets/threshold/manifest.json'))
const frame=kit.frames.find(f=>f.width===2)
const bytes=Object.fromEntries([frame.high,frame.low,frame.eave].map(e=>[e.file,read('assets/threshold/'+e.file).toString('base64')]))
const input={...kit,frame,bytes}
const worlds=[angledHall(),JSON.parse(read('examples/trindle-chalk.json'))]
test('a room-to-room journey prints only the last interior. Shelter follows rotated walls',()=>{
  const w=angledHall()
  const hall=w.sites.find(s=>s.id==='guild')
  const a=hall.angle*Math.PI/180
  for(const [d,inside] of [[10,true],[11.01,false]])
    assert.equal(underRoof(w,{x:hall.x-d*Math.cos(a),z:hall.z-d*Math.sin(a)}),inside)
  w.start='hall';w.targets=['forge','grove']
  const plate=floorPlate(w,approach(w,'forge'))
  assert.equal(plate.site.id,'smith')
  assert.equal(plate.feet.length,2)
  assert.equal(destinationSite(w,approach(w,'grove')),undefined)
})

test('module roles and physical width are checked independently of a valid file digest',async()=>{
  const other=kit.frames.find(f=>f.width===.9)
  for(const change of [{high:other.high},{high:frame.eave},{high:frame.low},{eave:other.eave},{width:1.2},{height:2.2}]){
    await assert.rejects(loadThreshold({...input,frame:{...frame,...change}},'high'),/fit|mismatch/)
  }
  await assert.rejects(loadThreshold({...input,bytes:{}},'high'))
  await assert.rejects(loadThreshold({...input,up:'+Z'},'low'))
})
test('two rotated doorways share the model, floor sheet, opening and last safe pose',async()=>{
  for(const world of worlds){
    const original=structuredClone(world)
    const scene=new T.Scene(),kit=await loadThreshold(input,'high')
    const detach=installThreshold(scene,world,kit)
    const path=approach(world)
    const plate=floorPlate(world,path)
    const s=sockets(world).find(d=>d.id===plate.approach.id)
    const group=scene.getObjectByName('Surround '+s.id)
    assert.ok(plate.heading!==0&&drawPlate(plate).includes('1 m grid'))
    assert.equal(group.rotation.y,s.angle)
    assert.deepEqual(group.position.toArray(),[s.x,s.y,s.z])
    const dx=Math.sin(s.angle),dz=Math.cos(s.angle)
    const start={x:s.x+dx*.8,y:s.y,z:s.z+dz*.8}
    const walker=freeWalk(world,{start})
    const stop=walker.move(-dx,-dz)
    assert.ok(stop.blocked)
    assert.equal(walker.toggle().open[0],s.id)
    assert.equal(walker.move(-dx*1.25,-dz*1.25).site,plate.site.id)
    assert.equal(walker.move(dx*1.5,dz*1.5).site,null)
    assert.deepEqual(original,world)
    detach();kit.release()
    assert.equal(scene.children.length,0)
    assert.throws(()=>floorPlate(world,[]))
  }
})
test('superseded model loads never install or clear the next scene',async()=>{
  const log=[]
  const set=changeKit(v=>{if(v)log.push(v.name)},()=>log.push('failure'))
  let resolve
  const first=set(()=>new Promise(r=>{resolve=r}))
  await set(async()=>({name:'town',release:()=>log.push('release town')}))
  resolve({name:'late',release:()=>log.push('release late')})
  await first
  await set()
  assert.deepEqual(log,['town','release late','release town'])
})
test('calcite and modeled stone use the same gate. Photographs affect exterior reflection only',async()=>{
  for(const [prop,dir,entry] of [['scan','threshold-scan',JSON.parse(read('assets/threshold-scan/entry.json'))],['crafted','threshold',kit.stone]]){
    const data=read('assets/'+dir+'/stone.glb').toString('base64')
    const result=await loadThreshold({...input,[prop]:{entry,data}},'low',prop)
    assert.equal(result.root.children.length,3)
    result.release()
  }
  const pack=Object.fromEntries(['overcast_soil_puresky','venice_sunset','nor_gl','rough','diff'].map(k=>[k,read('assets/threshold-light/'+k+'.bin').toString('base64')]))
  const scene=new T.Scene()
  const light=photographicLight(scene,pack,{sky:true,iron:true})
  light.update({dusk:true});const evening=scene.environment
  light.update({dusk:false})
  assert.ok(evening&&scene.environment!==evening&&!scene.background)
  light.update({sheltered:true});assert.equal(scene.environment,null)
  light.release()
  assert.throws(()=>photographicLight(scene,{},{sky:true}))
})
