import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {angledHall} from '../examples/angled-hall.mjs'
import {stoneCourses} from '../engine/settlements/masonry.mjs'

const chalk=JSON.parse(readFileSync('examples/trindle-chalk.json','utf8'))
const fixtures=[[angledHall(),'hall-south'],[chalk,'loomDoor']]
for(const [world,id] of fixtures){
  test(world.name+' stone courses repeat, change shape with seed and leave survey untouched',()=>{
    const before=structuredClone(world)
    const a=stoneCourses(world,id,1)
    assert.deepEqual(a,stoneCourses(JSON.parse(JSON.stringify(world)),id,1))
    const b=stoneCourses(world,id,2)
    assert.notDeepEqual(a.map(v=>v.x),b.map(v=>v.x))
    assert.equal(new Set(a.map(v=>v.row)).size,10)
    assert.ok(new Set(a.map(v=>v.color)).size>4)
    assert.ok(a.some(v=>v.x<0)&&a.some(v=>v.x>0))
    assert.deepEqual(world,before)
  })

  test(world.name+' reserves the full opening, both windows, posts and mortar beds',()=>{
    const site=world.sites.find(s=>s.doors.includes(id))
    for(const seed of [0,1,2,19,73,0xffffffff]){
      const stones=stoneCourses(world,id,seed)
      for(const [i,a] of stones.entries()){
        const near=Math.abs(a.x)-a.w/2,far=Math.abs(a.x)+a.w/2
        assert.ok(near>=1.27&&far<=site.w/2)
        assert.ok(a.y-a.h/2>=0&&a.y+a.h/2<=3.24)
        assert.ok(a.w>.18&&a.h>.2&&a.d>0&&a.z-a.d/2>=.11&&a.z+a.d/2<.21)
        assert.ok(far<=3.415||near>=3.745)
        if(a.y+a.h/2>.955&&a.y-a.h/2<2.545)assert.ok(far<=1.87||near>=3.41)
        for(const b of stones.slice(i+1)){
          assert.ok(Math.abs(a.y-b.y)>=(a.h+b.h)/2+.01||
            Math.abs(a.x-b.x)>=(a.w+b.w)/2+.01)
        }
      }
    }
  })

  test(world.name+' adjacent courses offset their exposed vertical seams',()=>{
    const joints=new Map()
    for(const a of stoneCourses(world,id,7)){
      if(a.x<3.745)continue
      if(!joints.has(a.row))joints.set(a.row,[])
      joints.get(a.row).push(a.x+a.w/2)
    }
    assert.equal(joints.size,10)
    for(const [row,edges] of joints){
      if(!row)continue
      for(const x of edges.slice(0,-1))for(const y of joints.get(row-1).slice(0,-1))
        assert.ok(Math.abs(x-y)>.12)
    }
  })
}

test('the centered Rainward fixture rejects bad inputs and other facade orientations',()=>{
  const world=angledHall()
  for(const seed of [-1,4294967296,1.25,NaN,Infinity,null,undefined,'1'])
    assert.throws(()=>stoneCourses(world,'hall-south',seed))
  for(const door of ['hall-west','absent',null])assert.throws(()=>stoneCourses(world,door,0))
  const shifted=structuredClone(world)
  shifted.nodes.find(n=>n.id==='hall-south').x+=.1
  assert.throws(()=>stoneCourses(shifted,'hall-south',0))
})
