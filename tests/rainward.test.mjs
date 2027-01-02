import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {angledHall} from '../examples/angled-hall.mjs'
import policies from '../scripts/eligibility/rainward.mjs'
import {assess} from '../scripts/eligibility.mjs'
import {porchFixture} from '../engine/settlements/porch/fit.mjs'
import {inspectRoute} from '../engine/settlements/clearance-route.mjs'
import {floorAtlas} from '../engine/settlements/route-atlas.mjs'
import {createLandscape} from '../engine/settlements/landscape.mjs'
const dry=JSON.parse(readFileSync('examples/trindle-chalk.json'))
const eligible=value=>assess(policies,JSON.stringify(value)).filter(x=>x.eligible).map(x=>x.id)
test('Private readers require real supporting data before suggesting review',()=>{
 for(const input of [null,{},'private',[],{world:dry}])assert.deepEqual(eligible(input),[])
 assert.ok(eligible(angledHall()).includes('rainward-water'))
 assert.ok(!eligible(dry).includes('rainward-water'))
 assert.ok(eligible(dry).includes('rainward-floors'))
 assert.deepEqual(eligible({survey:dry,doorId:'loomDoor',dimensions:porchFixture()}),['rainward-porch'])
 assert.deepEqual(eligible({survey:dry,doorId:'other',dimensions:porchFixture()}),[])
})
test('A physically held route never contributes marks, even with a navigable graph',()=>{
 const world=angledHall()
 const land=createLandscape(world,{enabled:true})
 const held=inspectRoute(world,'hall',{land})
 assert.equal(held.ok,false)
 const paper=floorAtlas(world,{target:'hall',hold:!held.ok})
 assert.equal(paper.links.some(e=>e.onRoute),false)
 const avoid=['low']
 const clear=inspectRoute(world,'hall',{land,avoid})
 assert.equal(clear.ok,true)
 const detour=floorAtlas(world,{target:'hall',avoid})
 assert.ok(detour.links.some(e=>e.onRoute))
 assert.ok(!detour.links.find(e=>e.id==='low').onRoute)
 assert.throws(()=>floorAtlas(world,{avoid:['unknown']}))
 assert.throws(()=>floorAtlas(world,{hold:'false'}))
})
test('The actual blocked entrance holds both routes and printed room links',()=>{
 const closed=dry.edges.filter(e=>e.kind==='room'&&[e.a,e.b].includes('loomDoor')).map(e=>e.id)
 assert.equal(closed.length,1)
 assert.equal(inspectRoute(dry,'loom',{closed}).ok,false)
 const paper=floorAtlas(dry,{closed,target:'loom'})
 assert.equal(paper.links.some(e=>e.onRoute),false)
})
test('High water and a blocked south door leave a real west entrance in Ashbell',()=>{
 const w=angledHall(),closed=['hall-south-hall']
 const land=createLandscape(w,{enabled:true,tide:4,season:'autumn',rain:true,seed:17})
 const detour=inspectRoute(w,'hall',{closed,land})
 assert.ok(detour.ok)
 assert.equal(detour.path.at(-2).id,'hall-west')
 const sheet=floorAtlas(w,{target:'hall',closed:detour.closed})
 assert.ok(sheet.links.find(e=>e.id===closed[0]).closed)
 assert.ok(!sheet.links.some(e=>e.closed&&e.onRoute))
})
