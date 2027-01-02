import {Box3, Triangle, Vector3} from 'three'
import {checkEntry, fields, requireModule as check, vector} from './modules-manifest.mjs'

// Deliberately small static export profile. Validate the very bytes given to
// GLTFLoader. No URI, texture or compressed resource can enter its parser.
export const moduleLimits = Object.freeze({
  bytes:512*1024, json:64*1024, triangles:6000, vertices:18000,
  primitives:32, textures:0, pack:8*1024*1024
})

function chunks(bytes) {
  const view = new DataView(bytes.buffer)
  const uint = offset => view.getUint32(offset,true)
  check(bytes.length >= 32 && uint(0) === 0x46546c67 && uint(4) === 2 &&
    uint(8) === bytes.length, 'invalid GLB header')
  const length = uint(12), end = 20 + length
  check(length <= moduleLimits.json && length%4 === 0 && end+8 < bytes.length &&
    uint(16) === 0x4e4f534a, 'invalid JSON chunk')
  check(uint(end+4) === 0x004e4942 && uint(end)%4 === 0 &&
    end + 8 + uint(end) === bytes.length, 'expected one BIN chunk')
  const source = new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(20,end))
  return {json:JSON.parse(source),bin:bytes.subarray(end+8)}
}

function count(n,max) {
  return Number.isSafeInteger(n) && n > 0 && n <= max
}

function list(array,max) {
  return Array.isArray(array) && count(array.length,max)
}

function index(array,i) {
  check(Number.isInteger(i) && i >= 0 && i < array.length, 'invalid reference')
  return array[i]
}

function label(o) {
  check(o.name === undefined || (typeof o.name === 'string' && o.name.length <= 128), 'name')
}

function schema(g,entry) {
  fields(g,['asset','scene','scenes','nodes','meshes','materials','buffers','bufferViews','accessors'],
    'GLB root (no images, extensions or animation)')
  fields(g.asset,['version','generator','copyright'],'asset')
  check(g.asset.version === '2.0' && [g.asset.generator,g.asset.copyright]
    .every(s => s === undefined || typeof s === 'string'), 'glTF version or attribution')
  check(g.scene === 0 && list(g.scenes,1) && list(g.nodes,1) && list(g.meshes,1), 'single static mesh required')
  const [scene] = g.scenes, [node] = g.nodes, [mesh] = g.meshes
  fields(scene,['name','nodes'],'scene')
  fields(node,['name','mesh','translation','rotation','scale'],'node')
  fields(mesh,['name','primitives'],'mesh')
  for (const item of [scene,node,mesh]) label(item)
  check(list(scene.nodes,1) && scene.nodes[0] === 0 && node.mesh === 0, 'disconnected mesh')
  for (const [key,expected] of Object.entries({translation:[0,0,0],scale:[1,1,1],rotation:[0,0,0,1]})) {
    if (key in node) check(vector(node[key],expected.length) &&
      expected.every((x,i) => x === node[key][i]), 'apply node transforms before export')
  }
  check(list(mesh.primitives,moduleLimits.primitives), 'primitive count')
  check(list(g.materials,32) && g.materials.length === entry.slots.length, 'material count')
  const slots = new Set(entry.slots)
  for (const m of g.materials) {
    fields(m,['name','doubleSided','pbrMetallicRoughness','alphaMode','emissiveFactor'],'material')
    check(slots.delete(m.name), 'material slot mismatch')
    check((m.doubleSided === undefined || typeof m.doubleSided === 'boolean') &&
      (m.alphaMode === undefined || m.alphaMode === 'OPAQUE'), 'opaque material required')
    const p = m.pbrMetallicRoughness === undefined ? {} : m.pbrMetallicRoughness
    fields(p,['baseColorFactor','metallicFactor','roughnessFactor'],'material factors')
    for (const v of [p.metallicFactor,p.roughnessFactor]) {
      check(v === undefined || (Number.isFinite(v) && v >= 0 && v <= 1), 'material value')
    }
    for (const [v,n] of [[p.baseColorFactor,4],[m.emissiveFactor,3]]) {
      check(v === undefined || (vector(v,n,1) && v.every(x => x >= 0)), 'material color')
    }
    check(!p.baseColorFactor || p.baseColorFactor[3] === 1, 'opaque base color')
  }
  return mesh.primitives
}

function offset(value) {
  if (value === undefined) return 0
  check(Number.isInteger(value) && value >= 0 && value < moduleLimits.bytes, 'byte offset')
  return value
}

// Tightly packed accessors only. Reuse is allowed, overlapping views are not.
function buffers(g,bin) {
  check(list(g.buffers,1) && list(g.bufferViews,640) && list(g.accessors,640), 'buffer count')
  const [buffer] = g.buffers
  fields(buffer,['byteLength','name'],'local buffer')
  label(buffer)
  const size = buffer.byteLength
  check(count(size,bin.length) && bin.length-size <= 3 &&
    bin.subarray(size).every(x => x === 0), 'buffer length or padding')
  const spans = g.bufferViews.map(v => {
    fields(v,['name','buffer','byteOffset','byteLength','target'],'bufferView')
    label(v)
    const start = offset(v.byteOffset)
    check(v.buffer === 0 && start%4 === 0 && count(v.byteLength,size-start), 'bufferView range')
    return {start,end:start+v.byteLength}
  }).sort((a,b) => a.start-b.start)
  let cursor = 0
  for (const {start,end} of spans) {
    check(start === Math.ceil(cursor/4)*4 && bin.subarray(cursor,start).every(x => x === 0),
      'overlap, unused bytes or invalid padding')
    cursor = end
  }
  check(bin.length-cursor <= 3 && bin.subarray(cursor).every(x => x === 0), 'trailing data')
  const used = new Map(), views = new Set()
  function read(i,type) {
    const a = index(g.accessors,i)
    if (used.has(i)) {
      check(used.get(i).type === type, 'accessor type mismatch')
      return used.get(i).data
    }
    fields(a,['name','bufferView','byteOffset','componentType','count','type','min','max','normalized'],'accessor')
    label(a)
    const v = index(g.bufferViews,a.bufferView)
    const scalar = type === 'SCALAR', width = scalar ? 1 : type === 'VEC2' ? 2 : 3
    const array = scalar ? (a.componentType === 5123 ? Uint16Array : Uint32Array) : Float32Array
    check(a.type === type && (a.normalized === undefined || a.normalized === false) &&
      (scalar ? [5123,5125].includes(a.componentType) : a.componentType === 5126) &&
      (v.target === undefined || v.target === (scalar ? 34963 : 34962)), 'accessor format')
    check(count(a.count,scalar ? moduleLimits.triangles*3 : moduleLimits.vertices) &&
      offset(a.byteOffset) === 0 && v.byteLength === a.count*width*array.BYTES_PER_ELEMENT &&
      !views.has(a.bufferView), 'accessor range or reuse')
    const data = new array(bin.buffer,bin.byteOffset+offset(v.byteOffset),a.count*width)
    const min = Array(width).fill(Infinity), max = Array(width).fill(-Infinity)
    for (let k = 0; k < data.length; k++) {
      const x = data[k], j = k%width
      check(Number.isFinite(x) && Math.abs(x) <= (scalar ? moduleLimits.vertices : 100), 'attribute value')
      min[j] = Math.min(min[j],x)
      max[j] = Math.max(max[j],x)
    }
    for (const [key,limits] of [['min',min],['max',max]]) {
      if (key in a) check(vector(a[key],width,moduleLimits.vertices) &&
        limits.every((x,j) => Math.abs(x-a[key][j]) <= (scalar ? 0 : .0001)), 'accessor extrema')
    }
    views.add(a.bufferView)
    used.set(i,{type,data})
    return data
  }
  return {read, complete(){
    check(used.size === g.accessors.length && views.size === g.bufferViews.length, 'unused buffer data')
  }}
}

function geometry(entry,{json:g,bin}) {
  const parts = schema(g,entry)
  const {read,complete} = buffers(g,bin)
  const box = new Box3(), tri = new Triangle(), used = new Set()
  // Allow 0.1 mm for exporter precision at flush sills and jambs.
  const tolerance = .0001
  const half = entry.opening?.width/2
  const passage = entry.kind === 'frame' && new Box3(
    new Vector3(-half+tolerance,tolerance,-101),
    new Vector3(half-tolerance,entry.opening.height-tolerance,101))
  // An empty rectangle alone would also accept a wider, mislabeled surround.
  // Require jambs and lintel to meet the three measured midpoints.
  const contacts = passage ? [[-half,entry.opening.height/2],[half,entry.opening.height/2],
    [0,entry.opening.height]].map(([x,y]) => new Box3(
    new Vector3(x-tolerance,y-tolerance,-101),new Vector3(x+tolerance,y+tolerance,101))) : []
  let vertices = 0, triangles = 0, uv1 = true
  for (const p of parts) {
    fields(p,['attributes','indices','material','mode'],'primitive')
    check(p.mode === undefined || p.mode === 4, 'non-triangle primitive')
    used.add(index(g.materials,p.material))
    const a = p.attributes
    fields(a,['POSITION','NORMAL','TEXCOORD_0','TEXCOORD_1'],'attributes')
    const position = read(a.POSITION,'VEC3'), normal = read(a.NORMAL,'VEC3')
    const uv = read(a.TEXCOORD_0,'VEC2'), indices = read(p.indices,'SCALAR')
    const count = position.length/3
    vertices += count
    triangles += indices.length/3
    check(vertices <= moduleLimits.vertices && indices.length%3 === 0 &&
      triangles <= moduleLimits.triangles, 'geometry budget or incomplete triangle')
    check(g.accessors[a.POSITION].min && g.accessors[a.POSITION].max &&
      position.length === normal.length && uv.length === count*2, 'missing bounds or attribute mismatch')
    if ('TEXCOORD_1' in a) {
      const second = read(a.TEXCOORD_1,'VEC2')
      check(second.length === count*2 && second.every(x => x >= 0 && x <= 1), 'secondary UV')
    }
    else uv1 = false
    for (let i = 0; i < normal.length; i += 3) {
      check(Math.abs(Math.hypot(normal[i],normal[i+1],normal[i+2])-1) < .002, 'normal length')
    }
    const faces = new Set()
    check(new Set(indices).size === count, 'unused vertices')
    for (let i = 0; i < indices.length; i += 3) {
      check(indices[i] < count && indices[i+1] < count && indices[i+2] < count, 'triangle index')
      tri.a.fromArray(position,3*indices[i])
      tri.b.fromArray(position,3*indices[i+1])
      tri.c.fromArray(position,3*indices[i+2])
      check(tri.getArea() > 5e-11, 'degenerate triangle')
      const key = indices.slice(i,i+3).sort().join(',')
      check(!faces.has(key), 'repeated triangle')
      faces.add(key)
      box.expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c)
      check(!passage || !passage.intersectsTriangle(tri), 'obstructed opening')
      for (let j = contacts.length-1; j >= 0; j--) {
        if (contacts[j].intersectsTriangle(tri)) contacts.splice(j,1)
      }
    }
  }
  complete()
  check(used.size === g.materials.length, 'unused material')
  check(uv1 || !entry.lightMapUV, 'missing secondary UV')
  const min = box.min.toArray(), max = box.max.toArray()
  check(min.every((x,i) => Math.abs(entry.bounds.min[i]-x) <= tolerance &&
    Math.abs(entry.bounds.max[i]-max[i]) <= tolerance), 'measured bounds mismatch')
  if (passage) check(!contacts.length && min[0] < -half && max[0] > half && min[1] <= tolerance &&
    max[1] >= entry.opening.height, 'insufficient frame span')
  return {vertices,triangles,primitives:parts.length,textures:0,uv1,min,max}
}

export async function verifiedModule(entry, input) {
  const e = checkEntry(structuredClone(entry))
  check((input instanceof Uint8Array || input instanceof ArrayBuffer) &&
    count(input.byteLength,moduleLimits.bytes), 'missing or oversized GLB')
  // Snapshot even a Node Buffer (Buffer.slice would still alias the caller).
  const bytes = new Uint8Array(input instanceof ArrayBuffer ? new Uint8Array(input) : input)
  const digest = await crypto.subtle.digest('SHA-256',bytes)
  const hash = Array.from(new Uint8Array(digest),b => b.toString(16).padStart(2,'0')).join('')
  check(hash === e.sha256, 'SHA-256 mismatch')
  const report = {id:e.id,revision:e.revision,sha256:hash,bytes:bytes.length,...geometry(e,chunks(bytes))}
  for (const key of ['bytes','triangles']) {
    check(!(key in e) || e[key] === report[key], 'declared count mismatch')
  }
  return {report,buffer:bytes.buffer}
}

export async function inspectModule(entry, bytes) {
  return (await verifiedModule(entry,bytes)).report
}
