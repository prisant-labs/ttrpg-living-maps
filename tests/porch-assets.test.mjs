import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises'
import {ashbell,dry} from '../examples/settlements.mjs'
import {validate} from '../engine/settlements/model.mjs'
import {BoxGeometry, Group, Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {
  fitModule, inspectModule, moduleCache, moduleLimits, moduleManifest, readModuleManifest, studyFrameSocket
} from '../engine/settlements/porch/modules.mjs'
import {packModules, thresholdManifest} from '../engine/settlements/porch/modules-pack.mjs'

const permissions = {web:false,offline:true,source:false,redistribute:true}
const rights = {creator:'Fixture',rights:'Original test boxes',permissions,revision:1}
const digest = bytes => createHash('sha256').update(bytes).digest('hex')

// Portable indexed fixture, independent of Blender or any private model.
function fixture({width=1.2,height=2.2,kind='frame',blocked=false,edit=()=>{}}={}) {
  const positions = [], normals = [], uv = [], indices = []
  function box(w,h,x,y) {
    const g = new BoxGeometry(w,h,.2).translate(x,y,0)
    for (const i of g.index.array) indices.push(positions.length/3+i)
    positions.push(...g.attributes.position.array)
    normals.push(...g.attributes.normal.array)
    uv.push(...g.attributes.uv.array)
    g.dispose()
  }
  let spec = {}, bounds
  if (kind === 'frame') {
    spec = {opening:{width,height},anchors:{left:[-width/2,0,0],right:[width/2,0,0]}}
    for (const s of [-1,1]) box(.2,height,s*(width/2+.1),height/2)
    box(width+.4,.2,0,height+.1)
    if (blocked) box(.1,.2,0,1.5)
    bounds = {min:[-width/2-.2,0,-.1],max:[width/2+.2,height+.2,.1]}
  } else {
    box(width,height,width/2,height/2)
    bounds = {min:[0,0,-.1],max:[width,height,.1]}
    if (kind === 'leaf') spec = {opening:{width,height},anchors:{hinge:[-width/2-.1,0,.16]},
      sweep:{hinge:'left',radians:-Math.PI/2}}
  }
  const bufferViews = [], accessors = [], arrays = []
  let size = 0
  for (const [data,type] of [[positions,'VEC3'],[normals,'VEC3'],[uv,'VEC2'],[indices,'SCALAR']]) {
    const scalar = type === 'SCALAR'
    const array = scalar ? new Uint16Array(data) : new Float32Array(data)
    accessors.push({bufferView:arrays.length,componentType:scalar ? 5123 : 5126,
      type,count:data.length/(scalar ? 1 : type === 'VEC3' ? 3 : 2)})
    bufferViews.push({buffer:0,byteOffset:size,byteLength:array.byteLength})
    arrays.push(Buffer.from(array.buffer))
    size += array.byteLength
  }
  Object.assign(accessors[0],structuredClone(bounds))
  const doc = {asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2},indices:3,material:0}]}],
    materials:[{name:'timber'}],buffers:[{byteLength:size}],bufferViews,accessors}
  edit(doc,arrays)
  size = arrays.reduce((sum,b) => sum+b.length,0)
  const padding = (4-size%4)%4
  arrays.push(Buffer.alloc(padding))
  size += padding
  const text = Buffer.from(JSON.stringify(doc))
  const json = Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)])
  const words = (...values) => Buffer.from(new Uint32Array(values).buffer)
  const bytes = Buffer.concat([words(0x46546c67,2,28+json.length+size,json.length,0x4e4f534a),
    json,words(size,0x004e4942),...arrays])
  const manifest = moduleManifest([{id:'fixture',file:'fixture.glb',sha256:digest(bytes),kind,
    bounds,slots:['timber'],uvMetres:1,...rights,...spec}])
  const entry = manifest.entries[0]
  const socket = {kind,id:'threshold',position:[2,3,4],yaw:Math.PI/2,...spec}
  if (!spec.opening) socket.bounds = structuredClone(bounds)
  const pack = {manifest,files:{[entry.file]:bytes.toString('base64')}}
  return {bytes,entry,socket,pack}
}

test('named socket fit on three openings and a distinct rotated study, preserving input',async () => {
  for (const [width,height] of [[.9,2.2],[1.2,2.2],[1.8,2.2],[2,2.45]]) {
    const {entry,bytes,socket,pack} = fixture({width,height})
    const before = structuredClone({pack,socket})
    assert.equal((await inspectModule(entry,bytes)).triangles,36)
    assert.equal(fitModule(entry,socket).id,socket.id)
    const cache = moduleCache(pack,'offline'), scene = new Group()
    const root = await cache.mount(scene,'fixture',socket).ready
    const front = root.localToWorld(new Vector3(0,0,1))
    assert.ok(front.distanceTo(new Vector3(3,3,4)) < 1e-8)
    assert.deepEqual({pack,socket},before)
    cache.dispose()
    assert.equal(scene.children.length,0)
  }
})

test('survey frame attachments preserve real port, valley, dry and chalk door anchors',async () => {
  const size = {width:2,height:2.45}
  const {pack} = fixture(size)
  const load = async name => JSON.parse(await readFile(new URL('../examples/'+name+'.json',import.meta.url)))
  for (const world of [ashbell(),dry(),await load('port-settlement'),await load('trindle-chalk')]) {
    validate(world)
    const before = structuredClone(world)
    const scene = new Group(), cache = moduleCache(pack,'offline')
    assert.throws(() => studyFrameSocket(world,'no-such-door',size), /unknown/)
    for (const site of world.sites) for (const id of site.doors) {
      const {x,y,z} = world.nodes.find(n => n.id === id)
      const socket = studyFrameSocket(world,id,size)
      const root = await cache.mount(scene,'fixture',socket).ready
      assert.deepEqual(root.position.toArray(),[x,y,z])
      const normal = new Vector3(x-site.x,0,z-site.z).normalize()
      const front = new Vector3(0,0,1).applyQuaternion(root.quaternion)
      assert.ok(front.distanceTo(normal) < 1e-5)
    }
    assert.ok(scene.children.length)
    cache.dispose()
    assert.equal(scene.children.length,0)
    assert.deepEqual(world,before)
  }
})

test('manifest and socket reject missing evidence, axis, units, scale, width, volume and motion drift',() => {
  const {entry,socket,pack} = fixture()
  for (const patch of [{units:'ft'},{front:'-Z'},{up:'+Z'},{pivot:[0,1,0]},{revision:0},
    {creator:''},{rights:''},{permissions:{}},{slots:['a','a']},{uvMetres:0},{low:'fixture'},
    {file:'aux.glb'},{file:'https://host/x.glb'},{file:'../x.glb'},{file:'D:\\x.glb'},
    {file:'x.glb?abc'},{file:'data:bad.glb'},{sha256:'bad'},{fallback:'omit'}]) {
    assert.throws(() => moduleManifest([{...entry,...patch}]), /Module/)
  }
  assert.throws(() => readModuleManifest({...pack.manifest,version:2}), /version/)
  assert.throws(() => moduleManifest([entry,entry]), /duplicate/)
  for (const patch of [{opening:{width:1.21,height:2.2}},{opening:{width:1.2,height:2.19}},
    {scale:1.1},{yaw:NaN},{position:[Infinity,0,0]},{anchors:{left:[0,0,0]}},{kind:'leaf'}]) {
    assert.throws(() => fitModule(entry,{...socket,...patch}), /Module/)
  }
  for (const kind of ['stone','eave']) {
    const p = fixture({kind})
    fitModule(p.entry,p.socket)
    p.socket.bounds.max[1] -= .01
    assert.throws(() => fitModule(p.entry,p.socket), /volume/)
    delete p.socket.bounds
    assert.throws(() => fitModule(p.entry,p.socket), /volume/)
  }
  const leaf = fixture({kind:'leaf'})
  assert.throws(() => fitModule(leaf.entry,{...leaf.socket,sweep:{hinge:'slide',radians:0}}), /sweep/)
  assert.throws(() => fitModule({...leaf.entry,anchors:{hinge:[-.61,0,.16]}},leaf.socket), /clear opening/)
  const low = {...entry,id:'low',file:'low.glb'}
  const full = {...entry,low:low.id}
  assert.equal(moduleManifest([full,low]).entries[0].low,'low')
  assert.throws(() => moduleManifest([full,{...low,opening:{width:1.2,height:2.25}}]), /alternative/)
  assert.throws(() => moduleCache(pack,'web'), /permitted/)
  assert.throws(() => moduleCache(pack,'source'), /permitted/)
})

test('strict GLB profile refuses malformed, external or over-budget data even with a matching digest',async () => {
  for (const edit of [
    g => g.buffers[0].uri='https://host/model.bin',
    g => g.images=[{uri:'missing.png'}],
    g => g.textures=[{source:0}],
    g => g.extensionsUsed=['KHR_draco_mesh_compression'],
    g => g.nodes[0].extensions={},
    g => g.animations=[],
    g => g.nodes[0].scale=[.01,.01,.01],
    g => g.nodes[0].rotation=[1,0,0,0],
    g => g.nodes[0].matrix=[],
    g => g.materials[0].name='mystery',
    g => g.materials[0].pbrMetallicRoughness={baseColorTexture:{index:0}},
    g => g.materials[0].pbrMetallicRoughness={roughnessFactor:-1},
    g => g.bufferViews[1].byteOffset=0,
    g => g.bufferViews[2].byteLength++,
    g => g.buffers[0].byteLength--,
    g => g.accessors[0].count=999999,
    g => g.accessors[0].min[0]=-42,
    g => g.accessors[1].sparse={},
    g => g.meshes[0].primitives[0].mode=1,
    g => g.meshes[0].primitives[0].attributes.TEXCOORD_0=99,
    g => g.meshes[0].primitives=Array(moduleLimits.primitives+1).fill(g.meshes[0].primitives[0]),
    (_,a) => a[3].writeUInt16LE(a[3].readUInt16LE(2)),
    (_,a) => a[3].copy(a[3],6,0,6),
    (_,a) => a[0].writeFloatLE(NaN),
    (_,a) => a[1].fill(0),
    (_,a) => a[2].writeFloatLE(Infinity),
    (_,a) => a[3].writeUInt16LE(65535)
  ]) {
    const {entry,bytes} = fixture({edit})
    await assert.rejects(inspectModule(entry,bytes), /Module/, edit.toString())
  }
  const {entry,bytes} = fixture()
  await assert.rejects(inspectModule(entry,undefined), /missing/)
  await assert.rejects(inspectModule(entry,new Uint8Array(moduleLimits.bytes+1)), /oversized/)
  await assert.rejects(inspectModule({...entry,sha256:'0'.repeat(64)},bytes), /SHA/)
  await assert.rejects(inspectModule({...entry,lightMapUV:1},bytes), /secondary/)
  await assert.rejects(inspectModule({...entry,bounds:{min:[-8,0,-1],max:[8,24,1]}},bytes), /bounds/)
  for (const offset of [0,4,8,12,16,20+bytes.readUInt32LE(12),24+bytes.readUInt32LE(12)]) {
    const bad = Buffer.from(bytes)
    bad[offset] ^= 1
    await assert.rejects(inspectModule({...entry,sha256:digest(bad)},bad), /Module/)
  }
  const blocked = fixture({blocked:true})
  await assert.rejects(inspectModule(blocked.entry,blocked.bytes), /obstructed/)
  const wider = fixture({width:1.201})
  await assert.rejects(inspectModule({...wider.entry,opening:entry.opening,anchors:entry.anchors},
    wider.bytes), /frame span/)
  await assert.rejects(inspectModule({...entry,triangles:99},bytes), /count mismatch/)
  const over = fixture({edit(g,arrays) {
    const size = (moduleLimits.triangles+1)*6
    g.buffers[0].byteLength += size-arrays[3].length
    g.bufferViews[3].byteLength = size
    g.accessors[3].count = size/2
    arrays[3] = Buffer.alloc(size)
  }})
  await assert.rejects(inspectModule(over.entry,over.bytes), /accessor range/)
  const immutable = inspectModule(entry,bytes)
  bytes.fill(0)
  assert.equal((await immutable).triangles,36)
})

test('concurrent mounts share one parse and last-user disposal, with private leaf transforms',async t => {
  const parse = t.mock.method(GLTFLoader.prototype,'parseAsync')
  const network = t.mock.method(globalThis,'fetch',() => assert.fail('unexpected request'))
  const {pack,socket} = fixture({kind:'leaf'})
  const scene = new Group(), cache = moduleCache(pack,'offline')
  const first = cache.mount(scene,'fixture',socket)
  const second = cache.mount(scene,'fixture',socket)
  assert.equal(scene.children.length,0)
  first.setOpen(true)
  const [a,b] = await Promise.all([first.ready,second.ready])
  assert.equal(parse.mock.callCount(),1)
  assert.equal(network.mock.callCount(),0)
  assert.equal(a.children[0].rotation.y,-Math.PI/2)
  assert.equal(b.children[0].rotation.y,0)
  assert.deepEqual(b.children[0].position.toArray(),socket.anchors.hinge)
  const mesh = a.getObjectByProperty('isMesh',true)
  const other = b.getObjectByProperty('isMesh',true)
  assert.notEqual(mesh,other)
  assert.equal(mesh.geometry,other.geometry)
  assert.equal(mesh.material,other.material)
  const released = []
  for (const resource of [mesh.geometry,mesh.material]) {
    resource.addEventListener('dispose',() => released.push(resource))
  }
  first.dispose()
  first.dispose()
  assert.deepEqual(scene.children,[b])
  assert.equal(released.length,0)
  cache.dispose()
  second.dispose()
  assert.equal(scene.children.length,0)
  assert.deepEqual(released,[mesh.geometry,mesh.material])
  assert.throws(() => cache.mount(scene,'fixture',socket), /closed/)
})

test('retiring a profile before verification skips parse and stale failures never reach another world',async t => {
  const parse = t.mock.method(GLTFLoader.prototype,'parseAsync')
  const {pack,socket} = fixture()
  const old = new Group(), current = new Group()
  const cache = moduleCache(pack,'offline')
  const stale = cache.mount(old,'fixture',socket)
  cache.dispose()
  assert.equal(await stale.ready,null)
  assert.equal(parse.mock.callCount(),0)
  const next = moduleCache(pack,'offline')
  const cancelled = next.mount(old,'fixture',socket)
  const live = next.mount(current,'fixture',socket)
  cancelled.dispose()
  assert.equal(await cancelled.ready,null)
  assert.equal(await live.ready,current.children[0])
  assert.equal(old.children.length,0)
  assert.equal(parse.mock.callCount(),1)
  next.dispose()
})

test('late parser completion releases orphan resources exactly once without attaching',async t => {
  const original = GLTFLoader.prototype.parseAsync
  const started = Promise.withResolvers(), resume = Promise.withResolvers()
  let freed = 0
  t.mock.method(GLTFLoader.prototype,'parseAsync',async function(...args) {
    const gltf = await original.apply(this,args)
    gltf.scene.traverse(m => {
      if (m.isMesh) m.geometry.addEventListener('dispose',() => freed++)
    })
    started.resolve()
    await resume.promise
    return gltf
  })
  const {pack,socket} = fixture()
  const old = new Group(), current = new Group(), cache = moduleCache(pack,'offline')
  const retired = cache.mount(old,'fixture',socket)
  await started.promise
  retired.dispose()
  const active = cache.mount(current,'fixture',socket)
  resume.resolve()
  assert.equal(await retired.ready,null)
  assert.ok(await active.ready)
  assert.equal(old.children.length,0)
  assert.equal(current.children.length,1)
  assert.equal(freed,1)
  cache.dispose()
  assert.equal(freed,2)
})

test('missing, corrupt or remote packed bytes cannot reach Three or disturb the fallback',async t => {
  const parse = t.mock.method(GLTFLoader.prototype,'parseAsync')
  const {pack,socket} = fixture()
  const scene = new Group(), original = new Group()
  scene.add(original)
  for (const bad of [{...pack,files:{}},{...pack,files:{'fixture.glb':'AAAA'}},
    fixture({edit:g => g.buffers[0].uri='https://host/a.bin'}).pack]) {
    const cache = moduleCache(bad,'offline')
    await assert.rejects(cache.mount(scene,'fixture',socket).ready, /Module/)
    assert.deepEqual(scene.children,[original])
    cache.dispose()
  }
  assert.equal(parse.mock.callCount(),0)
})

test('offline pack verifies catalog, files, low detail references and rights before bundling',async () => {
  const {entry,bytes} = fixture()
  const catalog = {revision:1,up:'+Y',front:'+Z',units:'m',
    openings:{120:{...entry.opening,...entry.anchors,eave:[0,2.44,0]}},
    modules:[{id:'frame-120',file:'frame-120.glb',sha256:entry.sha256,
      materials:entry.slots,bytes:bytes.length,triangles:36,...entry.bounds}]}
  const manifest = thresholdManifest(catalog,rights)
  assert.throws(() => thresholdManifest({...catalog,front:'-Y'},rights), /axes/)
  const directory = await mkdtemp('./modules-test-')
  const path = directory+'/frame-120.glb'
  try {
    await assert.rejects(packModules(directory,manifest,'offline'), /ENOENT/)
    await writeFile(path,bytes)
    await assert.rejects(packModules(directory,manifest,'web'), /permitted/)
    const pack = await packModules(directory,manifest,'offline')
    assert.equal(pack.reports[0].triangles,36)
    assert.deepEqual(Buffer.from(pack.files['frame-120.glb'],'base64'),bytes)
    await writeFile(path,bytes.subarray(1))
    await assert.rejects(packModules(directory,manifest,'offline'), /SHA/)
  } finally {
    await rm(directory,{recursive:true,force:true})
  }
})
