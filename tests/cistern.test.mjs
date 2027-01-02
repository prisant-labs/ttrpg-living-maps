import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {angledHall} from '../examples/angled-hall.mjs'
import {createLandscape} from '../engine/settlements/landscape-model.mjs'
import {weatherFront} from '../engine/settlements/weather-front.mjs'
import {cistern,caskBudget} from '../engine/settlements/cistern.mjs'

const chalk=JSON.parse(readFileSync(new URL('../examples/trindle-chalk.json',import.meta.url)))
const valley=angledHall()
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)

test('a cask keeps only the remaining free capacity and the bypass discharges everything',()=>{
  const litre=28.316846592
  for(const rate of [0,.02,.5,1]){
    const input=.672*litre*rate,capacity=.32*litre
    for(const bypass of [false,true]){
      const {stored,outflow}=caskBudget(input,capacity,bypass)
      close(stored,bypass?0:Math.min(input,capacity))
      close(outflow,input-stored)
    }
  }
  for(const args of [[NaN,1],[1,-3],[-1,2],[0,0],[0,Infinity],[1,2,'false']])
    assert.throws(()=>caskBudget(...args))
})

for(const [world,id,outlet] of [[valley,'guild','channel'],[chalk,'skyloom','basin']]){
 test(world.name+' · seek, redirect and bypass without changing the survey',()=>{
  const land=createLandscape(world,{enabled:true,rain:true})
  const before=JSON.stringify([land.drains,land.closed,world])
  const d=land.drains.find(d=>d.site===id)
  const b=cistern(world,land,id)
  assert.equal(b.outlet,outlet)
  assert.equal(b.path.length,d.path.length)
  assert.equal(b.stored,200)
  close(b.input,d.input*1000)
  assert.equal(b.fill,1)
  for(const alternate of [true,false]){
    for(const bypass of [true,false]){
      for(const progress of [1,0,.02,.8]){
        const r=cistern(world,land,id,{progress,alternate,bypass})
        assert.ok(r)
        close(r.input,b.input*progress)
        close(r.stored,bypass?0:Math.min(200,r.input))
        close(r.delivered+r.retained+r.stored,r.input)
        close(r.outflow,r.input-r.stored)
        if(alternate)assert.notDeepEqual(r.origin,b.origin)
        assert.equal(r.origin.x,r.cask.x)
        assert.equal(r.origin.z,r.cask.z)
        assert.deepEqual(r.path.at(-1),r.endpoint)
        assert.ok(r.path.every((p,i)=>!i||p.y<=r.path[i-1].y+1e-9))
      }
    }
  }
  assert.deepEqual(cistern(world,land,id),b)
  assert.equal(JSON.stringify([land.drains,land.closed,world]),before)
 })
}

test('storm catchment follows the selected roof and goes dry at both ends',()=>{
 const land=createLandscape(valley,{enabled:true,wind:{x:.84,z:.52}})
 for(const front of [0,.5,.625,.75,1]){
   const r=cistern(valley,land,'guild',{front})
   const d=weatherFront(valley,land,front).display.drains.find(d=>d.site==='guild')
   close(r.input,d.input*1000)
   if(!front||front===1)assert.equal(r.input,0)
 }
 assert.equal(cistern(chalk,createLandscape(chalk,{enabled:true}),'skyloom').input,0)
})

test('stale, altered and malformed inputs cannot authorize a budget',()=>{
 const land=createLandscape(chalk,{enabled:true,rain:true})
 const shifted=structuredClone(chalk)
 shifted.sites.find(s=>s.id==='skyloom').roof='slate'
 assert.throws(()=>cistern(shifted,land,'skyloom'))
 assert.throws(()=>cistern(chalk,null,'skyloom'))
 assert.throws(()=>cistern(chalk,land,'missing'))
 for(const options of [{capacity:null},{bypass:0},{alternate:null},{progress:Infinity},{progress:-.1},{progress:1.1},{extra:true}])
   assert.throws(()=>cistern(chalk,land,'skyloom',options))
 const drain=land.drains.find(d=>d.site==='skyloom')
 drain.input++
 assert.throws(()=>cistern(chalk,land,'skyloom'))
 drain.input-=1
 drain.path[0].x++
 assert.throws(()=>cistern(chalk,land,'skyloom'))
})
