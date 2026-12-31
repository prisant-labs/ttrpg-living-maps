import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Raycaster} from 'three'
import {generate,build,draw,cut,height,locate,recover} from '../engine/ravine/rooms/index.mjs'
import {rise} from '../engine/ravine/rooms/survey.mjs'

const styles=['gnomish','dwarven','elven','human']
const bays=[[0,-8],[0,8],[6,-8],[-6,8]]
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' differs from '+b)

test('reserved lots, functional edits and connected walls regenerate identically',()=>{
  const base=generate({})
  assert.deepEqual(JSON.parse(JSON.stringify(base)),base)
  assert.deepEqual(generate({seed:'changed',profile:'shelf'}),base)
  assert.throws(()=>generate({door:-6,sash:-8}),/bay/)
  assert.throws(()=>generate({door:6,sash:8}),/bay/)
  assert.throws(()=>generate({links:'wrong'}),/connection/)
  assert.throws(()=>generate({style:'other'}),/frame/)
  const edited=generate({sash:8})
  assert.deepEqual(edited.objects,base.objects)
  assert.deepEqual(edited.lots.slice(1),base.lots.slice(1))
  assert.deepEqual(edited.stair,base.stair)
  assert.deepEqual(edited.sample,{x:-9,y:3,z:16.5})
  assert.deepEqual(generate({door:-6,sash:8}).sample,{x:-13,y:3,z:16.5})
  const closed=generate({wave:11})
  assert.equal(closed.links.length,0)
  assert.equal(closed.objects.length,0)
  assert.equal(height(closed,0,18,0),null)
  assert.deepEqual(Object.keys(closed.routes),['alley'])
  const plans=styles.map(style=>generate({style}))
  assert.equal(new Set(plans.map(d=>JSON.stringify(d.stair.path))).size,4)
  for(const d of plans){
    assert.equal(d.stair.cells.reduce((n,c)=>n+c.count,0),16)
    assert.deepEqual(d.stair.guards.filter(g=>g.opening).map(g=>g.opening).sort(),['foot','head'])
    assert.deepEqual(d.lots[0].doors,base.lots[0].doors)
    assert.equal(d.lots[0].lights.filter(l=>l.kind==='sash').length,1)
  }
})

// Independent level streets, with no terrain, renderer, UI or landing shortcuts.
function walk(d,points,y){
  for(const [i,[x,z]] of points.entries()){
    const [a,b]=points[i-1]??points[0]
    const steps=Math.max(1,Math.ceil(Math.hypot(x-a,z-b)/.175))
    for(let j=0;j<=steps;j++){
      const u=a+(x-a)*j/steps,v=b+(z-b)*j/steps
      const h=height(d,u,v,y)
      if(h===undefined){
        const outside=v>=18?0:v<=-18?10:u>=18&&u<=30&&v>=-14?0:null
        assert.equal(outside,y,'missing support at '+u+', '+v)
      }else{
        assert.notEqual(h,null,d.style+' blocked '+u+', '+v)
        assert.ok(Math.abs(h-y)<.12)
        y=h
      }
    }
  }
  return y
}

test('every room trip walks in both directions with all legal doors, frames and link states',()=>{
  for(const style of styles)for(const [door,sash] of bays)for(const links of ['both','none','low','high']){
    const d=generate({style,door,sash,links})
    assert.equal(!!d.routes.trio,d.low&&d.high)
    for(const [key,route] of Object.entries(d.routes)){
      const y=walk(d,route,d.starts[key])
      assert.equal(y,['shop','trio','pattern','high'].includes(key)?10:0)
      assert.equal(walk(d,route.toReversed(),y),d.starts[key])
    }
    for(const p of Object.values(d.spots))assert.notEqual(height(d,p.x,p.z,p.y),null,p.label)
    for(const b of d.lots)for(const q of b.doors){
      for(const offset of [-1.9,0,1.9])for(const depth of [-2,0,2]){
        const x=q.x+(q.vertical?depth:offset),z=q.z+(q.vertical?offset:depth)
        assert.notEqual(height(d,x,z,q.base),null,b.name+' '+q.to)
      }
    }
    assert.equal(height(d,18,-11,10),d.high?10:null)
    assert.equal(height(d,30,-11,10),d.high?10:null)
    assert.equal(height(d,-18,11,0),d.low?0:null)
    assert.equal(height(d,-30,11,0),d.low?0:null)
    for(const r of d.objects)assert.equal(height(d,r.x,r.z,r.y),null,r.kind)
  }
})

test('public egress reaches every quarter-foot floor sample with links and stair travel excluded',()=>{
  for(const style of styles){
    const d=generate({style,links:'none'})
    for(const b of d.lots)for(const y of b.id==='shop'?[0,10]:[b.y]){
      const street=b.doors.find(q=>q.base===y)
      const code=(x,z)=>(x+60)*1024+(z+30)*4
      const free=new Set()
      for(let x=b.x0;x<=b.x1;x+=.25)for(let z=b.z0;z<=b.z1;z+=.25){
        if(height(d,x,z,y)===y)free.add(code(x,z))
      }
      const work=[code(street.x,street.z)]
      assert.ok(free.delete(work[0]))
      while(work.length){
        const k=work.pop()
        for(const j of [1,-1,256,-256])if(free.delete(k+j))work.push(k+j)
      }
      assert.equal(free.size,0,style+' '+b.name+' floor '+y)
    }
  }
})

test('alcoves, windows and the two alley surfaces respect height and edge clearance',()=>{
  const d=generate({})
  assert.equal(height(d,24,-11,0),undefined)
  assert.equal(height(d,24,-11,10),10)
  assert.equal(height(d,24,-8.6,10),null)
  assert.equal(height(d,24,-8.6,0),undefined)
  assert.equal(height(d,-8,18,0),null)
  assert.equal(height(d,0,-18,0),null)
  assert.equal(height(d,0,18,10),null)
  assert.equal(height(d,7,-3,10),null)
  assert.equal(height(d,13,-3,0),null)
  assert.equal(height(d,10,1,5),null)
  assert.equal(height(d,10,8,5),5)
  assert.equal(height(d,0,0,8),null)
  assert.equal(height(d,NaN,0,0),null)
  assert.equal(locate(d,{x:24,y:0,z:-11}),null)
  assert.equal(locate(d,{x:24,y:10,z:-11}).id,'high')
  assert.equal(locate(d,{x:10,y:5,z:8}).id,'stair')
  const elf=generate({style:'elven'})
  assert.equal(height(elf,0,0,10),null)
  assert.equal(height(elf,0,0,0),0)
})

test('occupied edits retain stance, remap the climb or return to the known end of a removed span',()=>{
  const a=generate({}),b=generate({style:'dwarven',links:'none'})
  const p={x:24,y:10,z:-11,yaw:1}
  assert.equal(recover(a,b,p),null)
  for(const from of ['shop','pattern']){
    const q=recover(a,b,p,from)
    assert.equal(q.yaw,1)
    assert.equal(locate(b,q).id,from)
    assert.equal(height(b,q.x,q.z,q.y),10)
  }
  for(const from of ['shop','weigh']){
    const q=recover(a,b,{x:-24,y:0,z:11},from)
    assert.equal(locate(b,q).id,from)
  }
  const step={x:7,y:2.5,z:1,yaw:.6}
  const q=recover(a,b,step)
  close(q.y,step.y)
  assert.equal(locate(b,q).id,'stair')
  assert.deepEqual(recover(a,generate({sash:8}),step),step)
  assert.deepEqual(recover(a,generate({awning:true}),a.spots.bench),a.spots.bench)
})

function inspect(d,fn){
  const original=structuredClone(d)
  const group=build(d),meshes=[],materials=new Set()
  try{
    group.traverse(m=>{
      if(!m.isMesh)return
      materials.add(m.material)
      if(m.material.transparent)assert.equal(m.castShadow,false)
      if(m.castShadow)meshes.push(m)
      for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
    })
    assert.ok(meshes.length<=11)
    const ray=(x,y,z,dx,dy,dz)=>{
      const dir=new Vector3(dx,dy,dz),limit=dir.length()
      return new Raycaster(new Vector3(x,y,z),dir.normalize(),0,limit).intersectObjects(meshes)[0]
    }
    fn(ray)
    cut(group,'lower')
    assert.ok(group.children.filter(g=>g.userData.roof).every(g=>!g.visible))
    cut(group,'all')
    assert.ok(group.children.every(g=>g.visible))
    assert.deepEqual(d,original)
  }finally{
    group.traverse(m=>m.geometry?.dispose())
    materials.forEach(m=>m.dispose())
  }
}

test('opaque triangles match thresholds, stair cuts, rail clearance and the public underpass',()=>{
  for(const [i,style] of styles.entries()){
    const [door,sash]=bays[i]
    const d=generate({style,door,sash})
    inspect(d,ray=>{
      for(const b of d.lots)for(const o of b.doors){
        for(const u of [-2.92,0,2.92])for(const y of [.4,5.5,7.89]){
          const hit=o.vertical?ray(o.x-1,o.base+y,o.z+u,2,0,0):ray(o.x+u,o.base+y,o.z-1,0,0,2)
          assert.equal(!!hit,false,style+' '+b.name+' '+o.to+' '+u+' '+y)
        }
      }
      for(const c of d.stair.cells)for(let j=0;j<c.count;j++){
        const f=(j+.5)/c.count,x=c.x+(c.u-c.x)*f,z=c.z+(c.v-c.z)*f
        const y=rise(c,x,z)
        assert.equal(ray(x,y+.54,z,0,7.4,0),undefined,style+' blocked overhead')
        const hit=ray(x,y+1,z,0,-1.5,0)
        assert.ok(hit&&Math.abs(hit.point.y-y)<.45)
      }
      for(const z of [-14,-11,-8])for(const x of [19,24,29]){
        assert.equal(ray(x,.1,z,0,7.9,0),undefined)
        assert.ok(ray(x,11,z,0,-2,0))
      }
    })
  }
})

test('sample and gauge sightlines distinguish open glass, shade, shutter and shifted wall',()=>{
  for(const [cfg,expected] of [[{},'clear'],[{awning:true},'shade'],[{shutter:true},'panel'],[{sash:8},'panel']]){
    const d=generate(cfg)
    inspect(d,ray=>{
      const hit=ray(-9,3.04,16.5,0,60,30)
      if(expected==='clear')assert.equal(hit,undefined)
      if(expected==='shade')close(hit.point.y,8)
      if(expected==='panel')assert.ok(Math.abs(hit.point.z-18)<.5)
      const shallow=ray(-8,3.24,.2,0,5.76,23.8)
      if(expected==='clear')assert.equal(shallow,undefined)
      assert.ok(ray(-9,3.2,16.5,0,-.3,0))
    })
  }
})

test('atlas and isolated floors draw from the survey without changing it',()=>{
  function record(d,level){
    const ops=[]
    const context=new Proxy({}, {get:(o,k)=>(...args)=>ops.push([k,...args])})
    draw(context,d,{}, {level,scale:8,detail:true,mono:true})
    assert.ok(ops.every(op=>op.slice(1).every(v=>typeof v!=='number'||Number.isFinite(v))))
    return JSON.stringify(ops)
  }
  const a=generate({}),b=generate({links:'low'}),c=generate({sash:8})
  const before=structuredClone(a)
  assert.equal(record(a,'lower'),record(b,'lower'))
  assert.notEqual(record(a,'upper'),record(b,'upper'))
  assert.notEqual(record(a,'lower'),record(c,'lower'))
  assert.equal(record(a,'upper'),record(c,'upper'))
  assert.notEqual(record(a,'all'),record(a,'upper'))
  assert.deepEqual(a,before)
})
