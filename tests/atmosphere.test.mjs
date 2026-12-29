import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { generate, edit } from '../engine/generation/world.mjs'
import { toWorld } from '../engine/geography/coordinates.mjs'
import { project, size } from '../engine/animation/exposure.mjs'
import { channel } from '../engine/animation/river.mjs'
import { climate } from '../engine/animation/light.mjs'
import { localMotion } from '../engine/animation/wildlife.mjs'
import { vents } from '../engine/geography/roofs.mjs'

function cell(map,x,z) {
  const index=value=>Math.floor(value*2+size/2)
  const start=(index(z)*size+index(x))*4
  return map.slice(start,start+4)
}

function close(a,b) {
  assert.ok(Math.abs(a-b)<.0001,`${a} does not match ${b}`)
}

for (const kind of ['canopy','forge','port']) {
  test(kind+' river joins the surveyed lip and follows a free fall into the lower reach',()=>{
    const w=generate(kind)
    const {upper,lower,fall,impact,duration}=channel(w)
    const {fallZ,top,water,samples}=w.river
    const lip=samples.find(s=>s.z===fallZ)
    for (const geometry of [upper,fall,lower]) {
      const pos=geometry.getAttribute('position')
      assert.ok(pos.array.every(Number.isFinite))
      assert.ok(geometry.index.array.every(index=>index<pos.count))
      assert.equal(geometry.index.count%3,0)
    }
    const upperEdge=upper.getAttribute('position')
    const lowerEdge=lower.getAttribute('position')
    const curtain=fall.getAttribute('position')
    const t=fall.getAttribute('uv')
    close(upperEdge.getZ(upperEdge.count-1),fallZ)
    close(upperEdge.getY(upperEdge.count-1),top)
    close(upperEdge.getX(upperEdge.count-1),lip.x+lip.width/2+1.5)
    close(lowerEdge.getZ(0),fallZ)
    close(lowerEdge.getY(0),water)
    assert.equal(lowerEdge.getZ(lowerEdge.count-1)>samples.at(-1).z,kind==='port')
    assert.ok(impact.z>fallZ&&impact.z<fallZ+10)
    close(impact.y,water)
    for (let i=0;i<curtain.count;i++) {
      const elapsed=t.getY(i)*duration
      close(curtain.getY(i),top-16.085*elapsed**2)
      if (!elapsed) close(curtain.getZ(i),fallZ)
    }
    for (const mesh of [upper,lower,fall]) mesh.dispose()
  })

  test(kind+' shelter, lighting and ambient shade move with rotated doors and extensions',()=>{
    const world=generate(kind)
    const snapshot=structuredClone(world)
    for (const id of ['west','east']) {
      const changed=edit(world,id,{w:40,d:36,bay:-7,wing:true})
      const {cover,light,lamps}=project(changed)
      const b=changed.buildings.find(b=>b.id===id)
      const depth=b.d/2
      const roof=(u,v)=>cell(cover,...toWorld(b,u,v))[0]/2
      assert.ok(roof(-7,depth+3.1)>b.base+8)
      assert.equal(roof(0,depth+3.1),0)
      assert.ok(roof(0,-depth-11)>b.base+8)
      assert.equal(roof(12,-depth-11),0)
      for (const side of [-1,1]) {
        const [x,z]=toWorld(b,b.bay+side*3.82,depth+1.2)
        const [altitude,power]=cell(light,x,z)
        assert.ok(power>245)
        assert.ok(Math.abs(altitude/2-(b.base+6.45))<=.251)
        assert.ok(lamps.some(p=>p[0]===x&&p[2]===z))
      }
      assert.equal(cell(cover,0,0)[2],255)
      const tree=changed.trees[0]
      const shade=cell(cover,tree.x,tree.z)
      assert.ok(shade[1]>0)
      assert.ok(Math.abs(shade[3]/2-tree.y)<.26)
    }
    assert.deepEqual(world,snapshot)
  })
}

test('each site has repeatable local motion and forge sparks follow edited vents',()=>{
  for (const kind of ['canopy','forge','port']) {
    const w=generate(kind,'birch-2',{west:{w:32,d:28}})
    const seconds={value:4}
    const original=localMotion(w,{seconds})
    const repeat=localMotion(w,{seconds})
    const pos=original.geometry.getAttribute('position')
    assert.ok(pos.count>0)
    assert.equal(original.material.uniforms.seconds,seconds)
    for (const [name,attr] of Object.entries(original.geometry.attributes)) {
      assert.ok(attr.array.every(Number.isFinite))
      assert.deepEqual(attr.array,repeat.geometry.getAttribute(name).array)
    }
    if (kind==='forge') {
      const b=w.buildings[0]
      const [u,h,v]=vents(b)[0]
      const [x,z]=toWorld(b,u,v)
      close(pos.getX(0),x)
      close(pos.getZ(0),z)
      assert.ok(pos.getY(0)>b.base+h)
    }
    for (const item of [original,repeat]) {
      item.geometry.dispose()
      item.material.dispose()
    }
  }
})

test('changing weather, pausing and reloading release old resources and retain kit hooks',()=>{
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(53,1.6,.16,1350)
  const renderer={shadowMap:{needsUpdate:false},domElement:{height:850}}
  const sky=new T.HemisphereLight(), sun=new T.DirectionalLight(), group=new T.Group()
  scene.add(sky,sun,sun.target,group)
  const mat=new T.MeshLambertMaterial({vertexColors:true})
  const original=mat.onBeforeCompile
  const geometry=new T.BoxGeometry()
  group.add(new T.Mesh(geometry,mat))
  const api=climate({scene,renderer,camera,sky,sun,group})
  api.load(generate('canopy'))
  const oldRiver=scene.getObjectByName('River and falls')
  let freed=0
  oldRiver.traverse(m=>m.geometry?.addEventListener('dispose',()=>freed++))
  const shader={...T.ShaderLib.lambert,uniforms:{}}
  mat.onBeforeCompile(shader,renderer)
  const {crossingLights,crossingStorm,crossingTime}=shader.uniforms
  const oldLight=crossingLights.value.image.data
  api.load(generate('port'))
  assert.equal(freed,oldRiver.children.length)
  assert.notEqual(oldLight,crossingLights.value.image.data)
  const river=scene.getObjectByName('River and falls')
  assert.equal(river.children[0].material.uniforms.seconds,crossingTime)
  const firstFrame=river.children[0].geometry
  for (const m of ['day','dusk','rain','day']) {
    api.set(m)
    api.draw({eye:25},15.5)
    assert.equal(crossingStorm.value,m==='rain'?1:0)
    assert.equal(crossingTime.value,15.5)
    assert.ok(scene.fog.density>0)
    const color=scene.fog.color.clone()
    api.draw({eye:25},15.5)
    assert.ok(scene.fog.color.equals(color))
    assert.equal(firstFrame,river.children[0].geometry)
  }
  assert.throws(()=>api.set('unknown'))
  api.dispose()
  assert.equal(scene.fog,null)
  assert.equal(scene.children.length,4)
  assert.equal(mat.onBeforeCompile,original)
  geometry.dispose()
  mat.dispose()
})
