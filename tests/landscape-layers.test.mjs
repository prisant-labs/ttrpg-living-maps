import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {Group,Raycaster,Vector3} from 'three'
import {ashbell,dry} from '../examples/settlements.mjs'
import {angledHall} from '../examples/angled-hall.mjs'
import {open} from '../engine/settlements/model.mjs'
import {createLandscape} from '../engine/settlements/landscape.mjs'
import {drawLandscape,buildLandscape} from '../engine/settlements/landscape-layers.mjs'
import {forge} from '../engine/settlements/scene-mesh.mjs'
import {footprint,landscape} from '../engine/settlements/scene-ground.mjs'

const read=name=>open(readFileSync(new URL('../examples/'+name+'.json',import.meta.url),'utf8'))
const xyz=p=>[p.x,p.y,p.z]
const eye=p=>new Vector3(p.x,p.y+1.65,p.z)

// Record path geometry without a DOM, graphics context or device.
function plan(land){
  const fills=[],lines=[]
  let depth=0,points
  const point=(x,z)=>{
    assert.ok(Number.isFinite(x)&&Number.isFinite(z))
    points.push([x,z])
  }
  const c={
    save(){depth++},restore(){depth--},
    beginPath(){points=[]},moveTo:point,lineTo:point,closePath(){},
    fill(){fills.push(points)},stroke(){lines.push(points)}
  }
  drawLandscape(c,land,{X:x=>10+2*x,Z:z=>20+2*z,scale:2})
  assert.equal(depth,0)
  const expected=[...land.terrain.faces,...land.water.facets.map(f=>f.points)]
  assert.equal(expected.length,fills.length)
  for(const [i,face] of expected.entries()){
    assert.deepEqual(fills[i],face.map(p=>[10+2*p.x,20+2*p.z]))
  }
  assert.ok(lines.length>fills.length+land.plants.length)
}

for(const w of [ashbell(),angledHall(),dry(),read('port-settlement'),read('trindle-chalk')]){
  test(w.name+' graded plan paths, forged scene, ray heights and clear guided route',()=>{
    const before=structuredClone(w)
    const l=createLandscape(w,{enabled:true,season:'winter',melt:.25,rain:true})
    plan(l)
    const group=new Group(),g=forge(group),box=footprint(w)
    try{
      buildLandscape(g,l,box)
      const barriers=landscape(g,group,{...w,land:[]},box,false)
      g.finish()
      group.updateMatrixWorld()
      assert.equal(barriers.size,w.edges.filter(e=>e.kind==='bridge').length)
      const surfaces=group.children.filter(m=>m.isMesh)
      for(const m of surfaces){
        for(const attr of Object.values(m.geometry.attributes))assert.ok(attr.array.every(Number.isFinite))
        assert.ok(m.geometry.index.array.every(i=>i<m.geometry.attributes.position.count))
      }
      const mesh=name=>group.getObjectByName(name)
      assert.equal(mesh('grass').geometry.index.count/3,l.terrain.faces.length)
      assert.equal(mesh('trees').geometry.index.count/3,l.plants.length*5)
      assert.ok(mesh('runoff'))
      assert.equal(!!mesh('water'),!!w.water.length)
      assert.equal(!!mesh('ice'),!!w.water.length)
      for(const kind of ['ice','water']){
        const tris=l.water.facets.filter(f=>f.ice===(kind==='ice'))
        if(!tris.length)continue
        const coords=tris.flatMap(f=>f.points.flatMap(xyz))
        assert.deepEqual(mesh(kind).geometry.attributes.position.array,new Float32Array(coords))
        const [a,b,c]=tris[0].points
        const x=(a.x+b.x+c.x)/3,z=(a.z+b.z+c.z)/3
        const hit=new Raycaster(new Vector3(x,500,z),new Vector3(0,-1,0)).intersectObject(mesh(kind))[0]
        assert.ok(hit&&Math.abs(hit.point.y-l.at(x,z).water)<.0001)
        assert.equal(l.at(x,z).ice,kind==='ice')
      }
      for(const {x,y,z} of l.plants.slice(0,6)){
        const ray=new Raycaster(new Vector3(x,500,z),new Vector3(0,-1,0))
        const hit=ray.intersectObject(mesh('grass'))[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.0001)
      }
      for(const edge of w.edges){
        const a=eye(w.nodes.find(n=>n.id===edge.a)),b=eye(w.nodes.find(n=>n.id===edge.b))
        const span=a.distanceTo(b)
        const ray=new Raycaster(a,b.sub(a).normalize(),0,span)
        const hits=ray.intersectObjects(surfaces,false)
        assert.deepEqual(hits.map(h=>h.object.name),[],edge.id)
      }
      assert.deepEqual(w,before)
    }finally{
      group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
      group.clear()
    }
  })
}
