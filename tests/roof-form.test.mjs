import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group} from 'three'
import {angledHall} from '../examples/angled-hall.mjs'
import {edit} from '../engine/settlements/model.mjs'
import {roofForms} from '../engine/settlements/roof-form.mjs'
import {forge} from '../engine/settlements/scene-mesh.mjs'
import {buildRoof,drawRoof} from '../studio/crossing/roof-form.mjs'

const chalk=JSON.parse(readFileSync('examples/trindle-chalk.json'))
for(const [world,hall] of [[angledHall(),'guild'],[chalk,'skyloom']]){
 test(world.name+' repeats per lot and limits material edits to one form',()=>{
  const old=structuredClone(world),roofs=roofForms(world,31)
  assert.equal(roofs.size,world.sites.length)
  assert.deepEqual(roofs,roofForms(world,31))
  assert.notDeepEqual(roofs.get(hall).tiles,roofForms(world,32).get(hall).tiles)
  const changed=roofForms(edit(world,hall,{roof:'clay'}),31)
  assert.equal(changed.get(hall).material,'clay')
  assert.equal(roofs.get(hall).material,'verdigris')
  for(const [id,r] of roofs)if(id!==hall)assert.deepEqual(changed.get(id),r)
  assert.deepEqual(old,world)
 })
 test(world.name+' covers whole roofs, respects existing eaves and batches rotated geometry',()=>{
  const root=new Group(),g=forge(root),roofs=roofForms(world,31)
  for(const s of world.sites){
   const roof=roofs.get(s.id)
   assert.ok(roof.dormers.length>0)
   let area=0
   const vertices=[]
   const ctx={save(){},restore(){},beginPath(){},closePath(){},fill(){},stroke(){},fillRect(){},strokeRect(){},
    moveTo(x,z){vertices.push([x,z])},lineTo(x,z){vertices.push([x,z])}}
   drawRoof(ctx,roof,3)
   for(const {points} of roof.tiles)for(let i=0;i<points.length;i++){
    const [x,y,z]=points[i],[a,,b]=points[(i+1)%points.length]
    area+=(z*a-x*b)/2
    assert.ok(y>s.floors*3.35&&Math.abs(x)<=s.w/2+.5&&Math.abs(z)<=s.d/2+.5)
   }
   assert.ok(Math.abs(area-roof.w*roof.d)<1e-6)
   assert.deepEqual(vertices.slice(0,4),roof.tiles[0].points.map(([x,,z])=>[x*3,z*3]))
   const angle=-(s.angle||0)*Math.PI/180
   g.frame(s.x,s.y,s.z,angle)
   const gables=[]
   buildRoof({...g,face(color,...points){
    if(color===0xe3b98b)gables.push(points)
    g.face(color,...points)
   }},roof)
   assert.equal(gables.length,2*roof.dormers.length)
   for(const [i,{z,back}] of roof.dormers.entries()){
    assert.ok(gables[2*i].every(p=>p[2]===z))
    assert.ok(gables[2*i+1].every(p=>p[2]===back))
   }
  }
  g.finish()
  assert.equal(root.children.length,1)
  const geo=root.children[0].geometry
  const pos=geo.attributes.position
  assert.ok(pos.count<world.sites.length*2400)
  assert.ok(pos.array.every(Number.isFinite))
  const s=world.sites[0],a=(s.angle||0)*Math.PI/180
  const [x,y,z]=roofs.get(s.id).tiles[0].points[0]
  assert.ok(Math.abs(pos.getX(0)-(s.x+x*Math.cos(a)-z*Math.sin(a)))<1e-4)
  assert.ok(Math.abs(pos.getZ(0)-(s.z+x*Math.sin(a)+z*Math.cos(a)))<1e-4)
  assert.ok(Math.abs(pos.getY(0)-(s.y+y))<1e-4)
  geo.dispose();root.children[0].material.dispose()
 })
}
test('unsupported footprints retain the original representation and invalid parameters refuse',()=>{
 for(const seed of [undefined,-1,'123',1.25,Infinity,2**32])assert.throws(()=>roofForms(chalk,seed))
 const bad=structuredClone(chalk)
 bad.sites[0].roof='gilt'
 assert.throws(()=>roofForms(bad,2))
 const small=structuredClone(chalk)
 const hut=small.sites.find(s=>!s.doors.length)
 hut.w=2
 assert.ok(!roofForms(small,2).has(hut.id))
})
