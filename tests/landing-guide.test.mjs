import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {roomLayout} from '../engine/settlements/detail-walk-layout.mjs'
import {landingGuide} from '../engine/settlements/landing-guide.mjs'
import {angledHall} from '../examples/angled-hall.mjs'
for(const [world,id] of [[angledHall(),'guild'],[JSON.parse(readFileSync('examples/trindle-chalk.json')),'skyloom']]){
 test(world.name+' · the stair rehearsal clears the floor furniture and reverses',()=>{
  const site=world.sites.find(s=>s.id===id),layout=roomLayout(site,world.nodes)
  const g=landingGuide(site,layout)
  for(let i=0;i<=1000;i++){
   const {x,y,z}=g.sample(i/1000)
   assert.ok(Math.abs(x)+.29<site.w/2 && z-.29> -site.d && z+.29< -2)
   if(y>0&&y<3.35)assert.ok(Math.abs(x-layout.stair.x)+.29<layout.stair.w/2)
   for(const q of layout.furniture)assert.ok(Math.abs(x-q.x)>.29+q.w/2||Math.abs(z+site.d/2-q.z)>.29+q.d/2)
  }
  assert.equal(g.sample(1).floor,'Landing')
  assert.equal(g.sample(0).z,-4)
  assert.throws(()=>g.sample(NaN))
  assert.throws(()=>landingGuide({...site,d:9},layout))
 })
}
