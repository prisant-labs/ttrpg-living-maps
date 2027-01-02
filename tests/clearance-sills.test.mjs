import {test} from 'node:test'
import assert from 'node:assert/strict'
import {standingWalk} from '../engine/settlements/clearance-walk.mjs'
import {angledHall} from '../examples/angled-hall.mjs'

test('a turned south entrance supports both jambs, keeps the door and lintel solid',()=>{
  const w=angledHall(),id='hall-south',a=-14*Math.PI/180
  const door=w.nodes.find(n=>n.id===id)
  for(const radius of [.18,.29,.44]){
    function walk(x,z,open=true,height=1.8){
      const start={x:door.x+Math.cos(a)*x+z*Math.sin(a),z:door.z-Math.sin(a)*x+z*Math.cos(a),y:door.y}
      return standingWalk(w,{start,body:{radius,height},open:open?[id]:[]})
    }
    for(const depth of [-.1,-.001,0,.001,.1]){
      for(let i=-10;i<=10;i++)assert.equal(walk(i*(.99-radius)/10,depth).read().y,door.y)
      assert.throws(()=>walk(1.01-radius,depth))
      assert.throws(()=>walk(radius-1.01,depth))
      assert.throws(()=>walk(0,depth,false))
      assert.throws(()=>walk(0,depth,true,2.55))
    }
    for(const x of [-.45,0,.45]){
      const visitor=walk(x,.85)
      for(const distance of [-1.7,1.7]){
        const result=visitor.move(distance*Math.sin(a),distance*Math.cos(a))
        assert(!result.blocked)
      }
    }
  }
})

test('sills share the space between two open doors without bypassing a road closure',()=>{
  const world=angledHall()
  const [x,z,y]=[80,100,20]
  const nodes=[-3,0,.3,3.3].map((n,i)=>({id:'v'+i,name:'Place '+i,x,z:z+n,y}))
  const sites=[0,3].map((i,k)=>({...world.sites[0],id:'h'+i,x,y,z:nodes[i].z,angle:0,
    w:6,d:6,floors:1,doors:['v'+(k+1)]}))
  const edges=[0,1,2].map(i=>({id:'road'+i,a:'v'+i,b:'v'+(i+1),width:2,kind:i===1?'street':'room'}))
  Object.assign(world,{land:[{x,z,y:y-2,w:28,d:28}],water:[],sites,nodes,edges,start:'v0',targets:['v3']})
  const options={start:{x,z:z-.8,y},open:['v1','v2']}
  const actor=standingWalk(world,options)
  assert(!actor.move(0,1.9).blocked)
  assert(!actor.move(0,-1.9).blocked)
  const blocked=standingWalk(world,{...options,closed:['road1']}).move(0,1.9)
  assert(blocked.blocked&&blocked.z<=z)
  const closed=standingWalk(world,{...options,open:['v1']}).move(0,1.9)
  assert(closed.blocked&&closed.z<=z)
  // A narrow link must also close the wider support on both ends.
  edges[1].width=.5
  for(const radius of [.18,.29])for(const offset of [-.69,.69]){
    const visitor={...options,start:{x:x+offset,z:z-.8,y},body:{radius,height:1.8}}
    assert(!standingWalk(world,visitor).move(0,1.9).blocked)
    const held=standingWalk(world,{...visitor,closed:['road1']}).move(0,1.9)
    assert(held.blocked&&held.z<=z)
  }
})
