import assert from 'node:assert/strict'
import test from 'node:test'
import { DoubleSide, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { generate, edit, reopen, reseed } from '../engine/generation/world.mjs'
import { toWorld } from '../engine/geography/coordinates.mjs'
import { styleLandmark } from '../engine/geography/skyline.mjs'
import { floorWalls } from '../engine/geography/interiors.mjs'
import { roofFixtures, vents } from '../engine/geography/roofs.mjs'
import { travel, walkable } from '../engine/geography/travel.mjs'
import { floorPlan } from '../engine/rendering-2d/floor-plan.mjs'
import { drawSkyline } from '../engine/rendering-2d/skyline.mjs'
import { Kit } from '../engine/rendering-3d/kit.mjs'
import { buildLandmark } from '../engine/rendering-3d/architecture/building.mjs'

const styles = ['elven','dwarven','gnomish','human']
const near = (x,y) => assert.ok(Math.abs(x-y)<.00001, x+' differs from '+y)
function pose(b,u,v,h=0) {
  const [x,z] = toWorld(b,u,v)
  return {x,z,eye:b.base+5.5+h}
}

test('the survey chooses court width, roof spans and the side gate without moving the entrance', () => {
  const old = generate('canopy','fern')
  const b = old.buildings[0]
  assert.equal(b.skyline,undefined)
  assert.throws(() => edit(old,b.id,{style:'human'}))
  const source = structuredClone(b)
  const profiles = []
  for (const style of styles) {
    const lot = {kind:'canopy',grade:8,space:31}
    const narrow = styleLandmark(b,style,{...lot,space:25})
    const steep = styleLandmark(b,style,{...lot,grade:24})
    const hall = styleLandmark(b,style,lot)
    profiles.push(JSON.stringify(hall.skyline.profile))
    assert.equal(hall.tradition,style)
    assert.ok(hall.skyline.courts.length > 0)
    assert.equal(steep.skyline.courts.length,1)
    assert.notDeepEqual(steep.skyline.profile,hall.skyline.profile)
    assert.equal(narrow.skyline.courts.length,0)
    assert.deepEqual(floorWalls(narrow,0),floorWalls(b,0))
    assert.deepEqual(floorWalls(hall,1),floorWalls(b,1))
    assert.equal(vents(hall).length,style === 'dwarven' ? 2 : 0)
    assert.deepEqual(roofFixtures(hall),hall.skyline.fixtures)
    for (const changed of [narrow,steep,hall]) {
      for (const key of ['door','rear','stair','furniture','footprint']) assert.deepEqual(changed[key],b[key])
    }
    for (const {x,z,w,d} of hall.skyline.covers) {
      assert.ok(Math.hypot(Math.abs(x)+w/2+1,Math.abs(z)+d/2+1) <= lot.space)
    }
  }
  assert.deepEqual(b,source)
  assert.equal(new Set(profiles).size,4)
  assert.throws(() => styleLandmark(b,'unknown',{}))
  assert.throws(() => styleLandmark(b,'elven',{space:31}))
})

test('changing traditions preserves a chosen door, survives regeneration and rejects moved gates', () => {
  const saved = generate('port','wheat',{east:{w:40,d:36,bay:7,wing:true}},8)
  const changed = edit(saved,'east',{style:'gnomish'})
  assert.deepEqual(changed.buildings[1].door,saved.buildings[1].door)
  assert.deepEqual(changed.buildings[0],saved.buildings[0])
  const next = reseed(changed,'rowan')
  // The roads leading to the protected entrances can move with the seed.
  for (const field of ['style','door','rear','skyline','stair','furniture','footprint']) {
    assert.deepEqual(next.buildings[1][field],changed.buildings[1][field])
  }
  const data = JSON.parse(JSON.stringify(next))
  assert.deepEqual(reopen(data),next)
  data.buildings[1].skyline.gate.x += 1
  assert.throws(() => reopen(data))
})

for (const [index,style] of styles.entries()) {
  const kind = ['canopy','forge','port','port'][index]
  test(style+' permits crossing yards and reaching both floors on either bank', () => {
    for (const [i,bay] of [-7,0,7].entries()) {
      const shape = {w:32+i*4,d:36-i*4,style,bay,wing:i!==1}
      const w = generate(kind,'elm-'+i,{west:{...shape,side:1},east:{...shape,side:-1}},8)
      for (const b of w.buildings.filter(q=>q.landmark)) {
        const {courts,gate} = b.skyline
        const {x,foot,head,rise} = b.stair
        function walk(points) {
          let p = pose(b,...points[0])
          assert.ok(walkable(w,p))
          for (const point of [...points.slice(1),...points.slice(0,-1).reverse()]) {
            const target = pose(b,...point)
            p = travel(w,p,target.x-p.x,target.z-p.z)
            near(p.x,target.x)
            near(p.z,target.z)
            near(p.eye,target.eye)
            assert.ok(walkable(w,p))
          }
        }
        for (const q of courts) {
          walk([[q.x,q.d/2+1],[q.x,-q.d/2-1]])
          assert.ok(!walkable(w,pose(b,q.x+q.side*q.w/2,0)))
          assert.ok(!walkable(w,pose(b,q.x+q.width/2+.2,q.d/2)))
        }
        assert.ok(!walkable(w,pose(b,gate.x,gate.z,10)))
        assert.ok(!walkable(w,pose(b,gate.x,gate.z+gate.width/2+.8)))
        const c = b.d/2
        walk([[courts[0].x,courts[0].d/2+1],[courts[0].x,gate.z],[0,gate.z],
          [0,c-3],[x,c-3],[x,foot],[x,head,rise],[x,head-2,rise],[0,head-2,rise],[0,c-3,rise]])
        walk([[bay,c+2],[bay,c-3],[0,c-3],[0,b.wing ? -c-13 : -c+2]])
      }
    }
  })

  test(style+' mesh agrees with courtyard gates, hall, open lookout, tread heights and roof', () => {
    const w = generate(kind,'sable',{west:{style,bay:7,wing:true,side:index%2 ? 1 : -1}},8)
    const b = w.buildings[0], before = structuredClone(b)
    const kit = new Kit()
    buildLandmark(kit,b)
    assert.deepEqual(b,before)
    assert.deepEqual(Object.keys(kit.batches).sort(),['glass','wood'])
    for (const {p,n,t,c} of Object.values(kit.batches)) {
      for (const values of [p,n,t,c]) assert.ok(values.every(Number.isFinite))
      for (let j=0; j<n.length; j+=3) assert.ok(Math.hypot(n[j],n[j+1],n[j+2]) > .99,'degenerate surface')
    }
    const material = new MeshBasicMaterial({side:DoubleSide})
    const meshes = kit.meshes({wood:material,glass:material})
    function cast(u,y,v,du,dy,dv) {
      const [x,z] = toWorld(b,u,v)
      const [X,Z] = toWorld(b,u+du,v+dv)
      const d = new Vector3(X-x,dy,Z-z)
      const r = new Raycaster(new Vector3(x,b.base+y,z),d.clone().normalize(),0,d.length())
      return r.intersectObjects(meshes)[0]
    }
    try {
      const c = b.d/2
      const {courts,gate} = b.skyline
      for (const q of courts) {
        for (const dx of [0,-q.width/2+.18,q.width/2-.18]) {
          for (const y of [.41,5.5,7]) assert.ok(!cast(q.x+dx,y,q.d/2+1,0,0,-q.d-2),'path under both arches')
        }
        assert.ok(cast(q.x,2,0,q.w*q.side,0,0),'outer wall')
        assert.ok(cast(q.x,3,0,0,-3,0),'paved court')
        assert.ok(cast(q.x,3,-q.d*.34,0,20,0),'covered pavilion')
        assert.ok(!cast(q.x,3,q.d*.22,0,13,0),'open court')
      }
      for (const y of [.35,5.5,7.92]) {
        for (const dx of [-2.94,0,2.94]) {
          assert.ok(!cast(b.bay+dx,y,c-1,0,0,5),'front')
          assert.ok(!cast(dx,y,-c+1,0,0,-15),'rear')
          assert.ok(!cast(gate.x-gate.side,y,gate.z+dx,3*gate.side,0,0),'side')
        }
      }
      for (const u of [-4.85,0,4.85]) for (const y of [12.1,15.5,18.8]) {
        assert.ok(!cast(u,y,c-3,0,0,15),'lookout')
      }
      const {x,foot,head,count,rise} = b.stair
      for (let i=0; i<count; i++) {
        const hit = cast(x,rise+6.5,foot+(head-foot)*(i+.5)/count,0,-rise-7,0)
        // The woven runner adds .01 ft at the center of each tread.
        near(hit.point.y,b.base+rise*(i+1)/count+.01)
      }
      for (const f of b.furniture) assert.ok(cast(f.x,f.level*rise+8.1,f.z,0,-7.5,0),f.kind)
      for (const {x,z} of roofFixtures(b)) assert.ok(cast(x,65,z,0,-45,0),'roof fixture')
    } finally {
      meshes.forEach(mesh => mesh.geometry.dispose())
      material.dispose()
    }
  })
}

test('the atlas draws roof fixtures and the plan shows a walker in the yard only on the ground floor', () => {
  for (const style of styles) {
    const b = generate('canopy','copper',{east:{style}},8).buildings[1]
    const q = b.skyline.courts[0]
    const p = {...pose(b,q.x,0),yaw:.4}
    const labels = [], angles = []
    const g = new Proxy({
      fillText: s=>labels.push(s), rotate: a=>angles.push(a),
      createLinearGradient: ()=>({addColorStop(){}})
    },{get:(target,key)=>target[key]??((...values)=>assert.ok(values.every(Number.isFinite)))})
    drawSkyline(g,b)
    for (const level of [0,1]) {
      floorPlan({width:768,height:500,getContext:()=>g},b,level,p)
      assert.equal(labels.includes('YARD'),level===0)
      assert.ok(labels.includes(level ? 'On the other floor':'Your position'))
      labels.length=0
    }
    assert.deepEqual(angles,[b.turn,-b.turn,p.yaw-b.turn,-b.turn])
    for (const hall of [b,generate('canopy','copper',{east:{style,wing:true}},8).buildings[1]]) {
      floorPlan({width:768,height:500,getContext:()=>g},hall)
      assert.ok(labels.includes(hall.wing ? 'Three exits' : 'Two exits'))
      labels.length=0
    }
  }
})
