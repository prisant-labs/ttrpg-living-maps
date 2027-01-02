// This optional effect owns neither the host clock nor a saved visit.
export function acceptsFlight(spec) {
  const within = (v, min, max) => Number.isFinite(v) && v >= min && v <= max
  return spec?.version === 'flight/1' && spec.space === 'outdoor' &&
    spec.units === 'ft' && spec.clock === 'scene' &&
    Number.isInteger(spec.count) && within(spec.count, 1, 64) &&
    within(spec.x, -1e5, 1e5) && within(spec.z, -1e5, 1e5) &&
    within(spec.altitude, -1e5, 1e5) && within(spec.radius, 20, 2000) &&
    within(spec.highestRoof, -1e5, 1e5) && spec.altitude - spec.highestRoof >= 22
}

// Right-handed coordinates. Local +Z is the bill and X runs along the wings.
function makeFlight(Geometry,Attribute,Material,Mesh,side,uniforms,count){
 const position=[],colour=[]
 function face(tint,...pts){
  for(const p of pts){position.push(...p);colour.push(...tint)}
 }
 const ink=[.058,.071,.089],slate=[.16,.19,.23],ash=[.32,.36,.39],cream=[.83,.79,.68],rust=[.59,.28,.065]
 // Variable elliptical sections through the tail, breast, nape and head.
 const rings=[[-.63,.035,.09,.07],[-.27,.03,.15,.145],[.12,.01,.20,.195],[.31,.06,.145,.16],[.43,.14,.114,.124],[.55,.135,.087,.081],[.58,.12,.044,.04]]
 const arc=(r,i)=>[r[2]*Math.sin(i*Math.PI/4),r[1]+r[3]*Math.cos(i*Math.PI/4),r[0]]
 for(let i=1;i<rings.length;i++)for(let j=0;j<8;j++){
  const a=rings[i-1],b=rings[i],shade=j<2||j>5?(i>=4?ink:slate):(i>2?cream:ash)
  face(shade,arc(a,j),arc(a,j+1),arc(b,j))
  face(shade,arc(b,j),arc(a,j+1),arc(b,j+1))
 }
 for(let sign of [-1,1]){
  const p=(x,y,z)=>[x*sign,y,z]
  face(rust,p(0,.16,.56),p(.055,.102,.52),p(0,.095,.74))
  face(rust,p(0,.08,.54),p(.055,.102,.52),p(0,.095,.74))
  face(ink,p(0,.08,-.35),p(.225,.07,-1.04),p(.025,.06,-.78))
  face(slate,p(0,.08,-.35),p(.225,.07,-1.04),p(.095,.035,-.39))
  const spars=[[.11,.085,.22,-.29],[.49,.17,.185,-.38],[.95,.213,.315,-.26],[1.36,.158,.15,-.315],[1.72,.11,-.11,-.40],[2.08,.032,-.49,-.52]]
  const edge=(i,b)=>p(spars[i][0],spars[i][1]-(b?.047:0),spars[i][b?3:2])
  for(let i=1;i<spars.length;i++){
   face(i>=4?ink:ash,edge(i-1,0),edge(i-1,1),edge(i,0))
   face(i>=4?ink:slate,edge(i-1,1),edge(i,1),edge(i,0))
  }
  for(let i=0;i<4;i++)face(ink,p(1.34+.12*i,.118-.018*i,-.28-.036*i),p(1.49+.115*i,.111-.019*i,-.26-.057*i),p(1.61+.137*i,.032-.012*i,-.54-.025*i))
 }
 // Share tones along the wing spars to avoid a checkerboard over the feathers.
 for(let i=0;i<position.length;i+=3){
  const span=Math.abs(position[i])
  if(span<.45)continue
  const light=Math.min(1,Math.max(0,(span-1.04)/.62))
  const shade=position[i+2]<-.18?ash:cream
  for(let j=0;j<3;j++)colour[i+j]=shade[j]*(1-light)+ink[j]*light
 }
 const geo=new Geometry()
 geo.setAttribute('position',new Attribute(position,3))
 geo.setAttribute('tone',new Attribute(colour,3))
 const shader=new Material({side,uniforms:{...uniforms},vertexShader:`
 uniform float uTime;
 uniform vec3 uFogColor;
 uniform float uNight;
 attribute vec3 tone;
 varying vec3 tint;
 void main(){
  float id=float(gl_InstanceID),seed=id*2.39996;
  float clock=uTime*(1.+.10*cos(seed*3.));
  float beat=clock*9.3+seed;
  float flying=smoothstep(-.42,.58,sin(clock*1.15+seed)+.21*sin(clock*2.74+seed));
  vec3 p=position;
  float span=abs(p.x);
  float inner=clamp(span-.16,0.,.775);
  float outer=max(0.,span-.935);
  float elbow=.48*flying*sin(beat);
  float wrist=.70*flying*sin(beat-.79-.44*outer);
  p.y+=inner*sin(elbow)+outer*sin(wrist);
  p.x-=sign(p.x)*(inner*(1.-cos(elbow))+outer*(1.-cos(wrist)));
  p.z-=outer*.09*flying*cos(beat-.49);
  p.y+=.02*sin(beat-1.4)*flying;
  vec4 eye=modelViewMatrix*instanceMatrix*vec4(p,1.);
  tint=mix(tone*(1.-.48*uNight),uFogColor,1.-exp(-.0000025*dot(eye.xyz,eye.xyz)));
  gl_Position=projectionMatrix*eye;
 }`,fragmentShader:`
 varying vec3 tint;
 void main(){gl_FragColor=vec4(tint*(gl_FrontFacing?1.:.88),1.);
 #include <colorspace_fragment>
 }`})
 const flock=new Mesh(geo,shader,count)
 flock.name='Articulated flock'
 return flock
}


export function createFlight(T, spec) {
  if (!acceptsFlight(spec)) throw new TypeError('Expected a supported outdoor flight volume')
  const { count, x, z, altitude, radius } = spec
  const { BufferGeometry, Float32BufferAttribute, ShaderMaterial, InstancedMesh, DoubleSide } = T
  const uniforms = {
    uTime: {value: 0}, uNight: {value: 0}, uFogColor: {value: new T.Color(0xb5cad6)}
  }
  const mesh = makeFlight(BufferGeometry, Float32BufferAttribute, ShaderMaterial,
    InstancedMesh, DoubleSide, uniforms, count)
  mesh.frustumCulled = false
  const matrix = new T.Matrix4(), rotation = new T.Quaternion(), angles = new T.Euler()
  const center = new T.Vector3(), scale = new T.Vector3()
  const {sin, cos, atan2, hypot} = Math
  const paths = Array.from({length: count}, (_, i) => {
    const phase = i * 2.399963
    const rz = radius * (1 + .23 * sin(phase))
    return {phase, rx: rz * 1.4, rz, speed: (16 + 2 * cos(phase)) / radius,
      shift: i * .39 + .18 * sin(phase), size: .89 + .12 * sin(i * 5)}
  })
  function update(seconds, night = 0, fog) {
    if (!Number.isFinite(seconds) || !Number.isFinite(night) || night < 0 || night > 1)
      throw new RangeError('Expected finite scene seconds and night fraction')
    mesh.visible = night < .5
    if (!mesh.visible) return
    uniforms.uTime.value = seconds
    uniforms.uNight.value = night
    if (fog) uniforms.uFogColor.value.copy(fog)
    for (let i = 0; i < count; i++) {
      const {phase, rx, rz, speed, shift, size} = paths[i]
      const a = seconds * speed + shift, b = seconds * .29 + phase
      const dx = -rx * speed * sin(a), dz = rz * speed * cos(a)
      const pitch = -atan2(1.16 * cos(b), hypot(dx, dz))
      // Turn into the ellipse. Vary the bank with curvature and ease out on long legs.
      const bank = .09 + .16 * cos(a) ** 2 + .045 * sin(phase + seconds * .72)
      rotation.setFromEuler(angles.set(pitch, atan2(dx, dz), bank, 'YXZ'))
      center.set(x + rx * cos(a), altitude + 12 * sin(phase) + 4 * sin(b), z + rz * sin(a))
      matrix.compose(center, rotation, scale.setScalar(size))
      mesh.setMatrixAt(i, matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  update(0)
  return {mesh, update, dispose() {
    mesh.removeFromParent()
    mesh.dispose()
    mesh.geometry.dispose()
    mesh.material.dispose()
  }}
}
