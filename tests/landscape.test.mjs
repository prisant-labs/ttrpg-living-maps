import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ashbell,dry} from '../examples/settlements.mjs'
import {route,save} from '../engine/settlements/model.mjs'
import {freeWalk} from '../engine/settlements/detail-walk.mjs'
import {seasonalVisit,surfaceBudget,bankHeight} from '../engine/settlements/landscape.mjs'
import {seasonalKit,seasonMarks} from '../engine/settlements/landscape-view.mjs'
import {waterStrips,wetRoad} from '../engine/settlements/water-strip.mjs'
import {compose} from '../engine/settlements/scene.mjs'
import {studyKit} from '../engine/settlements/detail-scene.mjs'
import {preview} from '../engine/settlements/detail-edition.mjs'

const read=name=>JSON.parse(readFileSync(new URL('../examples/'+name+'.json',import.meta.url)))
const close=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' and '+b)
const valley=ashbell(),port=read('port-settlement'),chalk=read('trindle-chalk')

test('a broad harbor does not put ice or a closure fourteen metres inland',()=>{
  const quay=port.nodes.find(n=>n.id==='foot')
  const frost=seasonalVisit(port,{season:'frost'})
  assert(!frost.at(quay.x,quay.z).ice)
  assert(frost.at(0,quay.z).ice)
  assert(frost.at(quay.x,26).ice)
  const flood=seasonalVisit(port,{season:'flood'})
  assert.deepEqual(flood.closed,['span'])
  close(flood.rise,3.1)
  assert.deepEqual(flood.path('west'),route(port,'west'))
  assert.deepEqual(flood.path('inside'),[])
  close(freeWalk(flood.world,{start:quay,closed:flood.closed}).read().y,quay.y)
  assert.deepEqual(seasonalVisit(port).path('inside'),route(port,'inside'))
})

test('wet roads use the whole segment, exact ends, standing radius and interpolated stage',()=>{
  const [strip]=waterStrips([{x:0,z:0,y:2,width:2},{x:0,z:10,y:0,width:4}])
  const wet=(a,b)=>wetRoad({a,b},strip,0,.29,0)
  const cross=(z,y)=>wet({x:-5,z,y},{x:5,z,y})
  assert(cross(-.28,2))
  assert(!cross(-.30,2))
  assert(cross(10.28,0))
  assert(!cross(10.30,0))
  assert(cross(5,1))
  assert(!cross(5,1.01))
  assert(!wet({x:1.26,z:-.26,y:0},{x:2,z:-.26,y:0}))
  assert(wet({x:1.19,z:-.19,y:0},{x:2,z:-.19,y:0}))
  assert(!wet({x:-7,z:5,y:0},{x:7,z:5,y:3}))
  assert(wet({x:-7,z:5,y:0},{x:7,z:5,y:2}))
})

test('a flood closes the low crossing, retains its high alternative and can isolate a port',()=>{
  const before=save(valley), old=route(valley,'mill')
  const v=seasonalVisit(valley,{season:'flood'})
  assert.deepEqual(v.closed,['low'])
  assert(v.path('mill').some(n=>n.id==='high-west'))
  assert(!v.path('mill').some(n=>n.id==='low-east'))
  assert.deepEqual(route(v.world,'mill',v.closed),v.path('mill'))
  const low=valley.nodes.find(n=>n.id==='low-west')
  assert.throws(()=>freeWalk(v.world,{start:low,closed:v.closed}))
  const p=seasonalVisit(port,{season:'flood'})
  assert(p.closed.includes('span'))
  assert.deepEqual(p.path('inside'),[])
  assert.match(p.summary,/closed/)
  assert.equal(save(valley),before)
  assert.deepEqual(seasonalVisit(valley).path('mill'),old)
})

test('dry surveys gain no waterways, ice grants no access, wrong inputs fail closed',()=>{
  for(const world of [dry(),chalk]){
    for(const season of ['frost','thaw','flood']){
      const v=seasonalVisit(world,{season})
      assert.equal(v.rise,0)
      assert.deepEqual(v.world,world)
      assert.deepEqual(v.path(),route(world,world.targets[0]))
      assert.deepEqual(v.banks,[])
      assert.equal(v.at(0,0).ice,false)
    }
  }
  const v=seasonalVisit(port,{season:'frost'})
  assert(v.at(0,0).ice)
  assert.throws(()=>freeWalk(v.world,{start:{x:0,y:0,z:0},closed:v.closed}))
  assert.throws(()=>v.at(Infinity,2))
  assert.throws(()=>seasonalVisit(port,{season:'rainbow'}))
  assert.throws(()=>seasonalVisit({...port,version:2}))
})

test('rotated roof shelter, directional grade, storage and runoff share the source frame',()=>{
  const v=seasonalVisit(chalk,{season:'thaw'})
  const site=chalk.sites.find(s=>s.angle&&s.w!==s.d)
  assert(site)
  const radians=site.angle*Math.PI/180
  const testPoint=d=>v.at(site.x+d*Math.cos(radians),site.z+d*Math.sin(radians))
  assert.equal(testPoint(site.w/2-.02).budget.cover,16)
  assert.equal(testPoint(site.w/2+.02).budget.cover,0)
  for(const season of ['dry','flood','thaw','frost'])for(const roof of [true,false]){
    const b=surfaceBudget(season,roof,.02)
    close(b.input,b.stored+b.absorbed+b.runoff+b.cover)
    if(roof)assert.equal(b.runoff,0)
  }
  assert.throws(()=>surfaceBudget('frost',false,-1))
  const a=seasonalVisit(valley,{season:'frost'}),b=seasonalVisit(valley,{season:'thaw'})
  assert(a.tufts.length>0)
  assert.deepEqual(a.tufts,seasonalVisit(valley,{season:'frost'}).tufts)
  assert(b.at(0,0).budget.stored<a.at(0,0).budget.stored)
  assert(b.banks.length>1)
  for(const bank of b.banks){
    const {x,z,dx,dz}=bank,tile=b.world.land.find(t=>t.x===x&&t.z===z)
    assert(b.grade(tile,x+dx*.5,z+dz*.5)<b.grade(tile,x,z))
    close(b.at(x,z).soil,bankHeight(bank,x,z))
    assert(b.at(x,z).budget.runoff>surfaceBudget('thaw').runoff)
  }
})

test('bank mesh vertices agree with walking elevations and the plan marks the water',()=>{
  const v=seasonalVisit(valley,{season:'flood'})
  const kit=studyKit(preview(v.world),'buildings')
  assert.equal(seasonalKit(kit,null),kit)
  const trial=seasonalKit(kit,v)
  assert.throws(()=>trial.dress({},valley),/visit/)
  const view=compose(v.world,trial)
  try{
    const bank=view.scene.getObjectByName('stream bank')
    const pos=bank.geometry.attributes.position
    for(let i=0;i<v.banks.length;i++){
      for(let j=0;j<4;j++){
        const k=i*20+j
        close(pos.getY(k),bankHeight(v.banks[i],pos.getX(k),pos.getZ(k)))
      }
    }
    view.aim({closed:v.closed},1.5)
    assert(view.scene.getObjectByName('Closure low').visible)
    assert(!view.scene.getObjectByName('Closure high').visible)
  }finally{view.dispose()}
  let marks=0
  const ctx=new Proxy({},{get:(_,k)=>()=>{if(k==='stroke')marks++}})
  seasonMarks(ctx,v,x=>x,z=>z,1)
  assert(marks>0)
})
