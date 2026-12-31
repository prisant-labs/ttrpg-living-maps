import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createEngine, defaults, readFile, config } from '../engine/ravine/survey.mjs'
import { generate } from '../engine/generation/world.mjs'
import { saveMap, tide } from '../engine/geography/storm.mjs'

// A tiny street with an upper gallery. Point (4,0) can stand on two levels.
const streets = {
  generate: c=>({seed:c.seed, spots:{bridge:{x:-1,y:0,z:0}}, routes:{road:[[-1,0],[4,0]]}}),
  height: (_,x,z)=>x>=-2 && x<=8 && Math.abs(z)<=1 ? 0 : null
}
const interiors = {
  generate:c=>({links:c.links,door:c.door,spots:{loft:{x:2,y:10,z:0}}}),
  height: (d,x,z,y)=>y>8 && Math.abs(z)<1 && x>=2 && x<=6 && (x<3 || d.links==='both') ? 10 :
    x>6 && x<6.1 ? null : undefined,
  locate:(d,p)=>p.y===10?{id:p.x>=3?'high':'shop'}:null,
  recover:(old,next,p,from)=>from==='shop'?{...p,x:2.5}:null
}
const game=createEngine(streets,interiors)

test('a raised path never captures the street below and a wall stops the full step',()=>{
 const w=game.generate()
 const low=game.move(w,{x:0,y:0,z:0},9,0)
 assert.ok(low.x>5.7 && low.x<=6)
 assert.equal(low.y,0)
 assert.equal(game.move(w,{x:2,y:10,z:0},2,0).y,10)
 assert.equal(game.valid(w,{x:4,y:9,z:0}),false)
})
test('preview a return to the side of entry or decline when that side is unknown',()=>{
 const w=game.generate()
 const p={x:4,y:10,z:0,yaw:1,pitch:0}
 assert.throws(()=>game.change(w,{links:'none'},p,null))
 const action=game.change(w,{links:'none'},p,'shop')
 assert.equal(w.cfg.links,'both')
 assert.equal(action.pose.x,2.5)
 assert.equal(action.pose.y,10)
 assert.equal(action.pose.yaw,1)
 assert.equal(action.relocated,true)
 assert.equal(game.change(w,{seed:'fresh'},p,'shop').relocated,false)
})
test('save, reject tampered geography and reject invalid inputs before construction',()=>{
 const w=game.generate()
 const parsed=readFile(game.save(w))
 assert.deepEqual(game.open(parsed),w)
 parsed.survey.rooms.door=6
 assert.throws(()=>game.open(parsed))
 for (const patch of [{version:2},{wave:14},{seed:'(bad)'},{sash:-8,door:-6},{route:9},{links:'lost'},{shutter:1},{pins:[2]}]){
  assert.throws(()=>config({...defaults,...patch}))
 }
 assert.throws(()=>game.move(w,{x:0,y:0,z:0},Infinity,1))
 assert.throws(()=>readFile('[]'))
})
test('route legacy town and high tide to the previous viewer without rewriting',()=>{
 for(const wave of [5,6,7,8,9,10]){
  const old=saveMap(tide(generate('port','porter',{},wave),wave===10))
  const json=JSON.stringify(old)
  assert.equal(JSON.stringify(readFile(json).legacy),json)
 }
})
