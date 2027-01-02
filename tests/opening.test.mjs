import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {angledHall} from '../examples/angled-hall.mjs'
import {roomLayout,frame} from '../engine/settlements/detail-walk-layout.mjs'
import {freeWalk} from '../engine/settlements/detail-walk.mjs'
import {openingState, advanceLeaf, sweepOccupied, chooseApproach, roofCover, continuity,
  createCrossing} from '../engine/settlements/opening.mjs'

const trindle=JSON.parse(readFileSync(new URL('../examples/trindle-chalk.json',import.meta.url)))
const base={open:true,blocked:false,width:2,height:2.45,radius:.29,bodyHeight:1.8}
const live={from:'west',to:'east',party:'party-a',sourceRevision:'v1',targetRevision:'v3',
  source:base,target:base,pose:{x:5,y:3,z:-2,yaw:1.6}}

test('moving leaf, hold, obstruction and collision share one opening',()=>{
  const shut=openingState({...base,open:false})
  assert.deepEqual(shut.tip,{x:1,z:0})
  assert.equal(shut.action,'Open door')
  assert(!shut.canCross && !shut.canClose)
  const midway=advanceLeaf(shut,true,.5)
  assert.equal(midway.angle,Math.PI/4)
  assert(!midway.canCross)
  const occupied=sweepOccupied({x:0,z:-.6,radius:.29},midway)
  assert(occupied)
  assert(!sweepOccupied({x:.9,z:-1.2,radius:.2},midway))
  assert(sweepOccupied({x:-1.1,z:-2.1,radius:.2},midway))
  assert(!sweepOccupied({x:0,z:.31,radius:.29},midway))
  for(const target of [true,false]){
    const paused=advanceLeaf({...midway,occupied},target,1)
    assert.equal(paused.fraction,.5)
    assert(!paused.canCross && !paused.canClose)
    assert(!advanceLeaf(paused,!target,.1).canCross)
  }
  const clear=advanceLeaf(midway,true,.5)
  assert.deepEqual(clear.tip,{x:-1,z:-2})
  assert(clear.canCross && clear.canClose)
  assert.equal(clear.reason,'')
  assert.equal(clear.action,'Close door')
  const held=openingState({...clear,blocked:true})
  assert(held.open && held.canClose && !held.canCross)
  assert.match(held.reason,/blocked/)
  assert.deepEqual(held.tip,clear.tip)
  assert.deepEqual(advanceLeaf(clear,false,1),shut)
  assert.equal(advanceLeaf(clear,false,.03).canCross,false)
  assert(!openingState({...clear,atDoor:false}).canCross)
})

test('reject invalid inputs, preserve visual continuity without sharing saves',()=>{
  for(const invalid of [{width:0},{height:NaN},{bodyHeight:-.01},{radius:-1},{x:Infinity},
    {blocked:1},{open:'true'},{occupied:null},{atDoor:''},{fraction:1.01},{fraction:-.01}])
    assert.throws(()=>openingState({...base,...invalid}),TypeError)
  for(const weather of ['clear','rain','snow','fog']) for(const hour of [12,18.8]){
    const scene={hour,weather,phase:2.75,reducedMotion:true}
    const source={...scene,party:'a',note:'hidden'}
    const snapshot=continuity(source)
    source.weather='changed'
    assert(Object.isFrozen(snapshot))
    assert.deepEqual(snapshot,scene)
  }
  for(const invalid of [{hour:24},{hour:-1},{hour:'8'},{phase:Infinity},{phase:null},
    {reducedMotion:1},{weather:'unknown'}])
    assert.throws(()=>continuity({hour:18.8,weather:'rain',...invalid}),TypeError)
  assert.throws(()=>roofCover({x:NaN,z:.5},{width:2,depth:1,height:3}))
})

test('the shared-door regression holds a guided route if its centreline walk fails',()=>{
  const w=angledHall()
  const y=20,x=80,z=100
  const nodes=[[-3,0],[0,0],[8,-4],[8,4]].map(([a,b],i)=>({x:x+b,y,z:z+a,id:'v'+i,name:'Point '+i}))
  const sites=[{...w.sites[0],id:'single',x,y,z:z-3,w:6,d:6,angle:0,floors:1,doors:['v1']}]
  const edges=[0,2,3].map(i=>({id:'entry'+i,a:'v1',b:'v'+i,width:i===0?2:.5,kind:i===0?'room':'street'}))
  Object.assign(w,{land:[{x,z,y,w:24,d:24}],water:[],nodes,sites,edges,start:'v3',targets:['v0']})
  for(const closed of [[],['entry2'],['entry3'],['entry2','entry3']]){
    const options=edges.slice(1).map(edge=>({...edge,blocked:closed.includes(edge.id)}))
    const requireExit=()=>{
      const actor=freeWalk(w,{start:{x,y,z:z-.8},body:{radius:.18},open:['v1'],closed})
      const exit=actor.move(0,1.6)
      return !exit.blocked && Math.abs(exit.z-z-.8)<1e-7
    }
    const door={...base,radius:.18}
    const result=chooseApproach(door,options,requireExit)
    assert.equal(result.id,closed.length?null:'entry2')
    if(closed.length===1){
      assert(chooseApproach(door,options).id)
      assert.match(result.reason,/walk check/)
    }
  }
})

test('cancel, retreat, blur, reload and duplicate delivery never authorize a transfer',()=>{
  const c=createCrossing()
  for(const event of ['cancel','retreat','blur','reload']){
    const input=structuredClone(live)
    const {ticket}=c.begin(input)
    assert(ticket)
    input.pose.x=9
    assert(!c.begin(live).ok)
    assert(!createCrossing().finish(ticket,live).ok)
    assert(!c.finish(structuredClone(ticket),live).ok)
    const result=c.cancel(ticket)
    assert(!result.ok,event)
    assert.deepEqual(result.restore,live.pose)
    assert(Object.isFrozen(result.restore))
    assert(!c.finish(ticket,live).ok)
  }
  for(const endpoints of [['west','east'],['east','west']]){
    const input={...live,from:endpoints[0],to:endpoints[1]}
    const {ticket}=c.begin(input)
    assert(c.finish(ticket,structuredClone(input)).ok)
    assert(!c.finish(ticket,input).ok)
  }
})

test('both endpoints, revisions, party, pose and aperture must still match',()=>{
  const c=createCrossing()
  for(const field of ['source','target']){
    for(const change of [{open:false},{blocked:true},{fraction:.98},{atDoor:false},
      {radius:1.1},{bodyHeight:2.55},{height:NaN}]){
      const input={...live,[field]:{...base,...change}}
      assert(!c.begin(input).ok)
    }
  }
  for(const change of [{from:'changed'},{to:'changed'},{party:'party-b'},
    {sourceRevision:'v2'},{targetRevision:'v4'},{pose:{...live.pose,yaw:-2}},
    {source:{...base,blocked:true}},{target:{...base,open:false}},
    {source:{...base,width:2.1}},{target:{...base,height:2.4}},{target:null}]){
    const {ticket}=c.begin(live)
    const held=c.finish(ticket,{...live,...change})
    assert(!held.ok && held.reason)
    assert.deepEqual(held.restore,live.pose)
    assert(!c.finish(ticket,live).ok)
  }
})

for(const [world,siteId] of [[angledHall(),'guild'],[trindle,'skyloom']]){
  const site=world.sites.find(s=>s.id===siteId)
  const {doors,stair}=roomLayout(site,world.nodes)
  const original=JSON.stringify(world)
  test(world.name+' uses actual rotated entrances and surveyed street and room widths',()=>{
    assert(stair)
    assert.equal(doors.length,siteId==='guild'?2:1)
    assert.equal(site.angle,siteId==='guild'?14:36.86989764584402)
    for(const {id,side} of doors){
      const anchor=world.nodes.find(n=>n.id===id)
      const edges=world.edges.filter(e=>[e.a,e.b].includes(id))
      const street=edges.find(e=>e.kind!=='room'), room=edges.find(e=>e.kind==='room')
      assert.equal(room.width,siteId==='guild'?2:1.8)
      const door={...base,approachWidth:room.width}
      const angle=site.angle-90*side
      const local=frame({...anchor,angle}), a=angle*Math.PI/180
      const at=(x,z)=>({x:anchor.x+x*Math.cos(a)-z*Math.sin(a),y:anchor.y,
        z:anchor.z+z*Math.cos(a)+x*Math.sin(a)})
      const cover={width:3.44,depth:.99,height:2.582}
      for(const [x,z,y,expected] of [[0,1.2,1,false],[0,.9,1,true],[-1.73,.5,1,false],
        [0,-.1,1,false],[1.71,.5,2.59,false],[1.71,.5,2.58,true]]){
        const p=at(x,z)
        assert.equal(roofCover({...local(p.x,p.z),y},cover),expected)
      }
      for(const sign of [-1,1]){
        assert(!openingState({...door,x:sign*.72}).canCross)
        assert(openingState({...door,x:sign*.59}).canCross)
        const start=at(0,sign*.85), end=at(0,-sign*.85)
        const walk=()=>freeWalk(world,{start,open:[id]}).move(end.x-start.x,end.z-start.z)
        const travel=()=> {
          const result=walk()
          return !result.blocked && Math.hypot(result.x-end.x,result.z-end.z)<1e-7
        }
        assert.equal(chooseApproach(door,[{...street,blocked:false}],travel).id,street.id)
        const closed=freeWalk(world,{start}).move(end.x-start.x,end.z-start.z)
        assert(closed.blocked)
      }
      assert(!openingState({...door,bodyHeight:2.46}).canCross)
      assert(!openingState({...door,radius:1.05}).canCross)
      // Preserve the surveyed route. The second approach is a synthetic alternative.
      for(const blocked of [true,false])for(const second of [true,false]){
        const options=[{...street,blocked},{id:'alternative',width:1.4,blocked:second}]
        const result=chooseApproach(door,options)
        assert.equal(result.id,!blocked?street.id:!second?'alternative':null)
        const held=chooseApproach(door,options,()=>false)
        assert(held.reason && held.id===null)
        assert.equal(chooseApproach(door,options,id=>id==='alternative').id,second?null:'alternative')
      }
      assert(!chooseApproach(door,[{id:'narrow',width:.5,blocked:false}]).id)
    }
    assert.equal(JSON.stringify(world),original)
  })
}
