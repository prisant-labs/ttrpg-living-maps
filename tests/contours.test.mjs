import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {angledHall} from '../examples/angled-hall.mjs'
import {createLandscape} from '../engine/settlements/landscape.mjs'
import {contours} from '../engine/settlements/contours.mjs'

const vale=angledHall()
const chalk=JSON.parse(readFileSync('examples/trindle-chalk.json'))
const read=world=>createLandscape(world,{enabled:true})
const wet=read(vale),dry=read(chalk)

for(const [world,land] of [[vale,wet],[chalk,dry]]){
  test(world.name+' contour strokes stay on surveyed terrain and off channel interiors',()=>{
    const snapshot=JSON.stringify([world,land])
    const strokes=contours(world,land)
    assert.ok(strokes.some(s=>s.major)&&strokes.some(s=>!s.major))
    assert.deepEqual(contours(world,land),strokes)
    assert.equal(JSON.stringify([world,land]),snapshot)
    const seen=new Set()
    for(const {a,b,major} of strokes){
      assert.ok(a.x!==b.x||a.z!==b.z)
      assert.ok(Number.isInteger(a.y)&&a.y===b.y)
      assert.equal(major,a.y%5===0)
      const key=[JSON.stringify(a),JSON.stringify(b)].sort().join('/')
      assert.ok(!seen.has(key))
      seen.add(key)
      for(const t of [.125,.5,.875]){
        const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
        const at=land.terrain.locate(x,z)
        assert.ok(at&&Math.abs(at.y-a.y)<1e-7)
        assert.equal(land.water.surface(x,z).water,null)
      }
    }
  })
}

test('a level edge shared by two falling faces is drawn once, with no apex or plateau diagonals',()=>{
  const land=read(chalk)
  const [a,b,c,d,e,f]=land.terrain.vertices
  Object.assign(a,{x:0,y:0,z:0})
  Object.assign(b,{x:2,y:0,z:0})
  Object.assign(c,{x:1,y:-2,z:1})
  Object.assign(d,{x:1,y:-2,z:-1})
  Object.assign(e,{x:2,y:-2,z:1})
  Object.assign(f,{x:1,y:0,z:1})
  land.terrain.faces=[[a,b,c],[b,a,d],[a,c,e],[a,b,f]]
  const strokes=contours(chalk,land)
  assert.equal(strokes.length,4)
  assert.deepEqual(strokes.filter(s=>s.major),[{a:{x:0,y:0,z:0},b:{x:2,y:0,z:0},major:true}])
  assert.ok(strokes.some(({a,b})=>a.y===-1&&a.z===.5&&b.z===.5&&Math.abs(a.x-b.x)===1))
})

test('reject foreign, missing, non-finite or excessive contour input before returning any strokes',()=>{
  for(const land of [null,{},dry,{...wet}])assert.throws(()=>contours(vale,land))
  assert.throws(()=>contours(undefined,{...wet}))
  for(const y of [NaN,Infinity,-Infinity,Number.MAX_VALUE,100000]){
    const land=read(chalk)
    land.terrain.faces[0][0].y=y
    assert.throws(()=>contours(chalk,land),/contour/i)
  }
})
