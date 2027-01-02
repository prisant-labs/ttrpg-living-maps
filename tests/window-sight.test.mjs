import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Ray,Vector3} from 'three'
import {angledHall} from '../examples/angled-hall.mjs'
import {openingState} from '../engine/settlements/opening.mjs'
import {windowSight} from '../engine/settlements/window-sight.mjs'

const worlds=[[angledHall(),'hall-south'],[JSON.parse(readFileSync('examples/trindle-chalk.json')),'loomDoor']]
const leaf=(fraction=1)=>openingState({width:2,height:2.45,open:fraction>0,blocked:false,fraction})
const almost=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} vs ${b}`)

// Independent CPU intersections with the doorway study's actual window,
// lattice, jamb, post and swinging board dimensions. No renderer needed.
function proveOpening(view,side,fraction) {
  const {from,to,pitch,yaw}=view
  const origin=new Vector3(from.x,from.y,from.z)
  const dir=new Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
  const ray=new Ray(origin,dir)
  const windowX=2.64*side
  const pane=ray.at(4/dir.z,new Vector3())
  assert.ok(Math.abs(pane.x-windowX)<.68 && pane.y>1.04 && pane.y<2.5)
  almost(ray.distanceToPoint(new Vector3(to.x,to.y,to.z)),0)
  assert.ok(to.z>1.5)
  function miss(x,y,z,w,h,d,axis=new Vector3(0,0,1),angle=0){
    const o=origin.clone().sub(new Vector3(x,y,z)).applyAxisAngle(axis,-angle)
    const v=dir.clone().applyAxisAngle(axis,-angle)
    const box=new Box3().setFromCenterAndSize(new Vector3(),new Vector3(w,h,d))
    assert.equal(new Ray(o,v).intersectBox(box,new Vector3()),null)
  }
  for(const dx of [-.7,0,.7])miss(windowX+dx,1.76,0,.085,1.58,.34)
  for(const dy of [1,1.78,2.5])miss(windowX,dy,0,1.54,.09,.36)
  for(const sign of [-1,1])miss(windowX,1.77,.02,.04,1.98,.04,undefined,sign*.736)
  miss(1.65*side,1.44,1.36,.17,2.88,.17)
  miss(3.58*side,1.75,0,.2,3.5,.43)
  const angle=fraction*Math.PI/2
  miss(-1+Math.cos(angle),1.225,-Math.sin(angle),2,2.45,.096,new Vector3(0,1,0),angle)
}

for(const [world,door] of worlds){
  test(world.name+' · both exterior views clear the leaf and the window lattice throughout the swing',()=>{
    const before=JSON.stringify(world)
    for(let frame=0;frame<=90;frame++){
      const fraction=frame/90,sight=windowSight(world,door,leaf(fraction))
      for(const turn of [-1,1]){
        const view=sight.sample(turn)
        assert.equal(view.clear,true)
        assert.equal(Math.sign(view.to.x),-turn)
        proveOpening(view,-turn,fraction)
      }
    }
    assert.equal(JSON.stringify(world),before)
  })
  test(world.name+' · a stationary camera turns both ways and returns exactly, including the same obstructions',()=>{
    const sight=windowSight(world,door,leaf())
    const center=sight.sample(0)
    assert.equal(center.yaw,Math.PI)
    assert.equal(center.pitch,-.057)
    assert.deepEqual(center.from,{x:0,y:1.54,z:-4})
    assert.equal(center.clear,false)
    const steps=Array.from({length:201},(_,i)=>sight.sample((i-100)/100))
    for(let i=200;i>=0;i--){
      const view=sight.sample((i-100)/100)
      assert.deepEqual(view,steps[i])
      assert.deepEqual(view.from,center.from)
      if(i)assert.ok(view.yaw<steps[i-1].yaw)
    }
    assert.deepEqual(center,sight.sample(0))
    assert.ok(center.to.z>0)
    assert.ok(windowSight(world,door,leaf(0)).sample(0).to.z<0)
    assert.ok(windowSight(world,door,leaf(.5)).sample(0).to.z<-.9)
    const mullion=Math.atan(2.64/4)/Math.abs(sight.sample(1).yaw-Math.PI)
    assert.ok(sight.sample(-mullion).to.z<0)
    assert.equal(sight.sample(-mullion).clear,false)
  })
}

test('unsupported openings, stale geometry and invalid turns are refused',()=>{
  const [world,id]=worlds[0]
  for(const door of [{...leaf(),width:2.6},{...leaf(),height:3},{...leaf(),fraction:-.1},{...leaf(),angle:0},null])
    assert.throws(()=>windowSight(world,id,door))
  assert.throws(()=>windowSight(world,'missing',leaf()))
  const moved=structuredClone(world)
  moved.nodes.find(n=>n.id===id).x+=.6
  assert.throws(()=>windowSight(moved,id,leaf()))
  const sight=windowSight(world,id,leaf())
  for(const t of [null,undefined,'1',NaN,Infinity,-1.01,1.1])assert.throws(()=>sight.sample(t))
})
