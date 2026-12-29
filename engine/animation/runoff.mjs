import * as T from 'three'
import { rng } from '../generation/random.mjs'

// A sparse row of falling beads catches the light at roof edges. Each point
// starts from a fixed gutter. Gravity is in feet per second squared, just as
// for the waterfall. Slower releases continue after the cloudburst stops.
const vertexShader = `
attribute vec3 leak;
uniform float seconds,storm;
uniform sampler2D lightMap;
varying vec3 tint;
varying float opacity;
void main() {
  float cycle=leak.y*(1.0+2.5*(1.0-storm));
  float age=mod(seconds+leak.x*cycle,cycle);
  float y=position.y-16.085*age*age;
  vec3 p=vec3(position.x+.34*age,y,position.z+.18*age);
  vec4 view=viewMatrix*vec4(p,1.);
  float dist=length(view.xyz);
  float lamp=texture2D(lightMap,p.xz/512.+.5).g;
  tint=mix(vec3(.42,.76,1.),vec3(1.,.64,.18),max(lamp,(1.-storm)*.7));
  opacity=(1.-smoothstep(16.,55.,dist))*smoothstep(1.,5.,dist)*.57;
  opacity*=smoothstep(leak.z,leak.z+.25,y);
  p.y+=uv.x*min(.35,.06+age*.36);
  opacity*=1.-.75*uv.x;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`

const fragmentShader = `
varying vec3 tint;
varying float opacity;
void main() {
  gl_FragColor=vec4(tint,opacity);
  #include <colorspace_fragment>
}`

export function runoff(gutters, uniforms) {
  const pos=[], leaks=[], ends=[]
  for (const [a,b,base] of gutters) {
    const r=rng('gutter/'+a)
    const n=Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])*.96)
    const duration=Math.sqrt((a[1]-base)/16.085)
    for (let j=0;j<n;j++) {
      const t=(j+r())/n
      const p=a.map((v,i)=>v+(b[i]-v)*t)
      const leak=[r(),duration*r.range(1.02,1.88),base]
      pos.push(...p,...p)
      leaks.push(...leak,...leak)
      ends.push(0,0,1,0)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('leak',new T.Float32BufferAttribute(leaks,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(ends,2))
  const lines=new T.LineSegments(geometry,new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending
  }))
  lines.name='Rainwater off the eaves'
  lines.frustumCulled=false
  lines.renderOrder=32
  return lines
}
