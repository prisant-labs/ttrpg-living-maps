import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {liftRides} from '../examples/lift-rides.mjs'
import {ashbell} from '../examples/settlements.mjs'
import {validate} from '../engine/settlements/model.mjs'
import {sample,length} from '../engine/settlements/walk.mjs'
import {moveLift,heightOf,deck} from '../engine/geography/transit.mjs'
import {machinery} from '../engine/rendering-3d/transit.mjs'

const low={x:5,y:-2,z:3}, high={...low,y:10}
const rail=[low,high], ride={vertical:true,yaw:-.7}

test('vertical sampling holds heading through ascent, reversal and descent',()=>{
  assert.deepEqual(sample(rail,-1,ride),{...low,yaw:-.7})
  assert.deepEqual(sample(rail,6,ride),{...low,y:4,yaw:-.7})
  assert.deepEqual(sample(rail,50,ride),{...high,yaw:-.7})
  assert.deepEqual(sample(rail.toReversed(),3,ride),{...low,y:7,yaw:-.7})
  assert.equal(sample(rail,3,{vertical:true}).yaw,0)
  const trip=[{...low,x:1},low,high,low,{...low,z:0}]
  assert.equal(length(trip),31)
  for(const d of [0,4,12,16,24,27.999]) assert.equal(sample(trip,d,ride).yaw,Math.PI/2)
  assert.deepEqual(sample(trip,28,ride),{...low,yaw:0})
})

test('vertical travel requires opt-in, valid support points and an explicit host',()=>{
  assert.throws(()=>sample(rail,1),/horizontal/)
  assert.throws(()=>sample(rail,1,{vertical:'yes'}),/horizontal/)
  assert.throws(()=>sample(rail,1,{vertical:true,yaw:Infinity}),RangeError)
  for(const end of [high,undefined,{...high,x:'5'},{...high,z:NaN},{...high,y:Infinity}])
    assert.throws(()=>sample([...rail,end],1,ride),RangeError)
  const world=ashbell()
  const [a,b]=world.nodes
  Object.assign(b,{x:a.x,z:a.z,y:a.y+10})
  world.edges.unshift({id:'shaft',a:a.id,b:b.id,width:2,kind:'stair'})
  assert.throws(()=>validate(world),/route link/)
})

for(const {world,lift,rider} of liftRides()){
  test(world.kind+' cage, passenger and deck agree during closures and reversal',()=>{
    const before=JSON.stringify(world)
    const group=new Group()
    const update=machinery(world,{},group)
    const {x,z,low}=lift
    let p=rider
    function check(fraction){
      update()
      assert.equal(heightOf(world),fraction)
      const y=deck(world,x,z,p.eye)
      assert.ok(Math.abs(y-(low+(world.transit.top-low)*fraction))<1e-10)
      assert.deepEqual(p,{...rider,eye:y+5.5})
      assert.ok(group.children.some(m=>m.position.x===x&&m.position.z===z&&m.position.y===y))
    }
    try {
      check(0)
      for(const bad of [{...p,x:x+4.5,z:z+4.5},{...p,eye:p.eye+1},{...p,x:String(x)},{...p,yaw:NaN}])
        assert.equal(moveLift(world,bad,1),bad)
      check(0)
      for(const [fraction,stop,blocked=[]] of [[.4,'upper'],[.2,'upper',['upper']],[1],[.6,'lower'],[.8,'lower',['lower']],[0]]){
        p=moveLift(world,p,fraction,{blocked})
        check(fraction)
        if(stop){
          const end=stop==='upper'?1:0
          for(const next of [fraction,(fraction+end)/2,end]){
            assert.equal(moveLift(world,p,next,{blocked:[stop]}),p)
            check(fraction)
          }
          assert.equal(moveLift(world,rider,1),rider)
          assert.equal(moveLift(world,p,end,{blocked:['unknown']}),p)
          check(fraction)
        }
      }
      assert.equal(JSON.stringify(world),before)
    } finally {
      group.children.forEach(m=>{m.geometry.dispose();m.material.dispose()})
    }
  })
}
