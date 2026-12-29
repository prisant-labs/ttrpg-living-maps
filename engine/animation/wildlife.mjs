import * as T from 'three'
import { rng } from '../generation/random.mjs'
import { toWorld } from '../geography/coordinates.mjs'
import { vents } from '../geography/roofs.mjs'

// A single static buffer per place. The studio clock controls every movement.
function specks(w,shared,random) {
  const positions=[], motion=[]
  const ember=w.kind==='forge'
  function emit(x,y,z) {
    positions.push(x,y,z)
    motion.push(random(),random(),random(),random())
  }
  if (ember) {
    for (const b of w.buildings.filter(b=>b.landmark)) {
      for (const [u,h,v] of vents(b)) {
        const [x,z]=toWorld(b,u,v)
        for (let i=0;i<58;i++) emit(x,b.base+h+2.28,z)
      }
    }
  } else {
    for (const {x,y,z,height,radius} of w.trees) {
      const n=height>26?13:4
      for (let i=0;i<n;i++) {
        emit(x+random.range(-radius,radius),y+random.range(1.4,height*.59),z+random.range(-radius,radius))
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('motion',new T.Float32BufferAttribute(motion,4))
  const material=new T.ShaderMaterial({
    uniforms:{...shared,ember:{value:ember?1:0}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float seconds, ember, pixels, evening, storm;
      attribute vec4 motion;
      varying float brightness;
      void main(){
        vec3 p=position;
        float angle=motion.x*6.283;
        float beat=seconds*(.78+motion.z*.65)+angle;
        float age=fract(motion.w+seconds*(.24+motion.z*.41));
        if (ember>.5){
          float r=(1.+age*3.)*motion.y;
          p+=vec3(cos(angle+age)*r+age*age*3.5,age*(5.+motion.z*13.),sin(angle+age)*r);
          brightness=smoothstep(0.,.13,age)*(1.-age);
        } else {
          p+=vec3(3.1*cos(beat*.45),sin(beat)*1.1,sin(beat*.72)*1.8);
          brightness=.32+.58*evening+.26*sin(beat*2.);
        }
        vec4 view=viewMatrix*vec4(p,1.);
        float dist=length(view.xyz);
        brightness*=(1.-smoothstep(60.,155.,dist))*(1.-.86*storm)*smoothstep(2.,13.,dist);
        float diameter=mix(.13,.32,ember)*(.74+.53*motion.y);
        gl_PointSize=clamp(diameter*.5*pixels*projectionMatrix[1][1]/max(-view.z,1.),1.4,10.);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      uniform float ember;
      varying float brightness;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        vec3 tint=mix(vec3(1.,.86,.21),vec3(1.,.26,.025),ember);
        gl_FragColor=vec4(tint,brightness*(1.-smoothstep(.02,.96,dot(d,d))));
        #include <colorspace_fragment>
      }`
  })
  const points=new T.Points(geo,material)
  points.frustumCulled=false
  points.name=ember?'Foundry sparks':'Canopy motes'
  points.renderOrder=29
  return points
}

// The port flock follows a banked ellipse above the rigging. Each bird has a
// breast, beak, tail and paired wings with dark swept tips. The outer feathers
// lag the shoulder, with intervals of gliding between flaps.
function gulls(shared,random) {
  const positions=[],pigments=[],flights=[]
  for (let i=0;i<7;i++) {
    const flight=[random.range(0,6.28),random.range(19,34),40+2.4*i,random.range(.53,.79)]
    function face(tone,...pts) {
      const tint=new T.Color(tone).toArray()
      for (const point of pts) {
        positions.push(...point)
        pigments.push(...tint)
        flights.push(...flight)
      }
    }
    const dark='#26344d',feather='#fff8e6',pearl='#aabccc'
    for (const sign of [-1,1]) {
      const breast=[sign*.23,0,0],throat=[0,.04,.94]
      const elbow=[sign*1.26,.43,.25],back=[sign*1.38,.36,-.36]
      const shoulder=[0,.21,.33],rump=[0,.09,-.86]
      face(feather,breast,elbow,shoulder)
      face(pearl,breast,rump,back)
      face(feather,breast,back,elbow)
      face(pearl,elbow,back,[sign*2.35,.27,-.31])
      face(dark,back,[sign*2.35,.27,-.31],[sign*2.88,.16,-.78])
      face(feather,throat,shoulder,breast)
      face(pearl,breast,rump,[0,-.19,.27])
      face(feather,rump,[sign*.43,.14,-1.33],[0,.1,-1.31])
      face('#dc831d',throat,[sign*.13,.065,.72],[0,-.04,1.28])
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('feather',new T.Float32BufferAttribute(pigments,3))
  geometry.setAttribute('flight',new T.Float32BufferAttribute(flights,4))
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:shared,
    vertexShader:`
      attribute vec3 feather;
      attribute vec4 flight;
      uniform float seconds,evening,density;
      uniform vec3 haze;
      varying vec3 shade;
      void main(){
        float angle=flight.x+seconds*flight.w;
        vec3 p=position;
        float span=abs(p.x);
        float flap=sin(seconds*12.7+flight.x-span*.48)*smoothstep(-.35,.48,sin(angle*2.));
        float bank=.22+sin(angle)*.14;
        p.y+=span*.36*flap+p.x*bank;
        p.x*=1.-.092*abs(flap);
        vec3 axis=vec3(cos(angle),0.,sin(angle));
        vec3 along=vec3(-axis.z,0.,axis.x);
        vec3 center=vec3(0.,flight.z+2.3*sin(angle*1.54),76.)+axis*flight.y;
        vec3 world=center+p.x*axis+p.z*along+vec3(0.,p.y,0.);
        world.z+=10.*axis.z;
        float dist=length(cameraPosition-world)*density;
        shade=mix(feather*(1.-.39*evening),haze,1.-exp(-dist*dist));
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 shade;
      void main(){
        gl_FragColor=vec4(shade,1.);
        #include <colorspace_fragment>
      }`
  })
  const birds=new T.Mesh(geometry,mat)
  birds.name='Inlet gulls'
  birds.frustumCulled=false
  return birds
}

export function localMotion(w,uniforms) {
  const random=rng(w.seed+'/motion')
  return w.kind==='port'?gulls(uniforms,random):specks(w,uniforms,random)
}
