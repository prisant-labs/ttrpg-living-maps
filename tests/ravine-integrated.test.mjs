import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createEngine,readFile} from '../engine/ravine/survey.mjs'
import * as streets from '../engine/ravine/district/index.mjs'
import * as rooms from '../engine/ravine/rooms/index.mjs'

const game=createEngine(streets,rooms)
function traverse(w,points,y){
  const [[x,z],...rest]=points
  let p={x,y,z}
  assert.ok(game.valid(w,p))
  for(const [a,b] of rest){
    p=game.move(w,p,a-p.x,b-p.z)
    assert.ok(game.valid(w,p)&&Math.hypot(p.x-a,p.z-b)<1e-5,JSON.stringify({p,a,b}))
  }
  return p.y
}

test('the two public loops and the shop remain walkable after an edit and import',()=>{
  for(const profile of ['cut','shelf'])for(const style of ['gnomish','elven','human','dwarven']){
    const w=game.generate({profile,style,seed:'cut-05'})
    const pin=streets.pin(w.land,'kiln')
    const change=game.change(w,{pins:[pin],seed:'second',door:6},w.land.spots.bridge)
    const reopened=game.open(readFile(game.save(change.world)))
    const lot=d=>d.land.lots.find(t=>t.id==='kiln')
    assert.deepEqual(lot(reopened),lot(w))
    assert.equal(w.cfg.door,0)
    assert.equal(reopened.cfg.door,6)
    for(const path of [reopened.land.routes.stepFree,reopened.land.routes.loop,reopened.rooms.routes.shop,reopened.rooms.routes.trio]){
      const end=traverse(reopened,path,0)
      assert.equal(traverse(reopened,path.toReversed(),end),0)
    }
    assert.throws(()=>game.change(reopened,{sash:8},change.pose))
    assert.equal(reopened.cfg.sash,-8)
  }
})
test('close either occupied passage from either side, preserving floor and bearing',()=>{
  const w=game.generate()
  for(const [x,y,z,b] of [[-24,0,11,'weigh'],[24,10,-11,'pattern']]){
    const p={x,y,z,yaw:.4,pitch:.2}
    assert.ok(game.valid(w,p))
    for(const from of ['shop',b]){
      const action=game.change(w,{links:'none'},p,from)
      assert.ok(action.relocated)
      assert.ok(game.valid(action.world,action.pose))
      assert.equal(rooms.locate(action.world.rooms,action.pose).id,from)
      assert.equal(action.pose.y,y)
      assert.equal(action.pose.yaw,.4)
      assert.equal(action.pose.pitch,.2)
    }
    assert.throws(()=>game.change(w,{links:'none'},p))
  }
  const walker={x:24,y:0,z:-11}
  assert.ok(game.valid(w,walker))
  assert.equal(game.change(w,{links:'none'},walker).relocated,false)
})
test('changing the canopy keeps the survey of the street and pose at the bench',()=>{
  const w=game.generate()
  const p=w.rooms.spots.bench
  const covered=game.change(w,{awning:true},p)
  assert.deepEqual(covered.pose,p)
  assert.deepEqual(covered.world.land,w.land)
  assert.equal(covered.world.cfg.awning,true)
  const data=readFile(game.save(covered.world))
  data.survey.rooms.spots.bench.x+=1
  assert.throws(()=>game.open(data))
  assert.ok(game.valid(w,p))
})
