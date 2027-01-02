import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCavern} from '../engine/settlements/cavern.mjs'

const exact=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
const p=(level,x,z,eye=1.55)=>({level,x,z,eye})
const station=(x,z,y,width)=>({x,z,y,width})
const sluices=(weir,lock)=>({sluices:{weir,lock}})

// A north/south channel under an east/west timber span. The same plan
// coordinate identifies two distinct foot elevations.
function mill(){
  return {
    sluices:['weir','lock'],
    floors:[
      {id:'race',x:0,z:0,y:0,w:20,d:14,thickness:.5},
      {id:'span',x:0,z:0,y:3,w:15,d:2.6,thickness:.5}
    ],
    solids:[{x:4,z:3,y:0,w:.04,d:3,h:2.7,angle:23}],
    channels:[{samples:[station(0,-6,.08,2),station(0,6,.08,2)],rise:{weir:.24,lock:.15}}]
  }
}

// A stepped cistern with two transverse feeds, an oblique catwalk, a dry
// shelf and a post rooted on the upper plane. Coordinates differ from mill.
function cistern(){
  return {
    sluices:['upper','lower'],
    floors:[
      {id:'basin',x:14,z:5,y:-1,w:26,d:17,thickness:.35},
      {id:'walk',x:12,z:5,y:1.7,w:2,d:12,thickness:.7,angle:32},
      {id:'shelf',x:25,z:-2,y:.45,w:3,d:2,thickness:.3}
    ],
    solids:[{x:12,z:5,y:1.7,w:.08,d:.08,h:2}],
    channels:[
      {samples:[station(3,3,-.90,2),station(15,3,-.94,2.6),station(26,3,-.97,2)],rise:{upper:.44,lower:0}},
      {samples:[station(26,8,-.80,1),station(3,8,-.9,1)],rise:{upper:0,lower:.5}}
    ]
  }
}

test('independent stage inputs cover all four gate combinations without editing the source',()=>{
  const survey=mill(),before=structuredClone(survey)
  for(const [a,b,depth,ok] of [[0,0,.08,true],[1,0,.32,false],[0,1,.23,true],[1,1,.47,false]]){
    const visit=createCavern(survey,sluices(a,b))
    const at=visit.at(p('race',0,0))
    exact(at.headroom,2.5);exact(at.depth,depth);exact(at.water,depth)
    assert.equal(at.disclose,false)
    const upper=visit.at(p('span',0,0))
    exact(upper.depth,0);exact(upper.y,3)
    for(const sign of [-1,1]){
      const trip=visit.crossing(p('race',sign*6,0),p('race',-sign*6,0))
      exact(trip.depth,depth);assert.equal(trip.ok,ok)
      assert.equal(trip.disclose,false)
      const bridge=visit.crossing(p('span',sign*6,0),p('span',-sign*6,0))
      assert.ok(bridge.ok);exact(bridge.depth,0)
    }
  }
  assert.deepEqual(survey,before)
})

test('slab separates overpass and underpass without granting a reveal',()=>{
  const visit=createCavern(mill(),sluices(0,0))
  const below=p('race',0,0),above=p('span',0,0)
  for(const [a,b] of [[below,above],[above,below]]){
    assert.equal(visit.crossing(a,b).ok,false)
    assert.equal(visit.sight(a,b).visible,false)
  }
  for(const [a,b] of [[p('race',-3,0),p('race',3,0)],[p('span',-5,0),p('span',5,0)],[above,p('race',0,6)]]){
    const ray=visit.sight(a,b)
    assert.ok(ray.visible);assert.equal(ray.disclose,false)
  }
  assert.equal(visit.sight(p('race',0,0,4),above).visible,false)
  assert.equal(visit.crossing(p('race',0,-4),p('race',0,4),{height:2.51}).ok,false)
  assert.equal(visit.crossing(p('span',7.4,0),above).ok,false)
  const a=p('race',2,3),b=p('race',6,3)
  assert.equal(visit.sight(a,b).visible,false)
  assert.equal(visit.crossing(a,b).ok,false)
})

test('independent transverse feeds and rotated deck hold only affected routes',()=>{
  const survey=cistern()
  for(const upper of [0,1])for(const lower of [0,1]){
    const v=createCavern(survey,{sluices:{upper,lower}})
    const a=v.crossing(p('basin',7,0),p('basin',7,5))
    const b=v.crossing(p('basin',7,6),p('basin',7,10))
    assert.equal(a.ok,!upper);assert.equal(b.ok,!lower)
    assert.equal(v.at(p('shelf',25,-2)).water,null)
    exact(v.at(p('basin',12,5)).headroom,2)
    const underside=v.sight(p('basin',6,5),p('basin',19,5))
    assert.ok(underside.visible&&!underside.disclose)
    assert.ok(v.crossing(p('basin',6,5),p('basin',19,5)).ok)
    const angle=32*Math.PI/180
    const top=t=>p('walk',12-Math.sin(angle)*t,5+Math.cos(angle)*t)
    assert.equal(v.crossing(top(-4),top(4)).ok,false)
    assert.equal(v.sight(top(-4),top(4)).visible,false)
    assert.equal(v.sight(top(1),p('basin',12,5)).visible,false)
    const turn=v.crossing(top(1),top(4))
    assert.ok(turn.ok&&!turn.disclose);exact(turn.depth,0)
  }
})

test('unregistered gaps and near-bank footprint contact hold a query',()=>{
  const survey=mill()
  survey.floors.push({id:'island',x:15,z:4,w:2,d:2,y:0,thickness:.5})
  const v=createCavern(survey,sluices(1,1))
  assert.match(v.sight(p('island',15,4),p('race',8,4)).reason,/gap/)
  assert.equal(v.at(p('race',1.25,3)).water,null)
  assert.ok(!v.crossing(p('race',1.25,3),p('race',1.25,5)).ok)
  assert.ok(v.crossing(p('race',1.31,3),p('race',1.31,5)).ok)
})

test('malformed inputs hold. Rebuilding with different settings leaves old queries pinned',()=>{
  const w=mill(),s=sluices(0,0),v=createCavern(w,s),origin=p('race',0,0)
  s.sluices.lock=1;w.channels[0].samples[0].y=4;w.floors[0].y=3
  exact(v.at(origin).depth,.08)
  assert.throws(()=>v.at({x:0,z:0}))
  assert.throws(()=>v.at(p('span',1,6)))
  assert.throws(()=>v.sight(origin,p('race',0,0,-1)))
  assert.throws(()=>v.crossing(origin,origin,{maxDepth:Infinity}))
  assert.throws(()=>v.crossing(origin,origin,{height:0}))
  assert.throws(()=>createCavern(mill(),{sluices:{weir:1}}))
  assert.throws(()=>createCavern(mill(),sluices(0,2)))
  assert.throws(()=>createCavern({...mill(),sluices:['x','x']},s))
  assert.throws(()=>createCavern({...mill(),floors:Array(17).fill(mill().floors[0])},s))
  assert.throws(()=>createCavern({...mill(),solids:[{...mill().solids[0],angle:NaN}]},s))
  const uphill=mill();uphill.channels[0].samples[1].y+=2
  assert.throws(()=>createCavern(uphill,s),/downhill/)
})

test('a single projected water column rejects unsupported floor-specific feeds',()=>{
  for(const level of ['span','missing',null])for(const where of ['feed','sample']){
    const survey=mill(),feed=survey.channels[0]
    const row=where==='sample'?feed.samples[0]:feed
    row.level=level
    assert.throws(()=>createCavern(survey,sluices(0,0)),/projected/)
  }
  // An unscoped rise applies to all overlapping levels. An isolated upper
  // stream requires a separate hydrology model.
  const flood=mill()
  flood.channels[0].rise.weir=3.15
  const v=createCavern(flood,sluices(1,0))
  exact(v.at(p('race',0,0)).depth,3.23)
  exact(v.at(p('span',0,0)).depth,.23)
  assert.ok(!v.crossing(p('race',-3,0),p('race',3,0)).ok)
  assert.ok(v.crossing(p('span',-3,0),p('span',3,0)).ok)
})

test('an unrelated overhead deck cannot certify a gap beneath a sightline',()=>{
  const survey=mill()
  survey.floors=[
    {id:'left',x:-6,z:0,w:8,d:5,y:0,thickness:.3},
    {id:'right',x:6,z:0,w:8,d:5,y:0,thickness:.3},
    {id:'overhead',x:0,z:0,w:6,d:5,y:8,thickness:.3,angle:10}]
  const a=p('left',-5,0),b=p('right',5,0)
  const high=createCavern(survey,sluices(0,0))
  survey.floors[2].y=-1
  const low=createCavern(survey,sluices(0,0))
  for(const args of [[a,b],[b,a]]){
    assert.deepEqual(high.sight(...args),{visible:false,reason:'Unsurveyed gap',disclose:false})
    assert.deepEqual(low.sight(...args),{visible:true,reason:'',disclose:false})
  }
})

test('standing sight holds elevated viewpoints and keeps party data out of results',()=>{
  const v=createCavern(mill(),sluices(0,0))
  const a={level:'race',x:2,z:3,party:'private',disclose:true}
  const b={...a,x:6}
  for(const eye of [null,NaN,0,-1,'1.2']){
    assert.throws(()=>v.sight({...a,eye},b),/eye/)
  }
  for(const eye of [2.11,40]){
    const result=v.sight({...a,eye},{...b,eye})
    assert.equal(result.visible,false)
    assert.equal(result.disclose,false)
  }
  const c={...a,x:2.5,eye:2.1}
  assert.deepEqual(v.sight(a,c),{visible:true,reason:'',disclose:false})
  for(const result of [v.at(a),v.sight(a,b),v.crossing(a,c),v.crossing(a,b)]){
    assert.equal(result.disclose,false)
    assert.ok(!JSON.stringify(result).includes('private'))
  }
})

const stationAt=(x,z=0,level='quarry')=>({x,z,level})
const gates=(east=0,west=0)=>({sluices:{east,west}})
const bed=(x,z)=>.15*x-.2*z
function quarry(){
  const grade={x:.15,z:-.2}
  return {
    sluices:['east','west'],
    floors:[{id:'quarry',x:1,z:1,y:bed(1,1),w:24,d:22,thickness:.5,angle:17,grade},
      {id:'beam',x:0,z:0,y:4.5,w:16,d:2.8,thickness:.5}],
    channels:[{combine:'max',grade:{...grade},rise:{east:.4,west:.4},
      samples:[-8,0,8].map(z=>({x:0,z,y:bed(0,z)+.09,width:1,activeWidth:2.6}))}]
  }
}

test('either gate widens one sloping stream and both share one peak',()=>{
  const survey=quarry(),orig=structuredClone(survey)
  for(const [e,w] of [[0,0],[1,0],[0,1],[1,1]]){
    const v=createCavern(survey,gates(e,w))
    const wet=!!(e||w),depth=wet ? .49 : .09
    exact(v.at(stationAt(0)).depth,depth)
    exact(v.at(stationAt(1.1)).depth,wet?depth:0)
    assert.equal(v.at(stationAt(1.1)).water===null,!wet)
    assert.equal(v.at(stationAt(1.5)).water,null)
    for(const x of [-.4,.4])for(const z of [-3,0,3]){
      const at=v.at(stationAt(x,z))
      exact(at.y,bed(x,z))
      exact(at.depth,depth)
      assert.equal(at.disclose,false)
    }
    for(const sign of [-1,1]){
      const trip=v.crossing(stationAt(sign*4,sign*2),stationAt(-sign*4,-sign*2))
      exact(trip.depth,depth)
      assert.equal(trip.ok,!wet)
      assert.equal(trip.disclose,false)
      const bank=v.crossing(stationAt(1.5,-2*sign),stationAt(1.5,-3*sign))
      assert.equal(bank.ok,!wet)
      exact(bank.depth,wet?depth:0)
      const deck=v.crossing(stationAt(-5*sign,0,'beam'),stationAt(5*sign,0,'beam'))
      assert.ok(deck.ok)
      exact(deck.depth,0)
    }
  }
  assert.deepEqual(survey,orig)
})

test('sum, cap and peak respond to unequal rises, with no change to pinned queries',()=>{
  const q=quarry(),feed=q.channels[0]
  feed.rise.west=.21
  const peak=createCavern(q,gates(1,1))
  feed.combine='sum'
  const sum=createCavern(q,gates(1,1))
  feed.cap=.53
  const limited=createCavern(q,gates(1,1))
  const low=createCavern(q,gates(0,1))
  feed.grade.x=.8
  feed.samples[0].width=10
  q.floors[0].grade.z=0
  for(const [v,depth] of [[peak,.49],[sum,.70],[limited,.62],[low,.30]]){
    exact(v.at(stationAt(1,3)).depth,depth)
    exact(v.crossing(stationAt(-3,-1),stationAt(3,1)).depth,depth)
    assert.equal(v.crossing(stationAt(-3,-1),stationAt(3,1)).ok,v===low)
  }
})

test('clearance follows a tilted floor, overhead slab and thin obstructions in both directions',()=>{
  const q=quarry()
  q.solids=[{x:4,y:0,z:-5,w:.03,d:1.5,h:1,angle:25}]
  const v=createCavern(q,gates())
  exact(v.at(stationAt(3)).headroom,4-bed(3,0))
  assert.equal(v.sight(stationAt(3,-5),stationAt(5,-5)).visible,true)
  assert.equal(v.crossing(stationAt(3,-5),stationAt(5,-5)).ok,true)
  q.solids[0].y=2.5
  const wall=createCavern(q,gates())
  for(const swap of [false,true]){
    const both=(a,b)=>swap?[b,a]:[a,b]
    assert.equal(wall.sight(...both(stationAt(3,-5),stationAt(5,-5))).visible,false)
    assert.equal(wall.crossing(...both(stationAt(3,-5),stationAt(5,-5))).ok,false)
    assert.equal(v.sight(...both(stationAt(-2,0),stationAt(6,0))).visible,true)
    assert.equal(v.crossing(...both(stationAt(-2,0),stationAt(6,0)),{height:3.2}).ok,false)
    assert.equal(v.crossing(...both(stationAt(-2,0),stationAt(6,0)),{height:2.9}).ok,true)
    assert.equal(v.sight(...both(stationAt(0),stationAt(0,0,'beam'))).visible,false)
  }
  q.floors[1].grade={x:-.32,z:0}
  const slanted=createCavern(q,gates())
  exact(slanted.at(stationAt(5)).headroom,4-.32*5-bed(5,0))
  assert.ok(!slanted.crossing(stationAt(2),stationAt(5)).ok)
  assert.ok(!slanted.crossing(stationAt(5),stationAt(2)).ok)
  assert.ok(!slanted.sight(stationAt(2),stationAt(6)).visible)
})

test('malformed profiles and a folded bank hold before exposure',()=>{
  for(const patch of [{combine:'add'},{combine:null},{cap:-1},{cap:Infinity},{cap:21},
    {grade:{x:.2}},{grade:{x:.9,z:.9}},{grade:null}]){
    const q=quarry()
    Object.assign(q.channels[0],patch)
    assert.throws(()=>createCavern(q,gates(1)))
  }
  for(const width of [NaN,.1,0,null]){
    const q=quarry()
    q.channels[0].samples[1].activeWidth=width
    assert.throws(()=>createCavern(q,gates(1)))
  }
  const q=quarry()
  q.floors[0].grade={x:NaN,z:0}
  assert.throws(()=>createCavern(q,gates()))
  const bend=quarry(),s=bend.channels[0].samples
  Object.assign(s[2],{x:2,z:.1})
  s[1].activeWidth=45
  assert.throws(()=>createCavern(bend,gates(1)),/Folded/)
})

test('cap applies after combining, and a zero effective rise retains dry banks',()=>{
  const q=quarry(),feed=q.channels[0]
  feed.cap=.23
  exact(createCavern(q,gates(1,1)).at(stationAt(0)).depth,.32)
  feed.cap=0
  const dry=createCavern(q,gates(1,1))
  exact(dry.at(stationAt(0)).depth,.09)
  assert.equal(dry.at(stationAt(1)).water,null)
  const mismatch=quarry()
  mismatch.channels[0].grade.x=0
  const v=createCavern(mismatch,gates())
  exact(v.at(stationAt(0)).depth,.09)
  // The lower west edge of the 0.58 m footprint goes deeper than its centre.
  exact(v.crossing(stationAt(0,-2),stationAt(0,2)).depth,.09+.15*.29)
  assert.ok(!v.crossing(stationAt(0,2),stationAt(0,-2),{maxDepth:.12}).ok)
})
