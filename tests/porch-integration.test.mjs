import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Box3} from 'three'
import {buildPorchPack} from '../engine/settlements/porch/pack.mjs'
import {createPorchKit,porchFixture,assessPorch,assessPorchSurvey} from '../engine/settlements/porch/index.mjs'
import {studyFrameSocket} from '../engine/settlements/porch/modules.mjs'
import {angledHall} from '../examples/angled-hall.mjs'
import {validate} from '../engine/settlements/model.mjs'
import {readFileSync} from 'node:fs'

const pack=await buildPorchPack()
const meshes=root=>{const result=[];root.traverse(o=>{if(o.isMesh)result.push(o)});return result}
const all={leaf:true,stone:'scan',eave:true}
const sample=porchFixture()
const corrupt=s=>(s[0]==='X'?'Y':'X')+s.slice(1)

test('staged rendered kit, individual leaves and separate relief through the offline pack',async()=>{
  assert.deepEqual(pack.warnings,[])
  assert.equal(pack.manifest.entries.length,16)
  const kit=createPorchKit(pack),parent=new Group()
  try{
    for(const width of [.9,1.2,1.8,2]){
      for(const detail of ['high','low','baked']){
        const socket=porchFixture(width),opt={...all,detail,cavity:true}
        const before=structuredClone(socket)
        const item=await kit.place(parent,socket,opt)
        assert.equal(item.detail,detail)
        assert.equal(item.stone,'scan')
        assert.deepEqual(item.warnings,[])
        assert.deepEqual(socket,before)
        const [frame,...rest]=item.root.children
        const leaves=rest.filter(o=>o.name.includes('leaf-'))
        assert.equal(leaves.length,width>=1.8?2:1)
        assert.equal(rest.at(-2).name,'Module eave')
        assert.equal(rest.at(-1).name,'Module moon-rock-01')
        assert.ok(meshes(rest.at(-1))[0].userData.skipThresholdLight)
        assert.ok(new Box3().setFromObject(rest.at(-1)).max.x<-width/2)
        for(const m of meshes(frame)){
          assert.equal(m.userData.surface,m.material.name)
          assert.ok(m.userData.exterior)
          if(detail==='baked'){
            assert.ok(m.geometry.attributes.uv1)
            for(const tex of [m.material.normalMap,m.material.aoMap]){
              assert.equal(tex.channel,1)
              assert.equal(tex.flipY,false)
              assert.equal(tex.image.width,512)
              assert.equal(tex.colorSpace,'')
            }
          }else assert.equal(m.material.normalMap,null)
        }
        item.setOpen(.5)
        assert.equal(leaves[0].children[0].rotation.y,-Math.PI/4)
        assert.throws(()=>item.setOpen(1.001))
        item.setOpen(1)
        assert.ok(new Box3().setFromObject(leaves[0]).max.x<-width/2)
        if(leaves.length===2)assert.ok(new Box3().setFromObject(leaves[1]).min.x>width/2)
        item.dispose()
        item.dispose()
        assert.equal(parent.children.length,0)
      }
    }
  }finally{kit.dispose()}
})

test('side stones clear the entire outward sweep, including the 2 m double leaf',async()=>{
  const kit=createPorchKit(pack),parent=new Group()
  try{
    for(const stone of ['authored','scan'])for(const width of [2,1.8,1.2,.9]){
      const socket=porchFixture(width)
      const item=await kit.place(parent,socket,{...all,stone})
      assert.equal(item.stone,stone)
      const left=item.root.children[1],pivot=left.children[0].position
      const shut=new Box3().setFromObject(left,true)
      const rock=new Box3().setFromObject(item.root.children.at(-1),true)
      // x' = hinge.x + dx cos(a) - dz sin(a) over 0 <= a <= pi/2.
      // Bounding each term separately includes every vertex between frames.
      const limit=Math.min(shut.min.x,pivot.x)-Math.max(0,shut.max.z-pivot.z)
      assert.ok(rock.max.x<limit,`${width} m ${stone} intrudes on leaf sweep at x=${limit}`)
      for(const fraction of [0,.25,.5,.75,1]){
        item.setOpen(fraction)
        assert.ok(!rock.intersectsBox(new Box3().setFromObject(left,true)))
      }
      item.dispose()
    }
    const old={...sample,freeBox:[[-1.53,0,.43],[-1.03,.21,.84]]}
    assert.equal(assessPorch(pack,old,all).stone,'none')
  }finally{kit.dispose()}
})

test('one mounted kit uses two distinct survey orientations without changing routes or native leaves',async()=>{
  const chalk=validate(JSON.parse(readFileSync(new URL('../examples/trindle-chalk.json',import.meta.url))))
  const kit=createPorchKit(pack)
  try{
    for(const [world,door] of [[angledHall(),'hall-south'],[chalk,'loomDoor']]){
      const orig=structuredClone(world),host=new Group()
      // Measured illustrative study opening, independent of route width.
      const socket=studyFrameSocket(world,door,{width:2,height:2.45})
      const result=assessPorchSurvey(world,door,sample)
      assert.ok(result.eligible)
      assert.equal(result.adoption,'preview-copy')
      assert.deepEqual(result.socket.position,socket.position)
      assert.equal(result.socket.yaw,socket.yaw)
      for(const invalid of [undefined,{...sample,width:2.001},{...sample,height:2.44},
        {...sample,surround:[[-1.25,-1,-1],[1.25,4,1]]}]){
        assert.equal(assessPorchSurvey(world,door,invalid).eligible,false)
      }
      assert.equal(assessPorchSurvey(world,'wrong-entry',sample).eligible,false)
      host.position.fromArray(socket.position)
      host.rotation.y=socket.yaw
      const item=await kit.place(host,sample,{stone:'authored'})
      assert.equal(item.stone,'authored')
      assert.ok(!item.root.children.some(o=>o.name.includes('leaf-')))
      assert.equal(item.root.children.at(-1).name,'Module stone')
      assert.deepEqual(world,orig)
      const stone=host.getObjectByName('Module stone')
      const local=host.worldToLocal(stone.getWorldPosition(stone.position.clone()))
      assert.ok(Math.abs(local.x+1.48)<1e-10 && Math.abs(local.z-.63)<1e-10)
    }
  }finally{kit.dispose()}
})

test('missing evidence holds an assembly or omits the optional piece',async()=>{
  const kit=createPorchKit(pack),parent=new Group()
  try{
    for(const patch of [{width:2.001},{height:2.451},{unit:'ft'}, {outwardSweepClear:false},
      {surround:null},{surround:[[-1,-.1,-.19],[1,3,.4]]}]){
      const socket={...sample,...patch}
      assert.equal(assessPorch(pack,socket,all).eligible,false)
      await assert.rejects(kit.place(parent,socket,all))
      assert.equal(parent.children.length,0)
    }
    const item=await kit.place(parent,{...sample,freeBox:null,canopy:null},all)
    assert.equal(item.warnings.length,2)
    assert.equal(item.stone,'none')
    assert.equal(item.root.children.length,3)
  }finally{kit.dispose()}
})

test('failed optional resources degrade individually while staged corruption retains the previous view',async()=>{
  const copy=structuredClone(pack)
  copy.maps['200'].normal.data=corrupt(copy.maps['200'].normal.data)
  copy.scan.data=corrupt(copy.scan.data)
  delete copy.files['eave.glb']
  copy.files['leaf-200-right.glb']=corrupt(copy.files['leaf-200-right.glb'])
  const kit=createPorchKit(copy),host=new Group()
  try{
    const before=await kit.place(host,sample,{stone:'scan',detail:'baked'})
    assert.equal(before.stone,'authored')
    assert.equal(before.detail,'low')
    assert.equal(before.warnings.length,3)
    await assert.rejects(kit.place(host,sample,all),/SHA-256/)
    assert.deepEqual(host.children,[before.root])
  }finally{kit.dispose()}
  const edited=structuredClone(pack)
  edited.manifest.entries[0].creator='substituted'
  const bad=createPorchKit(edited)
  try{await assert.rejects(bad.place(host,sample,all),/unreviewed/)}finally{bad.dispose()}
})

test('supersession, abort and retirement cannot attach a late module',async()=>{
  const kit=createPorchKit(pack),host=new Group(),controller=new AbortController()
  const old=kit.place(host,sample,all)
  const later=kit.place(host,sample,{signal:controller.signal})
  controller.abort()
  await Promise.all([assert.rejects(old,/cancelled/),assert.rejects(later,/cancelled/)])
  const scene=new Group()
  scene.add(host)
  const orphan=kit.place(host,sample,all)
  scene.remove(host)
  await assert.rejects(orphan,/cancelled/)
  const held=kit.place(host,sample,all)
  kit.dispose()
  await assert.rejects(held,/cancelled/)
  assert.equal(host.children.length,0)
})

test('shared textures and prop buffers survive first release and retire after the last view',async()=>{
  const kit=createPorchKit(pack)
  const [a,b]=await Promise.all([new Group(),new Group()].map(host=>kit.place(host,sample,{...all,detail:'baked'})))
  const normal=item=>meshes(item.root)[0].material.normalMap
  const prop=item=>meshes(item.root).at(-1).geometry
  assert.equal(normal(a),normal(b))
  assert.equal(prop(a),prop(b))
  const seen=[]
  normal(a).addEventListener('dispose',()=>seen.push('normal'))
  prop(a).addEventListener('dispose',()=>seen.push('scan'))
  a.dispose()
  await Promise.resolve()
  assert.deepEqual(seen,[])
  kit.dispose()
  await Promise.resolve()
  assert.deepEqual(seen.sort(),['normal','scan'])
})
