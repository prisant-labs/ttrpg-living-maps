import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {BoxGeometry,Mesh,Raycaster,Vector3} from 'three'
import {ashbell,dry} from '../examples/settlements.mjs'
import {compose} from '../engine/settlements/scene.mjs'
import {route,edit} from '../engine/settlements/model.mjs'
import {length} from '../engine/settlements/walk.mjs'

function eye(node) {
  return new Vector3(node.x,node.y+1.65,node.z)
}

// Ray through each modeled centerline at walking eye height. A solid door,
// intersecting terrace or rogue prop must fail even when a route exists on paper.
function port() {
  return JSON.parse(readFileSync(new URL('../examples/port-settlement.json',import.meta.url),'utf8'))
}
function trindle(){
  return JSON.parse(readFileSync(new URL('../examples/trindle-chalk.json',import.meta.url),'utf8'))
}
for(const settlement of [ashbell,dry,port,trindle]){
  test(settlement.name+' • common settlement geometry and walk',()=>{
    const w=settlement(),before=structuredClone(w)
    const {scene,camera,aim,dispose}=compose(w)
    try {
      scene.updateMatrixWorld()
      const byId=new Map(w.nodes.map(n=>[n.id,n]))
      const surfaces=scene.children.filter(m=>m.isMesh&&!m.material.isShaderMaterial)
      for(const m of surfaces){
        assert.ok(m.geometry.attributes.position.array.every(Number.isFinite))
        assert.ok(m.geometry.attributes.normal.array.every(Number.isFinite))
      }
      assert.equal(!!w.water.length,!!scene.getObjectByName('water'))
      for(const edge of w.edges) {
        const a=eye(byId.get(edge.a)),b=eye(byId.get(edge.b)),span=a.distanceTo(b)
        const ray=new Raycaster(a,b.sub(a).normalize(),0,span)
        const hits=ray.intersectObjects(surfaces,false)
        assert.deepEqual(hits.map(hit=>hit.object.name),[],edge.id)
      }
      for(const target of w.targets){
        const path=route(w,target)
        aim({mode:'walk',path,distance:length(path)},1.5)
        assert.ok(camera.position.distanceTo(eye(byId.get(target)))<1e-5)
        const look=camera.getWorldDirection(new Vector3())
        assert.ok(look.dot(eye(byId.get(target)).sub(eye(path.at(-2))).normalize())>.9)
        aim({mode:'walk',path,zoom:2},1.3)
        assert.equal(camera.fov,40)
        aim({mode:'walk',path,zoom:.65},1.3)
        assert.equal(camera.fov,90)
      }
      for(const {id} of w.edges.filter(e=>e.kind==='bridge')){
        const gate=scene.getObjectByName('Closure '+id)
        aim({closed:[id],dusk:true},.6)
        assert.equal(gate.visible,true)
        aim({closed:[]},1.2)
        assert.equal(gate.visible,false)
      }
      assert.deepEqual(w,before)
    } finally {
      dispose()
      assert.equal(scene.children.length,0)
    }
  })
}

test('eye ray catches an obstruction even on a routable street',()=>{
  const w=ashbell()
  const [a,b]=route(w,w.targets[0])
  const {scene,dispose}=compose(w)
  try{
    const obstruction=new Mesh(new BoxGeometry(.1,2,2))
    obstruction.position.copy(eye(a).lerp(eye(b),.5))
    scene.add(obstruction)
    scene.updateMatrixWorld()
    const ray=new Raycaster(eye(a),eye(b).sub(eye(a)).normalize(),0,eye(a).distanceTo(eye(b)))
    const surfaces=scene.children.filter(m=>m.isMesh&&!m.material.isShaderMaterial)
    assert.equal(ray.intersectObjects(surfaces,false)[0].object,obstruction)
  }finally{dispose()}
})

test('roof edit changes the built geometry without moving its shell or survey',()=>{
  const world=ashbell(),site=world.sites[0]
  const profiles=[]
  for(const culture of ['elven','dwarven','gnomish']){
    const edited=edit(world,site.id,{culture})
    assert.deepEqual(edited.nodes,world.nodes)
    const {scene,dispose}=compose(edited)
    profiles.push(scene.getObjectByName('roof').geometry.index.count)
    dispose()
  }
  assert.equal(new Set(profiles).size,3)
})

test('reject malformed data and unbounded detail before allocating WebGL resources',()=>{
  const w=ashbell()
  assert.throws(()=>compose({...w,land:[]}),/survey/)
  const sites=w.sites.map(s=>({...s,floors:10,w:1000,doors:[]}))
  assert.throws(()=>compose({...w,sites,nodes:[],edges:[],targets:[],start:null}),/preview budget/)
})
