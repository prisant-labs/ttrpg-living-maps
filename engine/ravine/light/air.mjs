import * as T from 'three'
import {fbm,rng} from '../../generation/random.mjs'

export const fieldGLSL=`
uniform sampler2D cutCover,cutNoise;
uniform float cutTime,cutRain,cutWet,cutSun,cutMist,cutLamp,cutRich,cutEV,cutReflection,cutDay;
uniform vec3 cutTop,cutHaze,cutRim,cutCloud,cutBeam,cutLightDir;
float heightAt(vec2 p){
  vec2 uv=(p-vec2(0.,32.))/288.+.5;
  if(any(greaterThanEqual(abs(uv-.5),vec2(.5))))return -128.;
  return texture2D(cutCover,uv).r;
}
vec3 finishColor(vec3 rgb){
  rgb=max(vec3(0.),rgb*cutEV);
  vec3 d=max(rgb-.76,vec3(0.));
  return min(rgb,vec3(.76))+d/(1.+d*4.2);
}
`

function paper(){
  const side=192, data=new Uint8Array(side*side*4), r=rng('cut-rag')
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const k=4*(j*side+i)
    data[k]=255*fbm(i*5/side,j*5/side,5,5)
    data[k+1]=255*fbm(i*21/side,j*21/side,3,21)
    data[k+2]=255*r()
    data[k+3]=255
  }
  const t=new T.DataTexture(data,side,side)
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.generateMipmaps=true;t.needsUpdate=true
  return t
}

const sky=`
varying vec3 cutRay;
void main(){
  vec3 r=normalize(cutRay);
  float h=max(0.,r.y);
  vec2 drift=vec2(-.003,.0008)*cutTime;
  vec2 uv=r.xz/(h+.16);
  float sun=max(0.,dot(r,cutLightDir));
  vec3 sky=mix(cutRim,cutTop,pow(smoothstep(0.,.88,h),.64));
  vec2 wash=texture2D(cutNoise,uv*vec2(.094,.144)+drift).rg;
  float wisps=texture2D(cutNoise,uv*vec2(.07,.31)+drift*.53).r;
  float bank=wash.x+.105*(wash.y-.5)+.13*(wisps-.55)+.18*(1.-cutDay)-cutDay*pow(sun,9.)*.39;
  float cloud=smoothstep(.445,.55,bank);
  float edge=1.-smoothstep(.009,.041,abs(bank-.483));
  vec3 mass=mix(cutRim,cutCloud,smoothstep(.025,.58,h))*(1.3-.54*wash.x);
  mass+=cutBeam*edge*.34*cutSun;
  sky=mix(sky,mass,cloud*.94);
  sky+=cutBeam*cutSun*(.11+.89*(1.-cloud))*(.54*pow(sun,11.)+1.14*pow(sun,225.)+2.*smoothstep(.9987,.9991,sun));
  // Distant silhouettes in successive washes, behind the modeled rim.
  for(int i=0;i<3;i++){
    float f=float(i);
    vec2 hill=texture2D(cutNoise,r.xz*(.50+.18*f)+f*.7).rg;
    float ridge=.075-.056*f+(hill.x-.43)*.29+(hill.y-.54)*.045;
    sky=mix(sky,mix(cutHaze,cutTop,.065+.145*f),1.-smoothstep(ridge-.003,ridge+.003,r.y));
  }
  gl_FragColor=vec4(finishColor(sky),1.);
  #include <colorspace_fragment>
}`

const rain=`
attribute vec2 ends;
varying float density;
void main(){
  float speed=27.+12.*ends.x;
  vec2 origin=cameraPosition.xz;
  vec2 p=origin+mod(position.xz-origin+46.,92.)-46.;
  float y=cameraPosition.y+mod(position.y-cameraPosition.y-cutTime*speed+28.,56.)-28.;
  float hit=heightAt(p);
  vec3 at=vec3(p.x,y,p.y);
  float d=distance(at,cameraPosition);
  density=.32*(.35+.65*ends.x)*smoothstep(1.1,6.,d)*(1.-smoothstep(29.,46.,d))
          *smoothstep(.07,1.2,y-hit)*(1.-smoothstep(22.,28.,abs(y-cameraPosition.y)))
          *(1.-.86*ends.y)*smoothstep(ends.x*.88,ends.x*.88+.12,cutRain);
  at.y+=ends.y*(.36+.61*ends.x);
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
}`
const drip=`
attribute vec2 ends;
varying float density;
void main(){
  float interval=1.04+ends.x*.66;
  float t=mod(cutTime+ends.x*17.,interval);
  vec3 p=position;
  p.y-=16.085*t*t;
  float d=distance(cameraPosition,p);
  float ground=heightAt(p.xz);
  density=.72*smoothstep(0.,.32,p.y-ground)*smoothstep(1.,5.,d)*(1.-smoothstep(15.,54.,d));
  density*=smoothstep(ends.x*.98,ends.x*.98+.02,cutWet)*(1.-.71*ends.y);
  p.y+=ends.y*(.055+t*.24);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`

function lines(uniforms,points,weights,program){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('ends',new T.Float32BufferAttribute(weights,2))
  const obj=new T.LineSegments(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:fieldGLSL+program,fragmentShader:`
      varying float density;
      void main(){
        gl_FragColor=vec4(.76,.88,1.,density);
        #include <colorspace_fragment>
      }`
  }))
  obj.frustumCulled=false;obj.renderOrder=41
  return obj
}

// Kit's non-casting glow batch consists of closed boxes. One billboard
// per lens, tested against opaque depth, follows its cutaway layer.
function glows(scene,group,uniforms){
  const lights=[]
  scene.traverse(node=>{
    if(node.name!=='glow'||!node.isMesh||node.castShadow)return
    const p=node.geometry.getAttribute('position')
    if(!p||p.count%36)return
    const points=[],a=new T.Vector3(),box=new T.Box3()
    for(let i=0;i<p.count;i+=36){
      box.makeEmpty()
      for(let j=i;j<i+36;j++)box.expandByPoint(a.fromBufferAttribute(p,j))
      if(box.getSize(a).length()>2)continue
      box.getCenter(a)
      points.push(a.x,a.y,a.z)
    }
    if(points.length)lights.push({node,points})
  })
  const lens=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float cutLamp,cutPixels;
      varying float glow;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        float d=length(eye.xyz);
        glow=cutLamp*(1.-smoothstep(52.,126.,d))*smoothstep(1.,5.,d);
        eye.xyz-=normalize(eye.xyz)*.41;
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(cutPixels*projectionMatrix[1][1]*2.64/max(.5,-eye.z),1.,200.);
      }`,
    fragmentShader:`varying float glow;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float r=dot(q,q);
        gl_FragColor=vec4(1.,.36,.055,glow*(.19*exp(-4.8*r)+.34*exp(-26.*r)+.45*exp(-112.*r)));
        #include <colorspace_fragment>
      }`
  })
  for(const source of lights){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(source.points,3))
    const obj=source.halo=new T.Points(geo,lens)
    obj.renderOrder=42
    obj.matrixAutoUpdate=false
    obj.matrix.copy(source.node.matrixWorld)
    group.add(obj)
  }
  return {update(s){
    for(const {halo,node} of lights){
      halo.visible=!s.gray&&s.lamp>0
      for(let p=node;halo.visible&&p;p=p.parent)halo.visible=p.visible
    }
  },dispose(){
    for(const {halo} of lights){halo.removeFromParent();halo.geometry.dispose()}
    lens.dispose()
  }}
}

export function air(group,field,scene,renderer){
  const noise=paper(),u={cutNoise:{value:noise},cutCover:{value:field.cover}}
  for(const key of ['Top','Haze','Rim','Cloud','Beam'])u['cut'+key]={value:new T.Color()}
  for(const key of ['Time','Rain','Wet','Sun','Mist','Lamp','Rich','EV','Reflection','Day'])u['cut'+key]={value:0}
  u.cutLightDir={value:field.source}
  u.cutPixels={value:0}
  const halos=glows(scene,group,u)
  const dome=new T.Mesh(new T.SphereGeometry(1,32,18),new T.ShaderMaterial({
    uniforms:u,depthWrite:false,side:T.BackSide,
    vertexShader:`varying vec3 cutRay;
      void main(){
        cutRay=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:fieldGLSL+sky
  }))
  dome.frustumCulled=false;dome.renderOrder=200
  const r=rng('cut-shower'),p=[],w=[]
  for(let i=0;i<9700;i++){
    const x=r()*92,y=r()*56,z=r()*92,s=r()
    p.push(x,y,z,x,y,z);w.push(s,0,s,1)
  }
  const drops=lines(u,p,w,rain)
  // Find free drips along abrupt drops in the actual covered surface.
  const beads=[],ends=[]
  for(let j=-84;j<100;j++)for(let i=-100;i<100;i++){
    const x=i*.5+.125,z=j*.5+.125
    const y=field.sky(x,z),below=field.sky(x,z+.32)
    if(y-below<5||below< -45)continue
    beads.push(x,y,z+.32,x,y,z+.32)
    const a=r()
    ends.push(a,0,a,1)
  }
  const eaves=lines(u,beads,ends,drip)
  group.add(dome,drops,eaves)
  return {uniforms:u,update(camera,s,ev){
    u.cutPixels.value=renderer.domElement?.height??640
    halos.update(s)
    dome.position.copy(camera.position)
    dome.scale.setScalar(camera.far*.5)
    const aerial=camera.position.y>75
    drops.visible=!aerial&&s.motion&&s.rain>0&&!s.gray
    eaves.visible=!aerial&&s.motion&&s.rich&&s.wet>.3
    for(const k of ['Rain','Wet','Sun','Reflection','Lamp','Mist'])u['cut'+k].value=s[k.toLowerCase()]
    u.cutTime.value=s.seconds
    u.cutEV.value=2**ev
    u.cutRich.value=+s.rich
    u.cutDay.value=s.dusk?0:s.part
    const tint=(key,dark,wet,dry)=>{
      const v=u['cut'+key].value
      if(s.dusk)v.set(dark)
      else v.set(wet).lerp(new T.Color(dry),s.part)
    }
    tint('Top','#252345','#284568','#2877a4')
    tint('Cloud','#67445b','#526681','#fff1cb')
    tint('Rim','#ff9854','#b4cad5','#fff2d7')
    tint('Haze','#a38198','#8ca5b8','#a9c5ce')
    tint('Beam','#ff954d','#c6dcff','#ffdb9a')
  },dispose(){
    halos.dispose()
    noise.dispose()
    for(const obj of [dome,drops,eaves]){obj.geometry.dispose();obj.material.dispose()}
  }}
}
