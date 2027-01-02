import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ashbell,dry} from '../examples/settlements.mjs'
import {route,validate} from '../engine/settlements/model.mjs'
import {standingWalk} from '../engine/settlements/clearance-walk.mjs'
import {routeClearance} from '../engine/settlements/clearance-route.mjs'
import {roomLayout} from '../engine/settlements/detail-walk-layout.mjs'

const standard={radius:.29,height:1.8}, large={radius:.41,height:2.1}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} differs from ${b}`)
const node=(id,x,z,y=0)=>({id,name:id,x,z,y})
const tile=(left,right,y=0)=>({x:(left+right)/2,y,z:0,w:right-left,d:30})
function field(){
  return validate({version:1,id:'field',name:'Field',
    bounds:{west:-15,east:15,north:-15,south:15},land:[tile(-15,15)],water:[],
    sites:[{id:'hut',name:null,x:10,z:10,w:4,d:4,y:0,floors:1,doors:[],roof:'clay',culture:'gnomish'}],
    nodes:[node('start',-8,0)],edges:[],start:'start',targets:[]})
}
function crossing(y=2.62,rise=0){
  const world=field()
  world.nodes.push(node('end',8,0),node('north',0,-7,y-rise),node('south',0,7,y+rise))
  world.edges.push({id:'street',a:'start',b:'end',kind:'street',width:2},
    {id:'deck',a:'north',b:'south',kind:'bridge',width:3})
  world.targets=['end']
  return validate(world)
}

test('sub-sample void and raised strip both stop at first contact and permit retreat',()=>{
  for(const body of [standard,large]){
    for(const land of [[tile(-15,.013),tile(.014,15)],
      [tile(-15,15),{x:.013,y:1,z:.04999,w:.1,d:.1}]]){
      const world=field()
      world.land=land
      const walk=standingWalk(world,{body})
      const p=walk.move(16,0)
      assert.equal(p.blocked,true)
      assert.ok(p.x<=.013 && p.x>-.6)
      assert.equal(walk.move(1,0).blocked,true)
      close(walk.move(-8-p.x,0).x,-8)
    }
  }
})

test('a sloping bridge and its underpass use separate supports, rails and closures',()=>{
  for(const body of [standard,large]){
    const world=crossing(3.2,.8)
    const below=standingWalk(world,{body,closed:['deck']})
    close(below.move(8,0).y,0)
    close(below.move(8,0).x,8)
    close(below.move(-16,0).x,-8)
    const above=standingWalk(world,{body,start:world.nodes[2]})
    close(above.move(0,7).y,3.2)
    const rail=above.move(4,0)
    assert.equal(rail.blocked,true)
    assert.ok(rail.x>0 && rail.x<=1.5-body.radius)
    close(above.move(-rail.x,0).x,0)
    close(above.move(0,7).y,4)
    close(above.move(0,-14).y,2.4)
  }
  const world=crossing()
  close(standingWalk(world).move(16,0).x,8)
  const tall=standingWalk(world,{body:large})
  const stop=tall.move(16,0)
  assert.ok(stop.blocked && stop.x<=-1.5-large.radius)
  close(tall.move(-8-stop.x,0).x,-8)
  assert.throws(()=>standingWalk(world,{body:large,start:node('under',0,0)}),/Blocked/)
})

test('overhead solids use the entire rising trajectory and never alter the survey',()=>{
  const world=field()
  world.nodes.push(node('end',8,0,4))
  world.edges.push({id:'ramp',kind:'street',a:'start',b:'end',width:3})
  const before=structuredClone(world)
  const obstacles=[{x:0,z:0,w:6,d:3,y:4.001,h:.002}]
  for(const body of [standard,large]){
    const walk=standingWalk(world,{body,obstacles})
    const p=walk.move(16,0)
    assert.ok(p.blocked)
    close(p.y+body.height,4.001)
    close(p.x,4*p.y-8)
    close(walk.move(-8-p.x,0).y,0)
  }
  assert.deepEqual(world,before)
})

const load=file=>JSON.parse(readFileSync(new URL('../examples/'+file+'.json',import.meta.url),'utf8'))
const port=load('port-settlement'),chalk=load('trindle-chalk')

function follow(walk,path){
  for(const next of path){
    const p=walk.read()
    const q=walk.move(next.x-p.x,next.z-p.z)
    assert.equal(q.blocked,false,'towards '+next.id+' '+JSON.stringify(q))
    close(q.x,next.x)
    close(q.z,next.z)
    close(q.y,next.y)
  }
}
for(const world of [port,ashbell(),dry(),chalk])for(const target of world.targets){
  test(world.name+' to '+target+' and back along every leg, both bodies',()=>{
    const original=structuredClone(world)
    for(const body of [standard,large]){
      const closed=world.id==='ashbell'&&target==='hall'&&body===large?['low']:[]
      const path=route(world,target,closed)
      assert.ok(path.length>1)
      const walk=standingWalk(world,{body,closed,open:world.sites.flatMap(s=>s.doors)})
      follow(walk,path.slice(1))
      follow(walk,path.toReversed().slice(1))
    }
    assert.deepEqual(world,original)
  })
}

test('the larger body catches the low bridge rail when turning directly for the fork',()=>{
  const world=ashbell(),walk=standingWalk(world,{body:large})
  const path=route(world,'hall')
  const turn=path.findIndex(n=>n.id==='low-east')
  follow(walk,path.slice(1,turn+1))
  const a=path[turn],b=path[turn+1]
  const q=walk.move(b.x-a.x,b.z-a.z)
  assert.ok(q.blocked&&q.x>a.x&&q.x<a.x+1)
  follow(walk,[a,...path.slice(0,turn).reverse()])
})

// Rotate the entire authored valley by a quarter turn, including its
// terraces and water. The guild's two original door identities survive.
function rotated(){
  const world=ashbell()
  for(const p of [...world.nodes,...world.sites,...world.water,...world.land]){
    const {x,z}=p
    p.x=260-z
    p.z=x
  }
  for(const t of world.land)[t.w,t.d]=[t.d,t.w]
  for(const site of world.sites)site.angle=90
  world.bounds={west:0,east:260,north:0,south:360}
  return validate(world)
}

test('rotated Ashbell walk from the gate through both hall doors, protected close and return',()=>{
  const world=rotated()
  const path=route(world,'hall',['low'])
  const door=path.at(-2)
  assert.equal(door.id,'hall-west')
  const south=world.nodes.find(n=>n.id==='hall-south')
  const street=world.nodes.find(n=>n.id==='lane')
  for(const body of [standard,large]){
    const walk=standingWalk(world,{body,closed:['low']})
    follow(walk,path.slice(1,-2))
    for(const [entry,destination] of [[door,path.at(-1)],[south,street]]){
      const p=walk.read()
      const stop=walk.move(entry.x-p.x,entry.z-p.z)
      assert.ok(stop.blocked)
      assert.equal(stop.door,entry.id)
      assert.deepEqual(walk.toggle().open,[entry.id])
      follow(walk,[entry])
      assert.equal(walk.toggle().blocked,true)
      const dx=destination.x-entry.x,dz=destination.z-entry.z
      const dist=Math.hypot(dx,dz)
      const q=walk.move(dx/dist,dz/dist)
      assert.equal(q.blocked,false)
      assert.deepEqual(walk.toggle().open,[])
      follow(walk,[destination])
    }
    for(const [entry,destination] of [[south,path.at(-1)],[door,path.at(-3)]]){
      const p=walk.read()
      assert.equal(walk.move(entry.x-p.x,entry.z-p.z).blocked,true)
      assert.equal(walk.toggle().blocked,false)
      follow(walk,[entry,destination])
    }
    follow(walk,path.slice(0,-3).reverse())
  }
})

test('rotated hall stair, upper and lower rooms, rail, obstructed landing and descent',()=>{
  const world=rotated(),site=world.sites.find(s=>s.id==='guild')
  const stair=roomLayout(site,world.nodes).stair
  const start={x:site.x-stair.d/2-.8,z:site.z+stair.x,y:site.y}
  const distance=stair.d+1.6
  const landing={x:start.x+distance,z:start.z,w:.25,d:1.5,y:site.y+stair.h,h:1}
  for(const body of [standard,large]){
    const walk=standingWalk(world,{start,body})
    const top=walk.move(distance,0)
    assert.equal(top.blocked,false)
    assert.equal(top.level,1)
    close(top.y,landing.y)
    const upper=walk.move(0,-stair.x)
    close(upper.y,landing.y)
    assert.equal(walk.move(-distance/2,0).blocked,false)
    const rail=walk.move(0,stair.x)
    assert.ok(rail.blocked&&rail.z<start.z-stair.w/2)
    close(rail.y,landing.y)
    const lower=standingWalk(world,{start:site,body})
    assert.equal(lower.read().level,0)
    close(lower.read().y,site.y)
    const back=standingWalk(world,{start:top,body})
    close(back.move(-distance,0).y,site.y)
    const blocked=standingWalk(world,{start,body,obstacles:[landing]})
    const last=blocked.move(distance+2,0)
    assert.ok(last.blocked&&last.x<landing.x-body.radius&&last.x>site.x)
    const resumed=standingWalk(world,{start:last,body,obstacles:[landing]})
    follow(resumed,[start])
    assert.throws(()=>standingWalk(world,{start:top,body,obstacles:[landing]}),/Blocked/)
    assert.doesNotThrow(()=>standingWalk(world,{start:{...top,y:site.y},body,obstacles:[landing]}))
  }
})

test('lintels and the roof block independently of a door leaf',()=>{
  const world=rotated(),site=world.sites.find(s=>s.id==='guild')
  const door=world.nodes.find(n=>n.id==='hall-west')
  const start={...door,z:door.z-2}
  const beam={...door,w:2,d:.02,y:door.y+1.95,h:.12}
  const options={start,open:[door.id]}
  const small=standingWalk(world,{...options,obstacles:[beam]})
  assert.equal(small.move(0,4).blocked,false)
  for(const [body,obstacles] of [[large,[beam]],[{...large,height:2.46},[]]]){
    const walk=standingWalk(world,{...options,body,obstacles})
    const stop=walk.move(0,4)
    assert.ok(stop.blocked&&stop.z<door.z-body.radius)
    follow(walk,[start])
  }
  const hut=field()
  const underEave={x:7.4,z:10,y:0}
  assert.doesNotThrow(()=>standingWalk(hut,{start:underEave}))
  const raised=tile(5,8,1.25)
  hut.land.push(raised)
  const walk=standingWalk(hut,{start:{x:6,z:10,y:raised.y},body:large})
  const stop=walk.move(2,0)
  assert.ok(stop.blocked&&stop.x<7.1&&stop.x>6.9)
  close(walk.move(6-stop.x,0).x,6)
  assert.throws(()=>standingWalk(hut,{start:{...underEave,y:raised.y},body:large}),/Blocked/)
})

test('invalid bodies, malformed vertical bounds, and original full-height footprints',()=>{
  const world=field()
  for(const body of [null,{}, {...standard,radius:NaN},{...large,height:Infinity},
    {...standard,radius:0},{...large,height:-1}]){
    assert.throws(()=>standingWalk(world,{body}),/Invalid standing body/)
  }
  const box={x:0,z:0,w:.1,d:.1}
  for(const extra of [{h:2},{y:1,h:0},{y:1,h:-1},{y:NaN,h:1}]){
    assert.throws(()=>standingWalk(world,{obstacles:[{...box,...extra}]}),/Invalid obstacle/)
  }
  const walk=standingWalk(world,{obstacles:[{...box,y:4}]})
  assert.ok(walk.move(16,0).blocked)
})

test('eligibility replays a complete return trip and keeps a near miss out of the preview',()=>{
  const world=ashbell(),original=structuredClone(world)
  assert.equal(routeClearance(port),true)
  assert.equal(routeClearance(chalk),true)
  assert.equal(routeClearance(world,'hall'),false)
  assert.equal(routeClearance(world,'hall',{closed:['low']}),true)
  assert.equal(routeClearance(world,'hall',{closed:['low','high']}),false)
  const post={x:175,z:74,w:.05,d:.05}
  assert.equal(routeClearance(world,'hall',{closed:['low'],obstacles:[post]}),false)
  assert.equal(routeClearance(world,'hall',{closed:['low'],obstacles:[{...post,x:28,z:139}]}),false)
  assert.deepEqual(world,original)
  assert.equal(routeClearance(field()),false)
})

test('height shortfall of a quarter foot blocks an eight foot body even on a diagonal graze',()=>{
  const world=field(),body={height:8*.3048,radius:.29}
  const y=7.75*.3048,half=.1+body.radius
  close(body.height-y,.0762)
  const beam={x:0,z:0,w:.2,d:.2,y,h:.01}
  // The expanded corner overlaps this line for less than one millimetre.
  const start={x:-5,y:0,z:5+2*half-.0005}
  const walk=standingWalk(world,{start,body,obstacles:[beam]})
  const stop=walk.move(10,-10)
  assert.ok(stop.blocked)
  close(stop.x,half-.0005)
  close(stop.z,half)
  follow(standingWalk(world,{start:stop,body,obstacles:[beam]}),[start])
  const exact=standingWalk(world,{start,body,obstacles:[{...beam,y:body.height}]})
  assert.equal(exact.move(10,-10).blocked,false)
})

test('a pier obstructs the lower walk only and a submerged patch interrupts the approach',()=>{
  const world=crossing(3)
  world.nodes[2].z=-8
  world.nodes[3].z=8
  const walk=standingWalk(world)
  const stop=walk.move(16,0)
  assert.ok(stop.blocked&&stop.x < -1)
  follow(walk,[world.nodes[0]])
  follow(standingWalk(world,{start:world.nodes[2]}),[world.nodes[3]])
  world.water=[{x:-4,z:-5,y:0,width:.1},{x:-4,z:5,y:0,width:1.1}]
  const shore=standingWalk(world)
  // Half-width grows 0.05 m per metre downstream. The released shore
  // measures perpendicular distance to that sloping bank, not radial width.
  close(shore.move(16,0).x,-4-.3-standard.radius*Math.hypot(1,.05))
  follow(shore,[world.nodes[0]])
})

test('short and long moves agree on a graded underpass and after a retreat',()=>{
  const world=crossing(3,.7)
  const start={x:0,z:5,y:0}
  const long=standingWalk(world,{start,body:large}),short=standingWalk(world,{start,body:large})
  const stop=long.move(0,-11)
  assert.ok(stop.blocked)
  close(stop.z,(large.height+.62-3)/.1+large.radius)
  let q
  for(let i=0;i<200;i++){
    q=short.move(0,-.061)
    if(q.blocked)break
  }
  assert.ok(q.blocked)
  close(q.z,stop.z)
  follow(short,[start])
  follow(long,[start])
})

test('a near-vertical ramp cannot lift the visitor across a cliff',()=>{
  const world=field()
  world.nodes.push(node('cliff',.2,0,10),node('foot',0,0))
  world.edges.push({id:'climb',kind:'street',a:'foot',b:'cliff',width:2})
  const walk=standingWalk(world)
  const p=walk.move(12,0)
  assert.ok(p.blocked&&p.x<0&&p.x>-1)
  close(p.y,0)
  follow(walk,[world.nodes[0]])
})

test('a glancing impact at the port rail can be reopened and reversed',()=>{
  const start=port.nodes.find(n=>n.id==='east')
  const walk=standingWalk(port,{start})
  const last=walk.move(-24.55,2.175)
  assert.ok(last.blocked&&last.x<0)
  close(last.z,20.09)
  const fresh=standingWalk(port,{start:last})
  follow(fresh,[start])
})
