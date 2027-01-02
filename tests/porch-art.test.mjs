import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {inflateSync} from 'node:zlib'

const read = file => readFileSync(new URL('../assets/porch/'+file, import.meta.url))
const {modules, openings, bake} = JSON.parse(read('catalog.json'))
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-5, a+' differs from '+b)
const extent = (points,k,fn) => points.reduce((v,p)=>fn(v,p[k]),points[0][k])
const bounds = points => [Math.min,Math.max].map(fn=>[0,1,2].map(k=>extent(points,k,fn)))

function verified(entry){
  const data = read(entry.file)
  assert.equal(data.length,entry.bytes)
  assert.equal(createHash('sha256').update(data).digest('hex'),entry.sha256)
  return data
}

// Read the exporter profile independently of Blender. Admission and runtime
// loading of arbitrary inputs belong to the engine.
function inspect(entry){
  const data = verified(entry)
  assert.equal(data.toString('ascii',0,4),'glTF')
  assert.equal(data.readUInt32LE(4),2)
  assert.equal(data.readUInt32LE(8),data.length)
  const end = 20+data.readUInt32LE(12)
  const doc = JSON.parse(data.subarray(20,end))
  assert.deepEqual(doc.nodes,[{name:entry.id,mesh:0}])
  assert.deepEqual(doc.materials.map(m=>m.name),entry.materials)
  assert.ok(!doc.buffers[0].uri && !doc.images && !doc.animations && !doc.extensionsUsed)
  function unpack(index){
    const {type,count,componentType,bufferView} = doc.accessors[index]
    const size = {VEC3:3,VEC2:2,SCALAR:1}[type]
    const {byteOffset,byteLength} = doc.bufferViews[bufferView]
    const start = end+8+byteOffset
    const stride = componentType===5123?2:4
    assert.equal(byteLength,stride*count*size)
    assert.ok(start+byteLength<=data.length)
    return Array.from({length:count},(_,i)=>Array.from({length:size},(_,j)=>{
      const at = start+(size*i+j)*stride
      const value = stride===2?data.readUInt16LE(at):data.readFloatLE(at)
      assert.ok(Number.isFinite(value))
      return value
    }))
  }
  const points=[], faces=[], islands=[], bySlot={}
  for (const {mode,attributes:a,indices,material} of doc.meshes[0].primitives){
    assert.equal(mode,4)
    const positions = unpack(a.POSITION)
    bySlot[entry.materials[material]]=positions
    points.push(...positions)
    const normals = unpack(a.NORMAL)
    assert.equal(normals.length,positions.length)
    for (const n of normals) near(Math.hypot(...n),1)
    assert.equal(unpack(a.TEXCOORD_0).length,positions.length)
    const triangles = unpack(indices).flat()
    for (let i=0;i<triangles.length;i+=3){
      const face=triangles.slice(i,i+3).map(j=>positions[j])
      const [p,q,r] = face
      const [x,y,z]=q.map((v,k)=>v-p[k]), [u,v,w]=r.map((v,k)=>v-p[k])
      assert.ok(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-10,entry.id)
      faces.push(face)
    }
    if(entry.id.endsWith('-low')){
      const uv = unpack(a.TEXCOORD_1)
      assert.equal(uv.length,positions.length)
      // Each disconnected box face is two triangles with four shared corners.
      for(let i=0;i<triangles.length;i+=6){
        const ids = new Set(triangles.slice(i,i+6))
        assert.equal(ids.size,4)
        const corners = [...ids].map(j=>uv[j])
        islands.push([0,1].map(k=>[Math.min,Math.max].map(fn=>extent(corners,k,fn)*bake.size)))
      }
    }
  }
  assert.equal(faces.length,entry.triangles)
  assert.deepEqual(bounds(points),[entry.min,entry.max])
  return {points,faces,islands,bySlot}
}

const parts = new Map(modules.map(m=>[m.id,inspect(m)]))
test('complete original kit and pinned bytes',()=>{
  assert.equal(parts.size,16)
  assert.equal(modules.length,16)
  assert.throws(()=>verified({...modules[0],sha256:'0'.repeat(64)}))
  near(bounds(parts.get('stone').points)[0][1],0)
})

test('rafter ends and fascia stay beneath the slates',()=>{
  const {timber,slate}=parts.get('eave').bySlot
  const slope=Math.tan(.34)
  // Compared in the roof plane, outer faces form three distinct sloping steps.
  for(const [i,z] of [.175,.443,.711].entries()){
    // Sample the drip edge only. Overlapping upper slates cover the back of each row.
    const edge=slate.filter(p=>Math.abs(p[2]-(z+.17))<.02)
    const top=Math.max(...edge.map(p=>p[1]+slope*p[2]))
    near(Math.round(top*100)/100,[.48,.45,.41][i])
    for(const p of timber.filter(p=>Math.abs(p[2]-z)<.18)){
      assert.ok(p[1]+slope*p[2]<top-.002,'exposed timber')
    }
  }
})

function fits({faces},width,height){
  // Every triangle must lie entirely on one side of the clear rectangle.
  // This also catches an overhead crossbar with all vertices outside the gap.
  return faces.every(face=>face.every(p=>p[0]<=-width/2+1e-6) ||
    face.every(p=>p[0]>=width/2-1e-6) || face.every(p=>p[1]<=1e-6) ||
    face.every(p=>p[1]>=height-1e-6))
}

function pixels(entry,n){
  const file=verified(entry)
  assert.equal(file.readUInt32BE(16),512)
  assert.equal(file.readUInt32BE(20),512)
  assert.equal(file[24],8)
  assert.equal(file[25],n===1?0:2)
  assert.equal(file.toString('ascii',37,41),'IDAT')
  const rows=inflateSync(file.subarray(41,41+file.readUInt32BE(33)))
  const stride=512*n+1
  assert.equal(rows.length,512*stride)
  const out=Buffer.alloc(512*512*n)
  for(let i=0;i<512;i++){
    assert.equal(rows[i*stride],0)
    rows.copy(out,i*512*n,i*stride+1,(i+1)*stride)
  }
  return out
}

function relief(normal){
  let tilted=0
  for(let i=0;i<normal.length;i+=3){
    if(Math.abs(normal[i]-128)>20||Math.abs(normal[i+1]-128)>20)tilted++
  }
  return tilted>2000
}

for(const [code,w,h,count] of [['090',.9,2.2,1],['120',1.2,2.2,1],
                               ['180',1.8,2.2,2],['200',2,2.45,2]]){
  const size=openings[code], high=parts.get('frame-'+code), low=parts.get('frame-'+code+'-low')
  test(code+' cm frame keeps the opening and plan after rotation without the optional canopy',()=>{
    assert.equal(size.width,w)
    assert.equal(size.height,h)
    assert.deepEqual(size.left,[-w/2,0,0])
    assert.deepEqual(size.right,[w/2,0,0])
    assert.deepEqual(size.sillXZ,[[-w/2,-.18],[w/2,-.18],[w/2,.28],[-w/2,.28]])
    assert.deepEqual(size.eave,[0,h+.24,0])
    for(const part of [high,low]){
      assert.ok(fits(part,w,h))
      assert.ok(!fits(part,w+.001,h))
      assert.ok(!fits(part,w,h+.001))
      for(const [x,y,z] of part.points){
        if(y<=1e-6 || y>=h-1e-6)continue
        const post=size.postsXZ[x<0?0:1]
        for(const [k,v] of [x,z].entries()){
          assert.ok(v>=extent(post,k,Math.min)-1e-6 && v<=extent(post,k,Math.max)+1e-6)
        }
      }
      const sill=part.points.filter(p=>p[1]<-1e-6)
      for(const [i,k] of [0,2].entries()){
        for(const fn of [Math.min,Math.max])near(extent(sill,k,fn),extent(size.sillXZ,i,fn))
      }
      const c=Math.cos(.71),s=Math.sin(.71)
      const rotated=part.faces.map(face=>face.map(([x,y,z])=>{
        const X=21+c*x+s*z,Z=-7+c*z-s*x
        return [(X-21)*c-(Z+7)*s,y,(Z+7)*c+(X-21)*s]
      }))
      assert.ok(fits({faces:rotated},w,h))
    }
    assert.deepEqual(bounds(low.points),bounds(high.points))
    assert.equal(low.faces.length,72)
    assert.ok(high.faces.length>low.faces.length*30)
    assert.ok(size.eave[1]+extent(parts.get('eave').points,1,Math.min)>h)
  })

  test(code+' cm leaves keep clear of the opposing jamb or meeting leaf throughout swing',()=>{
    assert.equal(size.leaves.length,count)
    for(const [i,{id,hinge,radians}] of size.leaves.entries()){
      const side=i===0?-1:1
      assert.deepEqual(hinge,[side*(w/2+.055),0,.16])
      near(radians,side*Math.PI/2)
      const {points}=parts.get(id)
      // Maximise run*cos(t)-depth*sin(t) for 0 <= t <= pi/2.
      // Convex support of any triangle is attained at one of its vertices.
      let maxReach=0
      for(const [x,y,z] of points){
        assert.ok(y>0 && y<h)
        maxReach=Math.max(maxReach,Math.hypot(Math.max(-side*x,0),Math.min(z,0)))
        assert.ok(side*(hinge[0]+Math.sin(radians)*z)>w/2+.008)
      }
      assert.ok(maxReach<w/count+.055)
      assert.ok(maxReach>w/count+.04)
    }
  })

  test(code+' cm baked low has distinct padded islands and non-flat linear data',()=>{
    assert.equal(low.islands.length,36)
    for(const [i,a] of low.islands.entries()){
      for(const [lo,hi] of a)assert.ok(lo>=bake.margin && hi<=512-bake.margin && hi>lo)
      for(const b of low.islands.slice(i+1)){
        assert.ok(a.some(([lo,hi],k)=>lo-b[k][1]>=2*bake.margin || b[k][0]-hi>=2*bake.margin))
      }
    }
    const normal=pixels(size.maps.normal,3), cavity=pixels(size.maps.cavity,1)
    assert.ok(relief(normal))
    assert.ok(!relief(Buffer.alloc(normal.length,128)))
    assert.ok(cavity.filter(v=>v<240).length>150)
    assert.ok(cavity.filter(v=>v===255).length>230000)
  })
}
