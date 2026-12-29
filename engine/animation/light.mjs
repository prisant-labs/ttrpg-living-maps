import * as T from 'three'
import { fbm, rng } from '../generation/random.mjs'
import { project, size } from './exposure.mjs'
import { waterworks } from './river.mjs'
import { localMotion } from './wildlife.mjs'
import { runoff } from './runoff.mjs'
import * as fx from './shaders.mjs'

// The sky near the horizon also supplies the river's reflected color.
const regions = {
  canopy: {
    sky:'#329bbc', horizon:'#ffefbc', cloud:'#fff6dd', haze:'#c5d6bd',
    deep:'#126b7b', shallow:'#72d8c3', foam:'#e1fff3', sunset:'#ff9951', night:'#453f70',
    ground:'#efc388', sunlight:'#fff0c9', direction:[-186,265,174], clearing:[-184,134,183]
  },
  forge: {
    sky:'#3c608d', horizon:'#eac1b3', cloud:'#c1c7df', haze:'#c1acbe',
    deep:'#1d4871', shallow:'#69bde0', foam:'#d1f6ff', sunset:'#ff7442', night:'#282349',
    ground:'#daabb6', sunlight:'#ffdfb8', direction:[-216,234,135], clearing:[-208,147,132]
  },
  port: {
    sky:'#488fc3', horizon:'#fff0ce', cloud:'#fff7ed', haze:'#e6d3bb',
    deep:'#174578', shallow:'#36b5b0', foam:'#e0faff', sunset:'#ffb66e', night:'#384477',
    ground:'#f3c2a4', sunlight:'#ffecd4', direction:[176,260,180], clearing:[176,118,180]
  }
}

const uniform = value => ({value})
const color = () => uniform(new T.Color())
const floats = (array,n) => new T.Float32BufferAttribute(array,n)

function pigment() {
  const n=192, bytes=new Uint8Array(n*n*4), random=rng('clouds')
  for (let j=0;j<n;j++) for (let i=0;i<n;i++) {
    const k=(i+j*n)*4
    bytes[k]=Math.round(fbm(i*6/n,j*6/n,5,6)*255)
    bytes[k+1]=Math.round(fbm(i*24/n,j*24/n,3,24)*255)
    bytes[k+2]=Math.floor(random()*256)
    bytes[k+3]=255
  }
  const tile=new T.DataTexture(bytes,n,n)
  tile.minFilter=T.LinearMipmapLinearFilter
  tile.magFilter=T.LinearFilter
  tile.generateMipmaps=true
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  tile.needsUpdate=true
  return tile
}

function droplets() {
  const r=rng('rain'), p=[], drift=[]
  for (let j=0;j<11400;j++) {
    const x=r()*112,z=r()*112,y=r()*60,s=r()
    p.push(x,y,z,x,y,z)
    drift.push(s,0,s,1)
  }
  return new T.BufferGeometry()
    .setAttribute('position',floats(p,3))
    .setAttribute('drift',floats(drift,2))
}

function atmosphere(camera,uniforms) {
  const dome=new T.Mesh(new T.SphereGeometry(2,32,18),new T.ShaderMaterial({
    uniforms,vertexShader:fx.skyVertex,fragmentShader:fx.skyFragment,
    depthWrite:false,side:T.BackSide
  }))
  dome.scale.setScalar(camera.far*.4)
  dome.renderOrder=300
  dome.frustumCulled=false

  const drops=new T.LineSegments(droplets(),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:fx.rainVertex,fragmentShader:fx.rainFragment
  }))
  drops.frustumCulled=false
  drops.renderOrder=31

  const halos=new T.Points(new T.BufferGeometry(),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:fx.haloVertex,fragmentShader:fx.haloFragment
  }))
  halos.renderOrder=30
  halos.frustumCulled=false
  return {dome,drops,halos}
}

function removeMeshes(root) {
  root.removeFromParent()
  root.traverse(node=>{
    node.geometry?.dispose()
    node.material?.dispose()
  })
}

export function climate({scene,renderer,camera,sky,sun,group}) {
  const layer=new T.Group()
  layer.name='Water, light and weather'
  scene.add(layer)
  const initialFog=scene.fog, initialBackground=scene.background
  scene.fog=new T.FogExp2()
  scene.background=new T.Color()
  const tile=uniform(pigment())
  const shelter=uniform(new T.DataTexture(null,size,size))
  shelter.value.minFilter=shelter.value.magFilter=T.LinearFilter
  const lightMap=uniform(new T.DataTexture(null,size,size))
  const finish=uniform(new T.DataTexture(null,size,size))
  finish.value.minFilter=finish.value.magFilter=T.LinearFilter
  const evening=uniform(0),storm=uniform(0),seconds=uniform(0)
  const clearing=uniform(0),wet=uniform(0),water=uniform(0)
  const uniforms={
    horizon:color(),zenith:color(),beam:color(),cloud:color(),lightDir:uniform(new T.Vector3()),
    deep:color(),shallow:color(),foam:color(),haze:color(),density:uniform(0),pixels:uniform(1),
    evening,storm,seconds,tile,shelter,lightMap,clearing
  }
  const {dome,drops,halos}=atmosphere(camera,uniforms)
  layer.add(dome,drops,halos)
  const surface={
    crossingField:shelter,crossingLights:lightMap,crossingTile:tile,
    crossingEvening:evening,crossingStorm:storm,crossingTime:seconds
  }
  const coated={
    ...surface,crossingFinish:finish,crossingSun:uniforms.lightDir,
    crossingHorizon:uniforms.horizon,crossingBeam:uniforms.beam,
    crossingWet:wet,crossingClearing:clearing,crossingWater:water
  }
  const hooks=new Map()
  let mode='day', region=regions.canopy, river, life, drips

  function resetHooks() {
    for (const [m,{before,key}] of hooks) {
      m.onBeforeCompile=before
      m.customProgramCacheKey=key
      m.needsUpdate=true
    }
    hooks.clear()
  }

  function load(w) {
    const field=project(w)
    const next=waterworks(w,uniforms)
    if (river) removeMeshes(river)
    if (life) removeMeshes(life)
    if (drips) removeMeshes(drips)
    river=next
    life=localMotion(w,uniforms)
    layer.add(river,life)
    const finished=Boolean(field.finish)
    drips=finished ? runoff(field.gutters,uniforms) : null
    if (drips) layer.add(drips)
    water.value=w.river.water
    finish.value.image.data=field.finish??null
    if (finished) finish.value.needsUpdate=true
    else if (mode==='clearing') mode='day'
    region=regions[w.kind]
    shelter.value.image.data=field.cover
    lightMap.value.image.data=field.light
    shelter.value.needsUpdate=lightMap.value.needsUpdate=true
    const xyz=[],weights=[]
    for (const [x,y,z,weight] of field.lamps) {
      xyz.push(x,y,z)
      weights.push(weight)
    }
    halos.geometry.dispose()
    halos.geometry=new T.BufferGeometry()
      .setAttribute('position',floats(xyz,3))
      .setAttribute('scale',floats(weights,1))

    // Patch only the two vertex-colored Kit surfaces. The lamp cores and
    // atmospheric draw calls keep their own materials.
    resetHooks()
    group.traverse(obj=>{
      const m=obj.material
      const glazing=obj.name==='glass'&&m?.isMeshPhongMaterial
      if ((!m?.isMeshLambertMaterial&&!glazing)||!m.vertexColors||hooks.has(m)) return
      const before=m.onBeforeCompile,key=m.customProgramCacheKey
      hooks.set(m,{before,key})
      m.onBeforeCompile=function(shader,graphics) {
        before.call(this,shader,graphics)
        fx.inject(shader,finished&&!glazing?coated:surface,glazing,finished)
      }
      m.customProgramCacheKey=()=>glazing?'crossingGlass':finished?'crossingFinished':'crossingWood'
      m.needsUpdate=true
    })
    set(mode)
  }

  function set(next) {
    if (!['day','dusk','rain'].includes(next) && !(drips&&next==='clearing')) {
      throw Error(drips?'Choose day, dusk, rain or clearing':'Choose day, dusk or rain')
    }
    mode=next
    const dusk=mode==='dusk', rain=mode==='rain'
    const clear=mode==='clearing'
    evening.value=clear?.27:mode==='day'?0:1
    storm.value=rain?1:0
    wet.value=rain?1:clear?.67:0
    clearing.value=clear?1:0
    const {horizon,zenith,cloud,beam,lightDir,haze,deep,shallow,foam}=uniforms
    const [x,y,z]=region.direction
    sky.color.set(rain?'#aacdfb':dusk?'#a9b4fb':'#fff9ec')
    sky.groundColor.set(rain?'#a5abcc':dusk?'#cc96a7':region.ground)
    sky.intensity=rain?1.44:dusk?1.14:1.41
    sun.color.set(rain?'#bdd4ff':dusk?region.sunset:region.sunlight)
    sun.intensity=rain?.77:dusk?2.23:2.75
    sun.position.set(x,dusk?76:y,z).add(sun.target.position)
    renderer.shadowMap.needsUpdate=true
    lightDir.value.subVectors(sun.position,sun.target.position).normalize()
    horizon.value.set(rain?'#8fa5bc':dusk?region.sunset:region.horizon)
    zenith.value.set(rain?'#162e50':dusk?region.night:region.sky)
    cloud.value.set(rain?'#556780':dusk?'#cc797d':region.cloud)
    beam.value.set(rain?'#566b8d':dusk?'#ff9a40':'#ffe2b4')
    haze.value.set(rain?'#6e859d':dusk?'#cb928c':region.haze)
    if (clear) {
      sky.color.set('#b6ddff')
      sky.groundColor.set('#e9ac88')
      sky.intensity=1.42
      sun.color.set('#ffd18a')
      sun.intensity=3.85
      sun.position.set(...region.clearing).add(sun.target.position)
      lightDir.value.subVectors(sun.position,sun.target.position).normalize()
      horizon.value.set('#ffe1ab')
      zenith.value.set('#236392')
      cloud.value.set('#f4c49e')
      beam.value.set('#ffbe75')
      haze.value.set('#b7c6cc')
    }
    deep.value.set(region.deep)
    shallow.value.set(region.shallow)
    foam.value.set(region.foam)
    if (rain) foam.value.multiplyScalar(.66)
    if (dusk) foam.value.multiply(new T.Color('#ffdcc4'))
    scene.fog.color.copy(haze.value)
    scene.background.copy(horizon.value)
  }

  function draw(p,time) {
    dome.position.copy(camera.position)
    seconds.value=time
    uniforms.pixels.value=renderer.domElement.height
    const aerial=T.MathUtils.smoothstep(p.eye,55,145)
    const density=mode==='rain'?.0064:mode==='dusk'?.00455:mode==='clearing'?.0041:.00362
    scene.fog.density=uniforms.density.value=T.MathUtils.lerp(density,density*.26,aerial)
    drops.visible=storm.value>0&&p.eye<88
    halos.visible=evening.value>0&&p.eye<145
    if (drips) drips.visible=wet.value>0&&p.eye<88
  }

  function dispose() {
    resetHooks()
    removeMeshes(layer)
    for (const {value} of [tile,shelter,lightMap,finish]) value.dispose()
    scene.fog=initialFog
    scene.background=initialBackground
  }
  set(mode)
  return {load,set,draw,dispose}
}
