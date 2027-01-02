import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene } from 'three'
import { ashbell, dry } from '../examples/settlements.mjs'
import { open, route, validate } from '../engine/settlements/model.mjs'
import { freeWalk } from '../engine/settlements/detail-walk.mjs'
import { detailDoors } from '../engine/settlements/detail-walk-doors.mjs'
import { roomLayout, frame } from '../engine/settlements/detail-walk-layout.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, a+' differs from '+b)
const port=open(readFileSync(new URL('../examples/port-settlement.json',import.meta.url),'utf8'))
function inn(angle=30,w=7.3152,d=10.9728) {
  const site={id:'inn',name:'Green Oak',x:8,z:1,y:0,w,d,angle,floors:2,
    roof:'slate',culture:'elven',doors:['entry']}
  const phi=angle*Math.PI/180
  const offset=(x,z)=>[x*Math.cos(phi)-z*Math.sin(phi),z*Math.cos(phi)+x*Math.sin(phi)]
  const point=(x,z)=>{
    const [u,v]=offset(x,z)
    return {x:site.x+u,z:site.z+v,y:0}
  }
  const world=validate({version:1,name:'Test village',id:'village',
    bounds:{west:-30,east:30,north:-30,south:30},land:[{x:0,y:0,z:0,w:60,d:60}],
    water:[],sites:[site],nodes:[{id:'start',name:'Lane',...point(0,d/2+2)},
      {id:'entry',name:'Door',...point(0,d/2)},{id:'inside',name:'Hearth',...point(0,0)}],
    edges:[{id:'in',kind:'street',a:'start',b:'entry',width:2},
      {id:'through',kind:'room',a:'entry',b:'inside',width:2}],
    start:'start',targets:['inside']})
  return {world,offset,point,site}
}

test('door collision, close protection and mesh follow a separate visit on a rotated building',()=>{
  const {world,offset,site}=inn(),original=structuredClone(world)
  const walker=freeWalk(world)
  const scene=new Scene(),sync=detailDoors(scene,world)
  const door=scene.getObjectByName('Door entry')
  const left=door.children[0]
  sync(walker.read().open)
  close(left.position.x,-.5)
  close(door.position.x,world.nodes[1].x)
  const hit=walker.move(...offset(0,-14))
  assert.equal(hit.blocked,true)
  const local=frame(site)(hit.x,hit.z)
  assert.ok(local.z>site.d/2)
  assert.equal(hit.door,'entry')
  const open=walker.toggle()
  sync(open.open)
  close(left.position.x,-1.53)
  open.open.length=0
  assert.deepEqual(walker.read().open,['entry'])
  walker.move(...offset(-local.x,site.d/2-local.z))
  assert.equal(walker.toggle().blocked,true)
  assert.equal(walker.move(...offset(0,-1.2)).site,'inn')
  assert.deepEqual(walker.toggle().open,[])
  assert.equal(walker.move(...offset(0,5)).blocked,true)
  assert.deepEqual(world,original)
  assert.deepEqual(freeWalk(world).read().open,[])
  sync()
  close(left.position.x,-1.53)
})

test('two layouts share a reversible eighteen-tread staircase with a guarded landing',()=>{
  for(const args of [[30,7.3152,10.9728],[0,16.76,8.53]]) {
    const {world,point,offset,site}=inn(...args)
    const {stair}=roomLayout(site,world.nodes)
    const walk=freeWalk(world,{start:point(stair.x,stair.d/2+.5)})
    const halfTread=stair.d/stair.steps/2
    let p=walk.move(...offset(0,-.5+halfTread))
    const heights=new Set()
    for(let k=0;k<stair.steps;k++){
      p=walk.move(...offset(0,-stair.d/stair.steps))
      assert.equal(p.blocked,false)
      heights.add(p.y)
    }
    assert.equal(heights.size,stair.steps)
    p=walk.move(...offset(0,-.6-halfTread))
    close(p.y,3.35)
    assert.equal(p.level,1)
    assert.equal(walk.move(...offset(-stair.x,0)).blocked,false)
    assert.equal(walk.move(...offset(0,stair.d/2+.6)).blocked,false)
    const rail=walk.move(...offset(stair.x,0))
    assert.equal(rail.blocked,true)
    close(rail.y,3.35)
    const back=freeWalk(world,{start:{...point(stair.x,-stair.d/2-.6),y:3.35}})
    const descended=back.move(...offset(0,stair.d+1.2))
    assert.equal(descended.blocked,false)
    close(descended.y,0)
    assert.equal(descended.level,0)
  }
})

test('caps on steps, rotated solids, no wading, walls and furniture reject invalid movement',()=>{
  const {world,point,site}=inn(0)
  const walker=freeWalk(world,{obstacles:[{x:-6,z:10,w:2,d:1,angle:27}],start:{x:-6,y:0,z:20}})
  assert.ok(walker.move(0,-32).z>10)
  assert.ok(walker.move(0,90).z<30)
  assert.throws(()=>walker.move(300,0))
  assert.throws(()=>walker.move(NaN,0))
  assert.throws(()=>freeWalk(world,{start:point(-site.w*.28,site.d*.24)}),/Blocked/)
  assert.throws(()=>freeWalk(world,{start:point(0,site.d/2)}),/Blocked/)
  assert.throws(()=>freeWalk(world,{open:['invented']}),/Unknown/)
  assert.throws(()=>freeWalk(world,{closed:['invented']}),/Unknown/)
  assert.throws(()=>freeWalk(world,{obstacles:[{x:1,z:2,w:NaN,d:2}]}),/Invalid/)
  assert.equal(freeWalk(world,{start:point(0,0)}).toggle().blocked,true)
  world.water=[{x:-5,y:0,z:-30,width:4},{x:-5,y:0,z:30,width:4}]
  assert.ok(freeWalk(world,{start:{x:-15,y:0,z:0}}).move(50,0).x<-7)
  world.land.push({x:-16,y:2,z:-8,w:6,d:6})
  assert.ok(freeWalk(world,{start:{x:-16,y:0,z:-15}}).move(0,20).z<-11)
})

test('walk port, valley and dry town paths including bridges, outdoor stairs and rooms',()=>{
  for(const [world,target] of [[port,'inside'],[ashbell(),'hall'],[dry(),'tower']]){
    const path=route(world,target)
    const walk=freeWalk(world,{open:world.sites.flatMap(s=>s.doors)})
    for(const next of path.slice(1)){
      const p=walk.read(),q=walk.move(next.x-p.x,next.z-p.z)
      assert.equal(q.blocked,false,world.name+' near '+next.id+' '+JSON.stringify(q))
      close(q.x,next.x)
      close(q.z,next.z)
      close(q.y,next.y)
    }
  }
  const closed=freeWalk(port,{closed:['span'],start:port.nodes.find(n=>n.id==='west')})
  assert.ok(closed.move(35,0).x < -6)
})
