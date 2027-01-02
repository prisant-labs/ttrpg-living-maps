import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Box3, Vector3} from 'three'

const root=new URL('../assets/threshold/',import.meta.url)
const kit=JSON.parse(readFileSync(new URL('manifest.json',root)))
const near=(a,b)=>Math.abs(a-b)<1e-5

function bytes(entry) {
  const data=readFileSync(new URL(entry.file,root))
  assert.equal(data.length,entry.bytes)
  assert.equal(createHash('sha256').update(data).digest('hex'),entry.sha256)
  return data
}

async function load(entry) {
  const data=bytes(entry)
  const json=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)))
  for(const key of ['extensionsUsed','extensionsRequired','images','animations','cameras','skins'])
    assert.equal(json[key],undefined)
  assert.equal(json.buffers.length,1)
  assert.equal(json.buffers[0].uri,undefined)
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer,'')
  let triangles=0
  const slots=[]
  scene.traverse(o=>{
    if(!o.isMesh)return
    assert.ok(o.matrixWorld.equals(scene.matrixWorld))
    slots.push(o.material.name)
    const {position,normal,uv}=o.geometry.attributes
    assert.equal(normal.count,position.count)
    assert.equal(uv.count,position.count)
    for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
    for(let i=0;i<normal.count;i++)assert.ok(near(new Vector3().fromBufferAttribute(normal,i).length(),1))
    const {index}=o.geometry
    assert.ok(index.array.every(i=>i<position.count))
    triangles+=index.count/3
  })
  assert.equal(triangles,entry.triangles)
  assert.deepEqual(slots,entry.slots)
  const bounds=new Box3().setFromObject(scene)
  for(const [i,v] of [bounds.min,bounds.max].entries())
    assert.ok(v.toArray().every((n,k)=>near(n,entry.bounds[i][k])))
  return scene
}

// Rotated vertices measured back in the door frame. Each triangle has to lie
// wholly to one side of the aperture, flush with the floor, or above the head.
function clear(scene,{width,height},angle) {
  const pivot=new Vector3(18,3,-29)
  scene.rotation.y=angle
  scene.position.copy(pivot)
  scene.updateMatrixWorld()
  let pass=true
  scene.traverse(o=>{
    if(!o.isMesh)return
    const {attributes:{position},index}=o.geometry
    const axis=new Vector3(0,1,0)
    for(let i=0;i<index.count;i+=3){
      const tri=[0,1,2].map(j=>new Vector3().fromBufferAttribute(position,index.getX(i+j))
        .applyMatrix4(o.matrixWorld).sub(pivot).applyAxisAngle(axis,-angle))
      const edge=width/2-1e-5
      if(!(tri.every(p=>p.x<=-edge)||tri.every(p=>p.x>=edge)||
           tri.every(p=>p.y<=1e-5)||tri.every(p=>p.y>=height-1e-5)))pass=false
    }
  })
  return pass
}

test('Original modules retain physical clearance and material slots at either detail level',async()=>{
  assert.deepEqual(kit.frames.map(f=>f.width).sort(),[.9,1.2,1.8,2])
  for(const f of kit.frames){
    assert.equal(f.height,f.width===2?2.45:2.2)
    const [high,low,eave]=await Promise.all([f.high,f.low,f.eave].map(load))
    assert.ok(f.low.triangles<f.high.triangles/10)
    for(const scene of [high,low,eave])for(const angle of [0,.73,-Math.PI/2])
      assert.ok(clear(scene,f,angle))
    assert.ok(!clear(low,{...f,width:f.width+.035},0))
    assert.ok(!clear(high,{...f,height:f.height+.01},.47))
    assert.ok(f.plan.every(([x,,width])=>Math.abs(x)-width/2>=f.width/2-1e-5))
    // Omitting the detachable eave leaves the same full-size doorway.
    assert.ok(clear(high,f,.47))
  }
  await load(kit.stone)
})

test('A hinged visual trial stays separate from the sliding survey leaves',async()=>{
  const f=kit.frames.find(f=>f.width===1.8)
  const leaf=await load(kit.leaf)
  const half=f.width/2
  for(const side of [-1,1]){
    const hinge=side*half
    leaf.position.x=hinge
    leaf.scale.x=-side
    for(const degrees of [0,15,30,45,60,75,90]){
      leaf.rotation.y=side*degrees*Math.PI/180
      const {min,max}=new Box3().setFromObject(leaf,true)
      assert.ok(min.y>=0&&max.y<=f.height)
      assert.ok(min.z>=-.081&&max.z<=half+.01)
      if(degrees===0)assert.ok(side<0?max.x<0:min.x>0)
      if(degrees===90)assert.ok(side<0?max.x<-.8:min.x>.8)
    }
  }
})

test('Tangent normal and cavity bake use a padded atlas on the measured low frame only',async()=>{
  for(const map of Object.values(kit.maps)){
    const data=bytes(map)
    assert.equal(data.toString('ascii',1,4),'PNG')
    assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],[512,512])
  }
  const mesh=await load(kit.frames.find(f=>f.width===2).low)
  const islands=[]
  mesh.traverse(o=>{
    if(!o.isMesh)return
    const {attributes:{uv,uv1},index}=o.geometry
    assert.ok(uv1)
    for(let i=0;i<index.count;i+=6){
      const ids=[...index.array.slice(i,i+6)]
      assert.equal(new Set(ids).size,4)
      const xs=ids.map(j=>512*uv.getX(j)), ys=ids.map(j=>512*uv.getY(j))
      const a=Math.min(...xs), b=Math.max(...xs), c=Math.min(...ys), d=Math.max(...ys)
      assert.ok(a>=5&&b<=507&&c>=5&&d<=507)
      for(const [u,v,w,h] of islands)assert.ok(u>=b+10||v<=a-10||w>=d+10||h<=c-10)
      islands.push([a,b,c,d])
    }
  })
  assert.equal(islands.length,36)
})
