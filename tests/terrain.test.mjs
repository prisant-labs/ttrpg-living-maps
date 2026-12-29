import assert from 'node:assert/strict'
import { test } from 'node:test'
import { edit, generate, reopen, reseed } from '../engine/generation/world.mjs'
import { toWorld } from '../engine/geography/coordinates.mjs'
import { barAt, relief, shore, surface, terrain, wetBanks } from '../engine/geography/terrain.mjs'
import { travel, walkable } from '../engine/geography/travel.mjs'
import { channel } from '../engine/animation/river.mjs'

const sites=[
  ['canopy',6,'Windbough'],['forge',6,'Basalt Rise'],
  ['port',6,'Reedmouth'],['port',10,'Tidevault']
]

function thereAndBack(w,path) {
  const [x,z]=path[0]
  let p={x,z,eye:surface(w,x,z)+5.5}
  for(const [u,v] of [...path,...path.toReversed()]){
    p=travel(w,p,u-p.x,v-p.z)
    assert.ok(walkable(w,p) && Math.hypot(p.x-u,p.z-v)<1e-5,
      w.name+' '+w.seed+' could not reach '+[u,v]+' from '+[p.x,p.z])
  }
}

for(const [kind,wave,name] of sites){
  test(name+' keeps edited entrances and wings connected to the bridge',()=>{
    for(const [i,bay] of [-7,0,7].entries()){
      const original=generate(kind,'alder-17',{},wave)
      const west=edit(original,'west',{w:40,d:36,bay,wing:true,side:1})
      const both=edit(west,'east',{w:32,d:28,bay:[7,0,-7][i],wing:true,side:-1})
      const w=reseed(both,['river-birch','quartz','road-40'][i])
      assert.equal(w.name,name)
      assert.equal(w.wave,wave)
      assert.deepEqual(w.buildings.slice(0,2),both.buildings.slice(0,2))
      assert.deepEqual(original.buildings.slice(2),both.buildings.slice(2))
      assert.notDeepEqual(w.roads,both.roads)
      assert.deepEqual(w,reopen(JSON.parse(JSON.stringify(w))))
      assert.deepEqual(w,generate(kind,w.seed,both.edits,wave))
      for(const b of w.buildings.slice(0,2)){
        assert.equal(terrain(w,...b.door.center),b.base)
        assert.equal(terrain(w,...b.rear.center),b.base)
        thereAndBack(w,[[0,0],...b.approach,toWorld(b,b.bay,b.d/2-2)])
        const rear=w.roads.find(r=>r.id===b.id+'-rear')
        thereAndBack(w,[[0,0],...rear.approach,toWorld(b,0,-b.d/2-10)])
      }
    }
  })

  test(name+' has dry, distinct lots and continuous street grades',()=>{
    for(const seed of ['alder-17','road-40','road-59']){
      const w=generate(kind,seed,{},wave)
      assert.ok(w.buildings.length>=9)
      assert.equal(new Set(w.roads.map(r=>r.id)).size,w.roads.length)
      for(const r of w.roads)thereAndBack(w,r.points)
      for(const [i,b] of w.buildings.entries()){
        assert.equal(terrain(w,...b.origin),b.base)
        for(const p of b.footprint){
          assert.ok(shore(w,...p)>10.5)
          if(!b.landmark)assert.ok(Math.abs(relief(w,...p)-b.base)<=4.6)
        }
        for(const q of w.buildings.slice(0,i)){
          assert.ok(Math.hypot(q.origin[0]-b.origin[0],q.origin[1]-b.origin[1])>
            (Math.hypot(q.w,q.d)+Math.hypot(b.w,b.d))/2)
        }
      }
    }
  })
}

test('river branches leave dry islands, flowing channels and two clear berths',()=>{
  for(const seed of ['alder-17','reed-5','road-40']){
    const w=generate('port',seed,{},6)
    const z=119
    const bars=w.river.islands.map(bar=>barAt(bar,z))
    assert.equal(bars.length,2)
    const [a,b]=bars
    for(const dry of [a.x,b.x])assert.ok(terrain(w,dry,z)>0 && shore(w,dry,z)>0)
    for(const wet of [a.x-a.radius-5,(a.x+a.radius+b.x-b.radius)/2,b.x+b.radius+5]){
      assert.ok(terrain(w,wet,z)<0 && shore(w,wet,z)<0)
      assert.equal(surface(w,wet,z),null)
    }
    for(const {at:[x,z]} of w.features.filter(f=>f.kind==='sloop')){
      for(let v=-16;v<=16;v++)assert.ok(shore(w,x,z+v)<-5)
    }
    w.river.islands[0].radius++
    assert.throws(()=>reopen(w),/geometry/)
  }
})

test('the water mesh and walk use the same flooded contour',()=>{
  const w=generate('port','tide-6',{},10)
  w.river.water=6
  const banks=wetBanks(w)
  const {upper,lower,fall}=channel(w)
  const p=lower.getAttribute('position')
  const lip=banks.findIndex(q=>q.z===w.river.fallZ)
  for(let i=lip;i<banks.length;i++){
    const {x,z,width}=banks[i]
    if(z<40||z>134)continue
    for(const s of [-1,1]){
      const j=(i-lip)*15+(s>0?14:0)
      const edge=x+s*width/2
      assert.equal(p.getY(j),w.river.water)
      assert.ok(Math.abs(p.getX(j)-edge-s*1.5)<.001)
      assert.ok(Math.abs(terrain(w,edge,z)-w.river.water)<.01)
      assert.equal(surface(w,edge-s,z),null)
      assert.ok(surface(w,edge+s,z)>w.river.water)
    }
  }
  for(const geometry of [upper,lower,fall])geometry.dispose()
  for(const r of w.roads.filter(r=>r.id.endsWith('-high')))thereAndBack(w,r.points)
})

test('earlier maps keep their own recipe and reject later styles and bad editions',()=>{
  assert.deepEqual(generate(),generate('canopy','alder-17',{},5))
  assert.ok(!Object.hasOwn(generate(),'wave'))
  for(const wave of [5,6,7])assert.throws(()=>edit(generate('forge','x',{},wave),'east',{style:'human'}))
  for(const wave of [null,4,6.5,'7',11])assert.throws(()=>generate('port','x',{},wave))
})
