import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {install,resolve} from '../engine/ravine/light/index.mjs'
import {survey,drawLight} from '../engine/ravine/light/field.mjs'

function fixture({deployed=false,shutter=false,bank=6}={}){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),renderer={shadowMap:{enabled:false,type:T.BasicShadowMap,autoUpdate:true,needsUpdate:false}}
  const material=new T.MeshLambertMaterial(),geometry=new T.BoxGeometry()
  function box(x,y,z,w,h,d,cast=true){
    const obj=new T.Mesh(geometry,material)
    obj.scale.set(w,h,d);obj.position.set(x,y,z)
    obj.castShadow=cast
    scene.add(obj)
    return obj
  }
  box(-8,5.5,18,6,5,.38,shutter)
  box(-8,1.5,18,6,3,.38)
  box(-8,14,18,6,12,.38)
  box(-8,5,18,.2,5,.52)
  box(-15,5,18,8,10,.38)
  const ceiling=box(-8,10,-.1,20,.25,36)
  const roof=box(-8,20,-.1,20,.25,36)
  roof.userData.roof=true
  if(deployed)box(-8,8.1,21,6,.2,6)
  box(16,(bank-2)/2,9,4,bank+2,2)
  const lamp=new T.Object3D()
  lamp.position.set(-9,8,14);lamp.userData.workLamp=true
  scene.add(lamp)
  return {scene,camera,renderer,material,roof,ceiling}
}

test('Clearing is a reversible sequence. Rain, lamp, wetness and exposure are independent.',()=>{
  for(const [p,weather] of [[0,'rain'],[1,'clearing']])assert.deepEqual(resolve({progress:p}),resolve({weather}))
  const a=resolve({progress:.6,seconds:7})
  assert.equal(a.rain,0)
  assert.ok(a.wet>.8&&a.sun>0&&a.sun<1)
  for(const key of ['sun','sky','lamp','wet','reflection','rain','mist']){
    assert.deepEqual(resolve({progress:.6,seconds:7,[key]:.39}),{...a,[key]:.39})
  }
  assert.deepEqual(resolve({motion:false,seconds:7}),resolve({motion:false,seconds:1234}))
  assert.equal(resolve({quality:'low'}).rich,false)
  assert.deepEqual(resolve({weather:'dusk',progress:null}),resolve({weather:'dusk'}))
})

test('A real awning casts shade to two feet but excludes rain to six feet',()=>{
  for(const deployed of [false,true]){
    const f=fixture({deployed}),data=survey(f.scene)
    try{
      for(const [x,y,z,sun,rain] of [
        [-9,3,16.5,!deployed,false],[-9,0,19,!deployed,!deployed],
        [-9,0,22,true,!deployed],[-9,0,25,true,true],[-8,3,16.5,false,false],
        [-9,10.2,16.5,false,false]
      ]){
        const hit=data.inspect(x,y,z)
        assert.equal(hit.sun,sun,'solar visibility at '+[x,y,z])
        assert.equal(hit.rain,rain)
        assert.equal(data.sun(x,y,z),sun,'plan visibility at '+[x,y,z])
        assert.equal(data.sky(x,z)>y+.2,!rain)
      }
      const marks=[]
      drawLight({save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fillRect(...a){marks.push(a)}},data,resolve({weather:'day'}),
        {scale:12,receivers:[{x0:-10,x1:-9,z0:19,z1:19.75,y:.02}]})
      assert.equal(marks.length,deployed?0:48)
    }finally{data.dispose()}
  }
})

test('Roof isolation preserves physical blockers. The shutter stops opposing lamp and sun rays.',()=>{
  for(const shutter of [true,false]){
    const {scene,roof,ceiling}=fixture({shutter})
    const f=survey(scene)
    try{
      roof.visible=ceiling.visible=false
      assert.equal(f.inspect(-9,3,16.5).sun,!shutter)
      assert.equal(f.inspect(-9,0,22).lamp,!shutter)
      assert.equal(f.inspect(-9,3,4).sun,false)
      assert.equal(f.inspect(-9,11,6).sun,false)
    }finally{f.dispose()}
  }
})

test('A lowered bank changes the direct reflection path without moving water',()=>{
  for(const bank of [2,6]){
    const f=survey(fixture({bank}).scene)
    try{
      assert.equal(f.inspect(16,-2,5).sun,bank===2)
      assert.equal(f.sun(16,-2,5),bank===2)
      assert.ok(f.inspect(20,-2,5).sun)
    }finally{f.dispose()}
  }
})

test('Tilted and raised workshops keep their ray paths when the light turns with them',()=>{
  const {scene}=fixture()
  const theta=.47
  scene.rotation.y=theta;scene.position.y=16
  const direction=[Math.sin(theta),2,Math.cos(theta)]
  const f=survey(scene,direction)
  try{
    const p=scene.localToWorld(new T.Vector3(-9,3,16.5)).toArray()
    assert.equal(f.inspect(...p).sun,true)
    assert.equal(f.sun(...p),true)
    const higher=survey(scene,[0,5,1])
    try{assert.equal(higher.inspect(...p).sun,false)}finally{higher.dispose()}
    assert.throws(()=>survey(scene,[0,0,1]),/horizon/)
  }finally{f.dispose()}
})

test('Entering shelter adapts smoothly, follows the same path in reverse and respects exposure lock',()=>{
  const {scene,camera,renderer}=fixture()
  const stage=install(renderer,scene,camera)
  try{
    const at=(i,hz,options={})=>{
      const t=i/hz
      camera.position.set(-9,5.5,27-5*t)
      return stage.update({weather:'clearing',seconds:t,...options}).exposure
    }
    const forward=Array.from({length:121},(_,i)=>at(i,30))
    assert.equal(forward[0],0)
    assert.equal(forward.at(-1),.42)
    const reverse=Array.from({length:241},(_,i)=>at(240-i,60))
    for(let i=1;i<forward.length;i++){
      assert.ok(Math.abs(forward[i]-forward[i-1])<.05)
      assert.equal(forward[i],reverse[240-2*i])
    }
    assert.equal(at(120,30,{motion:false}),0)
    assert.equal(at(120,30,{exposure:0}),0)
    assert.equal(at(90,30,{motion:false,exposure:-.25}),-.25)
    assert.equal(at(90,30,{quality:'low'}),forward[90])
  }finally{stage.dispose()}
})

test('Installation is reversible. Updates leave camera, shadows and input data alone.',()=>{
  const {renderer,scene,camera,material}=fixture()
  const snapshot=scene.children.slice(),saved={...renderer.shadowMap}
  const defaults=[material.onBeforeCompile,material.customProgramCacheKey]
  const old=scene.fog=new T.FogExp2('#cccccc',.0004)
  const pose=camera.position.set(1,5,7).clone()
  for(let i=0;i<2;i++){
    const stage=install(renderer,scene,camera,Object.freeze({wave:13}))
    const shader={...T.ShaderLib.lambert,uniforms:{}}
    material.onBeforeCompile(shader,renderer)
    assert.match(shader.fragmentShader,/cutPosition/)
    let disposed=0
    for(const key of ['cutCover','cutNoise'])shader.uniforms[key].value.addEventListener('dispose',()=>disposed++)
    renderer.shadowMap.needsUpdate=false
    for(const p of [1,.7,.2,0,.7,1]){
      const s=stage.update(Object.freeze({progress:p,motion:false,seconds:4}))
      assert.equal(s.exposure,0);assert.equal(s.seconds,0)
      assert.deepEqual(camera.position,pose)
      assert.equal(renderer.shadowMap.needsUpdate,false)
    }
    stage.dispose();stage.dispose()
    assert.equal(disposed,2)
    assert.equal(scene.fog,old)
    assert.deepEqual(scene.children,snapshot)
    assert.deepEqual(renderer.shadowMap,saved)
    assert.deepEqual([material.onBeforeCompile,material.customProgramCacheKey],defaults)
  }
})
