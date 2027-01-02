// Admission gate for the local, static Blender kit. This is deliberately a
// narrow subset of glTF. Supply a trusted manifest entry and retain exclusive
// ownership of the byte array until it has been handed to GLTFLoader.
const maxBytes=512*1024, maxTriangles=6000
const slots=new Set(['timber','slate','stone','iron','plaster'])
const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-5
const vector=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite)
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1
const sized=(a,n)=>Array.isArray(a)&&a.length===n
function need(pass,reason){
  if(!pass)throw new Error('Invalid threshold module: '+reason)
}
function fields(value,names){
  need(value&&typeof value==='object'&&!Array.isArray(value)&&
    Object.keys(value).length===names.length&&names.every(k=>Object.hasOwn(value,k)),
    'unexpected or missing fields')
}

function header(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const uint=i=>view.getUint32(i,true)
  need(uint(0)===0x46546c67&&uint(4)===2&&uint(8)===bytes.length,'GLB header')
  const size=uint(12)
  need(uint(16)===0x4e4f534a&&size%4===0&&size>0&&size<=65536&&size+28<bytes.length,'JSON chunk')
  const length=uint(20+size)
  need(uint(24+size)===0x004e4942&&length%4===0&&28+size+length===bytes.length,'binary chunk')
  const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(20,20+size))
  const gltf=JSON.parse(text)
  fields(gltf,['asset','scenes','scene','nodes','meshes','materials','accessors','bufferViews','buffers'])
  fields(gltf.asset,['version','generator'])
  need(gltf.asset.version==='2.0'&&gltf.asset.generator==='Living Maps / Blender threshold','unrecognized exporter')
  need(sized(gltf.scenes,1)&&gltf.scene===0&&sized(gltf.nodes,1)&&sized(gltf.meshes,1)&&
    sized(gltf.buffers,1),'single static mesh required')
  fields(gltf.scenes[0],['nodes'])
  fields(gltf.nodes[0],['mesh','name'])
  fields(gltf.meshes[0],['primitives'])
  fields(gltf.buffers[0],['byteLength'])
  need(sized(gltf.scenes[0].nodes,1)&&gltf.scenes[0].nodes[0]===0&&gltf.nodes[0].mesh===0&&
    gltf.buffers[0].byteLength===length,'scene or buffer reference')
  return {gltf,bin:new DataView(bytes.buffer,bytes.byteOffset+28+size,length)}
}

function validateMaterial(material,slot){
  fields(material,['name','pbrMetallicRoughness'])
  need(slots.has(slot)&&material.name===slot,'material slot')
  const p=material.pbrMetallicRoughness
  fields(p,['baseColorFactor','metallicFactor','roughnessFactor'])
  need(vector(p.baseColorFactor,4)&&p.baseColorFactor.every(unit)&&p.baseColorFactor[3]===1&&
    unit(p.metallicFactor)&&unit(p.roughnessFactor),'material factors')
}

function geometry(gltf,bin,entry){
  const primitives=gltf.meshes[0].primitives
  const count=entry.slots.length
  need(sized(primitives,count)&&sized(gltf.materials,count),'primitive count')
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(n=>-n)
  let next=0, offset=0, triangles=0
  // Require the exporter's packed order. No shared, overlapping, strided,
  // sparse or orphaned ranges can reach the loader.
  function read(index,n,position=false){
    need(index===next++,'accessor order')
    const accessor=gltf.accessors[index], view=gltf.bufferViews[index]
    const indexed=n===1, size=indexed?2:4
    fields(accessor,['bufferView','componentType','count','type',...(position?['min','max']:[])])
    fields(view,['buffer','byteOffset','byteLength','target'])
    const total=accessor.count, length=total*n*size
    need(accessor.bufferView===index&&accessor.type===(indexed?'SCALAR':'VEC'+n)&&
      accessor.componentType===(indexed?5123:5126)&&Number.isInteger(total)&&total>0&&
      total<=maxTriangles*3,'accessor format or budget')
    need(view.buffer===0&&view.target===(indexed?34963:34962)&&view.byteOffset===offset&&
      view.byteLength===length&&offset+length<=bin.byteLength,'buffer range')
    const start=offset
    offset+=Math.ceil(length/4)*4
    return {total,get:i=>indexed?bin.getUint16(start+i*2,true):bin.getFloat32(start+i*4,true)}
  }
  for(const [k,part] of primitives.entries()){
    fields(part,['attributes','indices','mode','material'])
    need(part.mode===4&&part.material===k,'indexed triangles only')
    validateMaterial(gltf.materials[k],entry.slots[k])
    const attrs=part.attributes,second=entry.file.endsWith('-low.glb')
    fields(attrs,['POSITION','NORMAL','TEXCOORD_0',...(second?['TEXCOORD_1']:[])])
    const pos=read(attrs.POSITION,3,true),normal=read(attrs.NORMAL,3)
    const bounds=gltf.accessors[attrs.POSITION]
    need(vector(bounds.min,3)&&vector(bounds.max,3)&&normal.total===pos.total,'vertex attributes')
    for(let axis=0;axis<3;axis++){
      let min=Infinity,max=-Infinity
      for(let i=axis;i<3*pos.total;i+=3){
        const v=pos.get(i)
        need(Number.isFinite(v)&&Math.abs(v)<=4,'position or scale')
        min=Math.min(min,v)
        max=Math.max(max,v)
      }
      need(near(min,bounds.min[axis])&&near(max,bounds.max[axis]),'position bounds')
      lo[axis]=Math.min(lo[axis],min)
      hi[axis]=Math.max(hi[axis],max)
    }
    for(let j=0;j<normal.total*3;j+=3)
      need(near(Math.hypot(normal.get(j),normal.get(j+1),normal.get(j+2)),1),'unit normals')
    for(let j=0;j<=(second?1:0);j++){
      const uv=read(attrs['TEXCOORD_'+j],2)
      need(uv.total===pos.total,'UV count')
      for(let i=0;i<uv.total*2;i++)need(second&&j===0?unit(uv.get(i)):Math.abs(uv.get(i))<=8,'UV range')
    }
    const indices=read(part.indices,1)
    need(indices.total%3===0,'incomplete triangles')
    triangles+=indices.total/3
    const referenced=new Set(), faces=new Set()
    for(let i=0;i<indices.total;i+=3){
      const a=indices.get(i), b=indices.get(i+1), c=indices.get(i+2)
      need(a<pos.total&&b<pos.total&&c<pos.total,'vertex index')
      const edge=v=>[0,1,2].map(axis=>pos.get(3*v+axis)-pos.get(3*a+axis))
      const [x,y,z]=edge(b), [u,v,w]=edge(c)
      need(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-10,'degenerate triangle')
      const key=[a,b,c].sort((p,q)=>p-q).join(',')
      need(!faces.has(key),'repeated triangle')
      faces.add(key)
      referenced.add(a).add(b).add(c)
    }
    need(referenced.size===pos.total,'unused vertices')
  }
  need(sized(gltf.accessors,next)&&sized(gltf.bufferViews,next)&&offset===bin.byteLength,'unused ranges')
  need(triangles===entry.triangles&&triangles<=maxTriangles,'triangle count')
  need([lo,hi].every((v,i)=>v.every((n,j)=>near(n,entry.bounds[i][j]))),'manifest scale or bounds')
}

export async function verifyModule(bytes,entry){
  need(bytes instanceof Uint8Array&&bytes.length>=32&&bytes.length<=maxBytes&&
    bytes.length===entry?.bytes,'missing file or size budget')
  need(typeof entry.file==='string'&&/^(?:(?:frame|eave)-(?:090|120|180|200)(?:-low)?|stone|leaf)\.glb$/.test(entry.file)
    &&typeof entry.sha256==='string'&&/^[0-9a-f]{64}$/.test(entry.sha256),'local filename or hash')
  need(vector(entry.pivot,3)&&entry.pivot.every(n=>n===0)&&sized(entry.bounds,2)&&
    entry.bounds.every(v=>vector(v,3))&&Array.isArray(entry.slots)&&entry.slots.length>0&&
    entry.slots.length<=slots.size&&new Set(entry.slots).size===entry.slots.length,'pivot, bounds or slots')
  const snapshot=Uint8Array.from(bytes)
  const digest=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',snapshot))
  need(Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')===entry.sha256,'SHA-256 mismatch')
  const {gltf,bin}=header(snapshot)
  need(gltf.nodes[0].name===entry.file.slice(0,-4),'wrong node')
  geometry(gltf,bin,entry)
  need(bytes.length===snapshot.length&&snapshot.every((v,i)=>bytes[i]===v),'file changed during verification')
  return true
}
