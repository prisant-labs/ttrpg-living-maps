import * as T from 'three'
import { rng, noise } from '../generation/random.mjs'
import { wetBanks } from '../geography/terrain.mjs'

// The river consists of two strips meeting the same surveyed cross-section at
// the cliff. Between them the falling sheet follows a free-fall parabola.
// The overlap keeps the waterline closed where the banks cut across triangles.
function strip(rows,columns,point) {
  const p=[], uv=[], indices=[]
  for (let i=0;i<=rows;i++) {
    for (let j=0;j<=columns;j++) {
      const side=j/columns*2-1
      p.push(...point(i,side))
      uv.push(side,i/rows)
      if (!i || !j) continue
      const a=i*(columns+1)+j
      indices.push(a-columns-2,a-1,a,a-columns-2,a,a-columns-1)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  return geometry
}

export function channel(w) {
  const { samples,fallZ,top,water }=w.river
  const rim=samples.findIndex(s=>s.z===fallZ)
  if (rim<1 || rim>=samples.length-1 || !(top>water)) {
    throw Error('The river needs a surveyed waterfall lip between its two reaches')
  }
  const head=samples.slice(0,rim+1)
  const tail=wetBanks(w).slice(rim)
  const source=samples[0]
  for (let i=1;i<=8;i++) head.unshift({x:source.x,z:source.z-i*17,width:source.width})
  const exit=tail.at(-1)
  if (w.kind==='port') {
    for (let i=1;i<=24;i++) tail.push({x:exit.x,z:exit.z+i*9,width:exit.width+Math.pow(i,1.25)*8})
  }
  const {x,width}=samples[rim]
  const drop=top-water
  const duration=Math.sqrt(2*drop/32.17)
  const run=3.2*duration
  const reach=(list,y)=>strip(list.length-1,14,(i,s)=>{
    const {x,z,width}=list[i]
    return [x+s*(width*.5+1.5),y,z]
  })
  const fall=strip(24,68,(i,s)=>{
    const t=i/24
    const fringe=noise((s+1)*13,4)-.5
    const fallWidth=width*.5+1.5-t*2.6+1.65*Math.pow(t,4)
    return [x+s*fallWidth,top-drop*t*t,fallZ+run*t+fringe*t*2.9]
  })
  return {
    upper:reach(head,top),
    lower:reach(tail,water),
    fall,
    duration,
    impact:new T.Vector3(x,water,fallZ+run),
    width
  }
}

// Interlocking rocks cut into the lip, breaking the silhouette without adding
// obstacles to the traversable land. The rocks are one vertex-colored batch.
function ledge(w) {
  const r=rng(w.seed+'/lip')
  const values=[],tints=[]
  const stone=new T.IcosahedronGeometry(1,0)
  const pos=stone.getAttribute('position')
  const {fallZ,top,samples}=w.river
  const {width,x}=samples.find(s=>s.z===fallZ)
  function rock(u,h,v,rx,ry,rz) {
    const angle=r.range(0,Math.PI), c=Math.cos(angle),s=Math.sin(angle)
    const hue=new T.Color(w.profile.rock).multiplyScalar(r.range(.44,.89))
    for (let i=0;i<pos.count;i++) {
      const X=pos.getX(i)*rx,Y=pos.getY(i)*ry,Z=pos.getZ(i)*rz
      values.push(x+u+X*c-Z*s+.14*Y,top+h+Y,fallZ+v+X*s+Z*c)
      tints.push(...hue.toArray())
    }
  }
  for (const side of [-1,1]) {
    const edge=side*width/2
    rock(edge,-3,-1,4.2,7.5,5.8)
    for (let j=0;j<12;j++) {
      const rx=r.range(1.4,3.6)
      rock(edge+r.range(-3,3),r.range(-3,1.9),r.range(-4.3,1.7),rx,rx*r.range(.7,1.8),rx)
    }
  }
  // Hide the distant source behind staggered crags. The near side of each
  // shoulder reaches into the high water, leaving the center channel open.
  for (const side of [-1,1]) {
    for (let i=0;i<11;i++) {
      const radius=r.range(9,16)
      const gap=width*.5-Math.min(width*.34,i*.9)
      const u=side*(gap+radius*.65+r.range(-1.5,1.5))
      rock(u,-2,-27-i*10,radius,r.range(7,19),radius)
    }
  }
  rock(-8,-8,-143,59,31,32)
  rock(21,-9,-151,41,39,47)
  stone.dispose()
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(values,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  geometry.computeVertexNormals()
  const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true}))
  mesh.name='Fall ledge'
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}

const shared=`
uniform float seconds, evening, storm, density;
uniform sampler2D tile;
uniform vec3 deep, shallow, foam, horizon, beam, lightDir, haze, impact;
uniform float width, duration;
vec3 veiled(vec3 tint,float distanceToEye){
  float fog=distanceToEye*density;
  return mix(tint,haze,1.-exp(-fog*fog));
}`

const riverVertex=shared+`
varying vec3 here;
varying vec2 stripUV;
uniform float upper;
void main(){
  here=position;
  stripUV=uv;
  float lip=upper>.5 ? 1.-smoothstep(.91,1.,uv.y) : 1.;
  float phase=position.z*1.28-seconds*2.43;
  float heave=sin(phase+position.x*.42)+.58*sin(phase*1.51-position.x*.82);
  here.y+=heave*.058*lip*(1.-uv.x*uv.x);
  gl_Position=projectionMatrix*viewMatrix*vec4(here,1.);
}`

const riverFragment=shared+`
varying vec3 here;
varying vec2 stripUV;
uniform float upper;
uniform vec2 bridge;
uniform sampler2D lightMap;

void main(){
  vec3 view=cameraPosition-here;
  float distanceToEye=length(view);
  vec3 look=normalize(view);
  float rim=abs(stripUV.x);
  // Flow slows at the shore. Both layers use the strip's lateral coordinate,
  // keeping highlights in the river even while its centreline turns.
  float s=seconds*(1.92-.42*rim);
  vec2 flow=vec2(stripUV.x*width*.54,here.z-s);
  vec2 curl=texture2D(tile,flow*vec2(.016,.012)).rg-.5;
  vec2 chop=texture2D(tile,flow*vec2(.023,.083)+curl*.064).rg;
  vec2 swell=texture2D(tile,vec2(flow.x*.04,here.z*.032-seconds*.035)+curl*.063).gr;
  vec2 normalXY=chop*.64+swell*.55-.595;
  vec3 normal=normalize(vec3(normalXY.x*.53,1.,normalXY.y*.92));
  float fresnel=pow(1.-clamp(dot(look,normal),0.,1.),3.);
  vec3 water=mix(deep,shallow,clamp(.10+.48*smoothstep(.28,.95,rim)+curl.x*.72+chop.x*.36,0.,1.));
  water*=mix(vec3(1.),vec3(.46,.5,.7),evening);
  vec3 reflection=mix(horizon,shallow,.44+.18*chop.x);
  water=mix(water,reflection,.38*fresnel+.075);
  float sun=max(0.,dot(reflect(-lightDir,normal),look));
  water+=beam*pow(sun,65.)*.97;
  water+=foam*smoothstep(.67,.84,.72*chop.x+.28*chop.y)*.29;
  // Drift away from the plunge pool and break into smaller bands downstream.
  vec2 pool=(here.xz-impact.xz)/vec2(width*.53,8.);
  float downstream=max(0.,pool.y);
  float plume=(1.-upper)*(1.-smoothstep(.69,2.35+curl.x,length(pool)));
  float wash=exp(-.29*downstream-1.9*pool.x*pool.x)*(1.-upper);
  float broken=texture2D(tile,flow*.049+curl*.16).r;
  float breakers=smoothstep(.36,.73,broken+.28*chop.y);
  float whitecaps=smoothstep(.68,.86,chop.g+.27*curl.x);
  water+=foam*whitecaps*.41;
  float froth=plume*(.41+breakers*.62)+wash*max(0.,broken-.46)*.96;
  float shore=smoothstep(.72+.2*curl.x,.98,rim)*breakers;
  float lip=upper*smoothstep(.94,1.,stripUV.y);
  water=mix(water,foam,clamp(froth+shore*.56+lip*(.2+breakers*.45),0.,.98));
  float shade=1.-smoothstep(bridge.y*.39,bridge.y*.78,abs(here.z-bridge.x));
  water*=1.-shade*.54;
  vec4 lamp=texture2D(lightMap,here.xz/512.+.5);
  vec2 rel=(lamp.ba*255.-128.)*.25;
  float sideways=abs(dot(rel,normalize(vec2(-look.z,look.x)+.00001))+curl.y*3.);
  float reflectionLine=(1.-smoothstep(.18,2.26,sideways))*smoothstep(-1.,.2,-dot(look.xz,rel));
  water+=vec3(1.,.42,.087)*evening*lamp.g*(.12+reflectionLine*2.38)*chop.y;
  gl_FragColor=vec4(veiled(water,distanceToEye),1.);
  #include <colorspace_fragment>
}`

const fallVertex=shared+`
varying vec2 stripUV;
varying vec3 here;
void main(){
  here=position;
  stripUV=uv;
  float t=uv.y;
  float speed=seconds/duration;
  here.x+=min(1.,t*8.)*pow(abs(uv.x),4.)*.58*sin(t*21.+speed*9.+uv.x*8.);
  here.z+=t*.31*sin(uv.x*36.+(t-speed)*8.);
  gl_Position=projectionMatrix*viewMatrix*vec4(here,1.);
}`

const fallFragment=shared+`
varying vec2 stripUV;
varying vec3 here;
void main(){
  float t=stripUV.y;
  float x=stripUV.x;
  // Equal changes in t cover greater distances as the water accelerates.
  float trail=t-seconds/duration;
  float drift=texture2D(tile,vec2(x*.73,trail*.66)).r-.5;
  x+=drift*(.009+.037*t);
  float ragged=texture2D(tile,vec2(x*.43,trail*.81)).g;
  if(abs(x)>.91+.10*ragged) discard;
  vec2 comb=texture2D(tile,vec2(x*.55,trail*.29)).rg;
  float ribs=texture2D(tile,vec2(x*.94,trail*.126+comb.r*.014)).g;
  float facet=smoothstep(.27,.61,comb.r*.72+ribs*.28);
  float foamBands=smoothstep(.49,.78,ribs+comb.r*.37-.17);
  float edge=1.-smoothstep(.66,.98,abs(x)+.09*(comb.g-.5));
  float veil=smoothstep(.41,.57,texture2D(tile,vec2(x*.6,.854)).r+drift*.14);
  vec3 tint=mix(deep,shallow,.11+.6*facet)*mix(.53,1.,edge);
  tint=mix(tint,foam,clamp(.03+foamBands*.57+facet*.16+veil*.17+smoothstep(.57,.99,t)*.38,0.,1.));
  tint=mix(tint,foam,(1.-smoothstep(.0,.115,t))*.55);
  gl_FragColor=vec4(veiled(tint,length(cameraPosition-here)),1.);
  #include <colorspace_fragment>
}`

// A single draw handles several sizes of mist and droplets. Changing the
// animation clock never rebuilds the buffer. A paused instant is repeatable.
function plumeGeometry(seed) {
  const r=rng(seed+'/falls'),positions=[],particles=[]
  for (let i=0;i<960;i++) {
    const mist=i<65
    positions.push(r.range(-.49,.49),r.range(-1,1),r.range(-1,1))
    particles.push(r(),mist?r.range(2.6,4.9):r.range(.36,1.29),mist?r.range(4,15):r.range(.07,.35),mist?1:0)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('motion',new T.Float32BufferAttribute(particles,4))
  return geo
}

const sprayVertex=shared+`
attribute vec4 motion;
uniform float pixels;
varying float opacity, mist, phase;
void main(){
  mist=motion.w;
  phase=fract(motion.x+seconds/motion.y);
  float age=phase*motion.y;
  vec3 p=impact+vec3(position.x*width,.05,.8);
  if(mist>.5){
    p+=vec3((2.2+position.y)*age,age*(1.5+position.z),position.z*4.+age*1.1);
  }else{
    p+=vec3(position.y*age*5.,16.085*age*(motion.y-age),age*(5.+position.z*4.));
  }
  vec4 pos=viewMatrix*vec4(p,1.);
  float size=motion.z*(1.+mist*phase);
  opacity=sin(phase*3.14159)*mix(.86,.235,mist);
  gl_Position=projectionMatrix*pos;
  gl_PointSize=clamp(size*pixels*.5*projectionMatrix[1][1]/max(1.,-pos.z),1.,180.);
}`

const sprayFragment=shared+`
varying float opacity, mist, phase;
void main(){
  vec2 uv=gl_PointCoord-.5;
  float r=length(uv);
  float fade=1.-smoothstep(mix(.3,.0,mist),.5,r);
  float n=texture2D(tile,uv*.27+vec2(phase*.072,phase*.03)).r;
  float alpha=opacity*fade*mix(1.,n*1.35+.34,mist);
  gl_FragColor=vec4(foam,alpha);
  #include <colorspace_fragment>
}`

export function waterworks(w,common) {
  const group=new T.Group()
  group.name='River and falls'
  const {upper,lower,fall,impact,width,duration}=channel(w)
  const uniforms={...common,impact:{value:impact},width:{value:width},duration:{value:duration},
    bridge:{value:new T.Vector2(w.bridge.z,w.bridge.width)}}
  for (const geometry of [upper,lower]) {
    const material=new T.ShaderMaterial({
      vertexShader:riverVertex,fragmentShader:riverFragment,side:T.DoubleSide,
      uniforms:{...uniforms,upper:{value:Number(geometry===upper)}}
    })
    group.add(new T.Mesh(geometry,material))
  }
  group.add(new T.Mesh(fall,new T.ShaderMaterial({
    vertexShader:fallVertex,fragmentShader:fallFragment,side:T.DoubleSide,uniforms
  })))
  const plume=new T.Points(plumeGeometry(w.seed),new T.ShaderMaterial({
    vertexShader:sprayVertex,fragmentShader:sprayFragment,uniforms,transparent:true,depthWrite:false
  }))
  plume.frustumCulled=false
  plume.renderOrder=12
  group.add(plume,ledge(w))
  return group
}
