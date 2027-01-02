import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {verifyModule} from '../engine/settlements/modules.mjs'

const root=new URL('../assets/threshold/',import.meta.url)
const kit=JSON.parse(readFileSync(new URL('manifest.json',root)))
const load=entry=>readFileSync(new URL(entry.file,root))
const frame=kit.frames[0].high

// Recompute the digest after tampering to test the structural gate independently.
function change(edit){
  const data=load(frame)
  const size=data.readUInt32LE(12)
  const g=JSON.parse(data.toString('utf8',20,20+size))
  const bin=data.subarray(28+size)
  edit(g,bin)
  const json=Buffer.from(JSON.stringify(g))
  const padded=Buffer.alloc(Math.ceil(json.length/4)*4,32)
  json.copy(padded)
  const result=Buffer.concat([data.subarray(0,20),padded,data.subarray(20+size)])
  result.writeUInt32LE(result.length,8)
  result.writeUInt32LE(padded.length,12)
  return [result,{...frame,bytes:result.length,sha256:createHash('sha256').update(result).digest('hex')}]
}

test('Module gate admits every reviewed GLB and validates subarray byte offsets',async()=>{
  for(const entry of [kit.leaf,kit.stone,...kit.frames.flatMap(f=>[f.high,f.low,f.eave])]){
    const bytes=Buffer.concat([Buffer.alloc(3),load(entry)]).subarray(3)
    assert.equal(await verifyModule(bytes,entry),true)
  }
})

test('Module gate refuses untrusted size, digest, identity, pivot, or slot changes',async()=>{
  const data=load(frame)
  await assert.rejects(verifyModule(null,frame),/size/)
  await assert.rejects(verifyModule(new Uint8Array(524289),{...frame,bytes:524289}),/budget/)
  await assert.rejects(verifyModule(data.subarray(0,80),frame),/size/)
  await assert.rejects(verifyModule(data,{...frame,file:'../'+frame.file}),/filename/)
  await assert.rejects(verifyModule(data,{...frame,file:'leaf.glb'}),/node/)
  await assert.rejects(verifyModule(data,{...frame,pivot:[1,0,0]}),/pivot/)
  await assert.rejects(verifyModule(data,{...frame,slots:['slate','timber','iron']}),/slot/)
  await assert.rejects(verifyModule(data,{...frame,bounds:[[0,0,0],[1,1,1]]}),/manifest scale/)
  await assert.rejects(verifyModule(data,{...frame,triangles:1}),/triangle count/)
  const pending=verifyModule(data,frame)
  data[40]^=1
  await assert.rejects(pending,/changed/)
  await assert.rejects(verifyModule(data,frame),/SHA-256/)
})

test('Module gate refuses even rehashed remote, malformed and out-of-budget geometry',async()=>{
  for(const edit of [
    g=>g.buffers[0].uri='https://example.invalid/trap.bin',
    g=>g.images=[{uri:'missing.png'}],
    g=>g.nodes[0].scale=[.01,.01,.01],
    g=>g.nodes[0].matrix=[0],
    g=>g.extensionsRequired=['KHR_draco_mesh_compression'],
    g=>g.materials[0].pbrMetallicRoughness.baseColorTexture={index:0},
    g=>g.materials[0].pbrMetallicRoughness.roughnessFactor=-1,
    g=>g.meshes[0].primitives[0].mode=3,
    g=>g.meshes[0].primitives[0].attributes.NORMAL=0,
    g=>g.bufferViews[0].byteOffset=32,
    g=>g.bufferViews[2].byteLength=999999999,
    g=>g.accessors[0].count=60000,
    g=>g.accessors[0].sparse={},
    g=>g.accessors[0].min[0]-=1,
    (g,b)=>b.writeFloatLE(55,0),
    (g,b)=>b.writeFloatLE(Infinity,0),
    (g,b)=>b.writeFloatLE(9,g.bufferViews[1].byteOffset),
    (g,b)=>b.writeFloatLE(NaN,g.bufferViews[2].byteOffset),
    (g,b)=>b.fill(0,g.bufferViews[3].byteOffset,g.bufferViews[3].byteOffset+g.bufferViews[3].byteLength),
    (g,b)=>b.copy(b,12,0,12),
    (g,b)=>b.copy(b,g.bufferViews[3].byteOffset+6,g.bufferViews[3].byteOffset,g.bufferViews[3].byteOffset+6),
    (g,b)=>b.writeUInt16LE(65535,g.bufferViews[3].byteOffset)
  ])await assert.rejects(verifyModule(...change(edit)),/Invalid threshold module/,String(edit))
})
