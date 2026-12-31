import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Raycaster} from 'three'
import {generate,height,pin,build,update} from '../engine/ravine/district/index.mjs'
import {along} from '../engine/ravine/district/survey.mjs'

const lot=(d,id)=>d.lots.find(l=>l.id===id)
function walk(d,path,start=0){
  let y=start
  for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[u,v]=path[i],n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/.18))
    for(let j=0;j<=n;j++){
      const x=a+(u-a)*j/n,z=b+(v-b)*j/n
      const h=height(d,x,z,y)
      if(!Number.isFinite(h)||Math.abs(h-y)>.18)
        assert.fail(d.seed+' blocked at '+JSON.stringify({x,y,z,h}))
      y=h
    }
  }
  return y
}
for(const profile of ['cut','shelf']){
  test(profile+' · public circuits run in both directions, even with all shutters closed',()=>{
    for(let i=1;i<=40;i++){
      const seed=profile+'-'+String(i).padStart(2,'0')
      const cfg={profile,seed,route:[0,6,-6][(i-1)%3],door:[0,6,-6][i%3]}
      const d=generate(Object.freeze(cfg))
      assert.deepEqual(generate(cfg),d)
      assert.deepEqual(JSON.parse(JSON.stringify(d)),d)
      assert.ok(d.lots.length+3>=12&&d.lots.length+3<=18)
      for(const {x,y,z,label} of Object.values(d.spots))assert.equal(height(d,x,z,y),y,label)
      for(const [id,points] of Object.entries(d.routes)){
        const end=walk(d,points)
        assert.equal(end,id==='return'?10:0)
        assert.equal(walk(d,[...points].reverse(),end),0)
      }
      for(const {side,apron:[x,z],y} of d.lots){
        const street=side==='south'?along(d.track,x):-24
        assert.equal(walk(d,[[x,street],[x,z]],y),y)
      }
    }
  })
  test(profile+' · lot edges, seed changes and pinned party lines',()=>{
    const cfg={profile,seed:'cut-01'}
    const d=generate(cfg)
    for(const l of d.lots){
      const token=pin(d,l.id)
      const next=generate({...cfg,seed:'spun-copper',pins:[token]})
      assert.deepEqual(lot(next,l.id),l)
      assert.equal(pin(next,l.id),token)
      assert.notDeepEqual(next.track,d.track)
      assert.notDeepEqual(next.lots,d.lots)
      for(const [x,z] of l.footprint){
        assert.ok(x>l.parcel[0][0]&&x<l.parcel[1][0])
        if(l.side==='south')assert.ok(z>along(d.track,x)+6)
      }
    }
    const east=generate({...cfg,route:6})
    assert.notDeepEqual(lot(d,'kiln').footprint,lot(east,'kiln').footprint)
    assert.deepEqual(lot(d,'hoist'),lot(east,'hoist'))
    assert.deepEqual(d.pads,east.pads)
  })
}
test('a second pin retains the line inherited from its already pinned neighbour',()=>{
  const a=generate({seed:'old'})
  const pins=[pin(a,'kiln')]
  const b=generate({seed:'new',pins})
  const added=pin(b,'glaze')
  const c=generate({seed:'third',pins:[added,...pins]})
  assert.deepEqual(lot(c,'glaze'),lot(b,'glaze'))
  assert.deepEqual(lot(c,'kiln'),lot(a,'kiln'))
  const released=generate({seed:'fourth',pins:[added]})
  assert.deepEqual(lot(released,'glaze'),lot(b,'glaze'))
  assert.deepEqual(lot(released,'glaze').parcel[1],lot(released,'kiln').parcel[0])
})

test('overpass, rail, walls and forbidden shortcuts',()=>{
  const d=generate()
  for(const y of [0,10])assert.equal(height(d,70,24,y),y)
  assert.equal(height(d,65,24,0),0)
  assert.equal(height(d,65,24,10),null)
  assert.equal(height(d,70,30,0),null)
  assert.equal(height(d,70,30,10),10)
  assert.equal(height(d,70,44,0),null)
  assert.equal(height(d,24,-11,0),0)
  assert.equal(height(d,24,-11,10),null)
  assert.equal(height(d,42,0,0),null)
  assert.equal(height(d,42,-21,10),10)
  assert.equal(height(d,-42,21,0),0)
  assert.equal(height(d,0,21,0),0)
  assert.equal(height(d,-60,-4,5),5)
  assert.equal(height(d,-64,-4,5),null)
  assert.equal(height(d,-60,-4,0),null)
  assert.equal(height(d,65.6,11,0),null)
  assert.equal(height(d,0,52,0),undefined)
  assert.equal(height(d,NaN,52,0),null)
})
test('reject a bad route, stale profile, duplicate pin or conflicting frontage',()=>{
  const d=generate({route:-6})
  const p=pin(d,'kiln')
  assert.throws(()=>generate({route:6,pins:[p]}),/pinned/)
  for(const patch of [{seed:''},{profile:'mixed'},{door:3},{route:NaN},{route:7},
    {pins:['unknown']},{pins:[p,p]},{pins:['unknown:cut:test:0']},{profile:'shelf',pins:[p]}])
    assert.throws(()=>generate(patch))
})
test('mesh supports distinct decks, open stair wells and a clear southern window ray',()=>{
  const d=generate(),before=JSON.stringify(d),g=build(d)
  const ray=new Raycaster()
  try{
    const solids=g.children.filter(m=>m.castShadow)
    const probe=(x,y,z,dir=[0,-1,0])=>{
      ray.set(new Vector3(x,y,z),new Vector3(...dir).normalize())
      return ray.intersectObjects(solids,false)[0]
    }
    for(const m of g.children){
      assert.ok(m.isMesh)
      for(const attribute of Object.values(m.geometry.attributes))assert.ok(attribute.array.every(Number.isFinite))
      if(m.userData.water)assert.ok(!m.castShadow)
    }
    assert.ok(g.children.some(m=>m.userData.roof))
    for(const [x,y,z] of [[70,0,24],[70,10,24],[-60,0,46],[-60,5,-4],[24,0,-10],
      [d.split,5,d.track[2][1]],[0,5,123],[-96,2.5,24],[0,10,-24],[42,10,-21]]){
      const hit=probe(x,y+4,z)
      assert.ok(hit&&Math.abs(hit.point.y-y)<.37,JSON.stringify({x,y,z,actual:hit?.point.y}))
    }
    assert.ok(probe(70,.2,24,[0,1,0]).point.y>=8)
    // The outer crags once intersected a legal switchback without
    // affecting the route graph. Check actual triangles above that turn.
    for(const [x,z] of [[-130,23],[-130,12],[-129,20],[-131,7]]){
      const hit=probe(x,5.21,z,[0,1,0])
      assert.ok(!hit||hit.point.y>=13,'Crag over west ramp')
    }
    assert.equal(probe(-9,3,16.5,[0,2,1]),undefined)
    update(g,11,'rain')
    assert.equal(JSON.stringify(d),before)
  }finally{
    for(const m of g.children){m.geometry.dispose();m.material.dispose()}
  }
})
