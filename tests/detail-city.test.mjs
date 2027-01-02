import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group, Raycaster, Vector3} from 'three'
import {ashbell,dry} from '../examples/settlements.mjs'
import {forge} from '../engine/settlements/scene-mesh.mjs'
import {validate} from '../engine/settlements/model.mjs'
import {detailCity} from '../engine/settlements/detail-city.mjs'
import {roomLayout} from '../engine/settlements/detail-walk-layout.mjs'

function inspect(world,lite,check){
  const root=new Group()
  const batch=forge(root)
  detailCity(batch,world,-12,{lite})
  batch.finish()
  root.updateMatrixWorld()
  try{
    for(const mesh of root.children){
      for(const key of ['position','color','normal'])
        assert.ok(mesh.geometry.attributes[key].array.every(Number.isFinite),mesh.name+' '+key)
    }
    return check(root.children)
  } finally {
    for(const m of root.children){
      m.geometry.dispose()
      m.material.dispose()
    }
  }
}

const point=(p,y=1.65)=>new Vector3(p.x,p.y+y,p.z)
function ray(meshes,a,b){
  const cast=new Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b))
  return cast.intersectObjects(meshes,false)
}
const load=file=>JSON.parse(readFileSync(new URL('../examples/'+file+'.json',import.meta.url),'utf8'))
for(const make of [ashbell,dry,()=>load('port-settlement'),()=>load('trindle-chalk')]){
  const world=make()
  test(world.name+' • detailed shell leaves every survey link clear at eye height',()=>{
    const before=structuredClone(world)
    const nodes=new Map(world.nodes.map(n=>[n.id,n]))
    inspect(world,false,meshes=>{
      for(const edge of world.edges){
        const hits=ray(meshes,point(nodes.get(edge.a)),point(nodes.get(edge.b)))
        assert.deepEqual(hits.map(hit=>hit.object.name),[],edge.id)
      }
    })
    assert.deepEqual(world,before)
  })
}

function building(culture='gnomish'){
  const site={id:'guild',name:'Guild',x:3,y:0,z:5,w:7.32,d:8.6,floors:2,angle:30,
    culture,roof:'slate',doors:['gate']}
  const local=(x,z,y=0)=>new Vector3(x,y,z).applyAxisAngle(new Vector3(0,1,0),-Math.PI/6)
    .add(point(site,0))
  const nodes=[['lane',9],['gate',site.d/2],['room',0]].map(([id,z])=>({id,name:id,...local(0,z)}))
  const world=validate({version:1,id:'bell',name:'Bell',sites:[site],water:[],nodes,
    start:'lane',targets:['room'],bounds:{west:-24,east:24,north:-24,south:24},
    land:[{x:0,y:0,z:0,w:48,d:48}],
    edges:[{id:'paving',kind:'street',a:'lane',b:'gate',width:2},
      {id:'hall',kind:'room',a:'gate',b:'room',width:2}]})
  return {world,site,local}
}

test('rotated entry, furnished room, stair treads and landing stay usable in both profiles',()=>{
  const {site,local,world}=building()
  const stair=roomLayout(site,world.nodes).stair
  const counts=[false,true].map(lite=>inspect(world,lite,meshes=>{
    for(const x of [-.9,0,.9])for(const h of [.24,1.65,2.35]){
      assert.equal(ray(meshes,local(x,7,h),local(x,0,h)).length,0,'threshold')
    }
    assert.ok(ray(meshes,local(1.16,7,1.65),local(1.16,0,1.65)).length,'solid beside opening')
    const signX=-site.w*.317
    const emblem=ray(meshes,local(signX,5,2.13),local(signX,site.d/2+.19,2.13))
    assert.equal(emblem.length>0,!lite,'only the full profile projects a brass sign')
    assert.equal(ray(meshes,local(0,.2,1.65),local(0,-site.d/2+.37,1.65)).length,0,
      'back wall adornments leave the room clear')
    for(let i=0;i<stair.steps;i++){
      const z=stair.d*(.5-(i+.5)/stair.steps)
      const expected=stair.h*(i+1)/stair.steps
      const start=local(stair.x,z,expected+2.1)
      const hits=ray(meshes,start,local(stair.x,z,expected-.1))
      assert.ok(hits.length && Math.abs(hits[0].point.y-expected)<1e-5,'tread '+i)
    }
    const landing=local(stair.x,-3,stair.h+1.65)
    assert.equal(ray(meshes,landing,local(0,-3,stair.h+1.65)).length,0)
    return meshes.reduce((sum,m)=>sum+m.geometry.index.count/3,0)
  }))
  assert.ok(counts[0]>counts[1])
  assert.ok(counts[0]<15000,'bound foreground triangles')
})

test('a valid narrow survey cannot receive an oversized detailed entrance',()=>{
  const {site,world}=building()
  site.w=2.59
  validate(world)
  const before=structuredClone(world)
  assert.throws(()=>detailCity({},world,-12),/at least 2.6 m/)
  assert.deepEqual(world,before)
})

test('the same survey supports three distinct roof silhouettes',()=>{
  const heights=new Set()
  for(const culture of ['dwarven','elven','gnomish']){
    const {world}=building(culture)
    inspect(world,false,meshes=>{
      const roof=meshes.find(m=>m.name==='roof').geometry
      roof.computeBoundingBox()
      heights.add(roof.boundingBox.max.y)
    })
  }
  assert.equal(heights.size,3)
})
