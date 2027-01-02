import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {angledHall} from '../examples/angled-hall.mjs'
import {createLandscape} from '../engine/settlements/landscape.mjs'
import {weatherFront} from '../engine/settlements/weather-front.mjs'
import {valley} from '../studio/crossing/valley.mjs'
import {viewport} from '../engine/settlements/chart.mjs'

const world=angledHall()
const dry=JSON.parse(readFileSync('examples/trindle-chalk.json'))
const base=createLandscape(world,{enabled:true})
const seek=p=>weatherFront(world,base,p)

test('seek between banks in either direction, pause and reconstruct a midpoint',()=>{
  const snapshot=JSON.stringify(world)
  const points=[45,180,315].map(x=>[x,130,50])
  const read=p=>{
    const f=seek(p)
    return points.map(a=>f.sample(...a))
  }
  const coarse=[0,.25,.5,.75,1].map(read)
  assert.deepEqual(coarse.map(row=>row.map(q=>Math.round(q.rain))),
    [[0,0,0],[1,0,0],[0,1,0],[0,0,1],[0,0,0]])
  const fine=Array.from({length:9},(_,i)=>read(1-i/8))
  assert.deepEqual(fine.filter((_,i)=>!(i%2)).reverse(),coarse)
  assert.ok(coarse[2][1].wind.x>coarse[2][0].wind.x)
  assert.ok(coarse[2][1].brightness<coarse[2][0].brightness)
  const restored=seek(JSON.parse(JSON.stringify(.5)))
  assert.equal(restored.seconds,15)
  assert.deepEqual(restored.marks,seek(.5).marks)
  const reverse=createLandscape(world,{enabled:true,wind:{x:-1,z:0}})
  const gust=weatherFront(world,reverse,.25).sample(...points[2])
  assert.ok(gust.wind.x<0&&gust.rain>.99)
  assert.equal(JSON.stringify(world),snapshot)
})

test('turned eave shelters at 46 cm, not 48 cm, and exposes the roof above',()=>{
  const s=world.sites.find(s=>s.id==='guild'),a=s.angle*Math.PI/180
  const f=seek(.72)
  const point=(d,y)=>f.sample(s.x+(s.w/2+d)*Math.cos(a),s.z+(s.w/2+d)*Math.sin(a),y)
  for(let i=0;i<300;i++){
    const y=s.y+i/100
    const under=point(.46,y)
    assert.equal(under.rain,0)
    assert.equal(under.wind.x,0)
    assert.ok(point(.48,y).rain>.99)
  }
  assert.ok(point(.46,s.y+s.floors*3.35+.01).rain>.99)
  assert.ok(f.marks.length>0)
  for(const {x,z,y,u,v,drop} of f.marks)for(let j=0;j<=10;j++)
    assert.equal(base.sheltered(x-u*j/10,z-v*j/10,y+drop*j/10),false)
  assert.ok(f.display.drains.some(d=>d.input>0))
  assert.ok(f.display.drains.some(d=>!d.input))
  for(const d of f.display.drains)assert.equal(d.input,d.retained+d.delivered)
})

test('edited shelter requires a matched landscape and malformed seeks preserve current runoff',()=>{
  const changed=structuredClone(world)
  const house=changed.sites.find(s=>!s.doors.length&&s.x>110)
  const probe=[house.x+house.w/2,house.z,house.y+1]
  house.w-=2
  assert.throws(()=>weatherFront(changed,base,.5),/survey/)
  const fresh=weatherFront(changed,createLandscape(changed,{enabled:true}),.5)
  assert.ok(seek(.5).sample(...probe).sheltered)
  assert.ok(fresh.sample(...probe).rain>0)
  const before=structuredClone(base.drains)
  for(const bad of [null,false,true,NaN,Infinity,-Infinity,-.01,1.01,{},[],'.5'])assert.throws(()=>seek(bad))
  assert.throws(()=>fresh.sample(NaN,0,0))
  assert.deepEqual(base.drains,before)
  assert.equal(seek(),null)
  assert.equal(weatherFront(dry,createLandscape(dry,{enabled:true}),.5),null)
})

test('plan and relief use the same strokes and the flood closure survives a seek',t=>{
  const strokes=[]
  let path
  const ctx=new Proxy({
    beginPath(){path=[]},moveTo(x,y){path.push(x,y)},lineTo(x,y){path.push(x,y)},
    stroke(){if(this.strokeStyle==='#d8f6ff')strokes.push(path)}
  },{get:(o,k)=>o[k]??(()=>{})})
  const canvas={width:900,height:720,getContext:()=>ctx}
  globalThis.document={createElement:()=>canvas}
  t.after(()=>{delete globalThis.document})
  const region=valley(world,'hall',canvas,{season:'summer',rain:true,tide:4,front:.5})
  t.after(()=>region.dispose())
  assert.ok(region.route.closed.includes('low'))
  const {X,Z}=viewport(world.bounds,900,720,1,{x:0,z:0})
  const {marks}=region.front
  assert.ok(marks.length>100)
  assert.deepEqual(strokes.slice(0,marks.length),marks.map(({x,z,u,v})=>[X(x-u),Z(z-v),X(x),Z(z)]))
  region.draw({render(scene){
    const pos=scene.getObjectByName('Rain front').geometry.attributes.position.array
    assert.deepEqual(pos,new Float32Array(marks.flatMap(({x,y,z,u,v,drop})=>[x-u,y+drop,z-v,x,y,z])))
  }},1.25)
})
