import * as T from 'three'

// Draw at the far plane after solid surfaces. The camera rotation moves the
// sky but translation cannot slide a cloud or a star relative to the horizon.
export function makeSky() {
  const uniforms = {
    keyDir: { value: new T.Vector3() }, haze: { value: new T.Color() },
    day: { value: 0 }, noon: { value: 0 }, wind: { value: 0 },
    storm: { value: 0 }, lite: { value: false }
  }
  const sky = new T.Mesh(new T.BoxGeometry(2,2,2), new T.ShaderMaterial({
    uniforms, side: T.BackSide, fog: false, depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * ray, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 keyDir, haze;
      uniform float day, noon, wind, storm;
      uniform bool lite;

      float hash(vec2 p) {
        vec3 a = fract(p.xyx * vec3(.1031, .11369, .13787));
        a += dot(a, a.yzx + 19.19);
        return fract((a.x+a.y)*a.z);
      }
      float cloudNoise(vec2 p) {
        vec2 q = floor(p), r = fract(p);
        r = r*r*(3.-2.*r);
        return mix(mix(hash(q),hash(q+vec2(1,0)),r.x),
                   mix(hash(q+vec2(0,1)),hash(q+1.),r.x),r.y);
      }
      float bank(vec2 p) {
        mat2 m = mat2(1.69,1.13,-1.13,1.69);
        float n = .52*cloudNoise(p);
        p = m*p + 43.2;
        n += .26*cloudNoise(p);
        p = m*p - 9.3;
        n += .135*cloudNoise(p);
        if(lite) return n+.043;
        p = m*p;
        return n + .065*cloudNoise(p)+.023*cloudNoise(m*p);
      }
      void main() {
        vec3 d = normalize(ray);
        float height = max(d.y,0.);
        float mu = clamp(dot(d,keyDir),-1.,1.);
        float radius = length(d-keyDir);
        float clear = 1.-storm;
        vec3 zenith = mix(vec3(.006,.016,.056),
                           mix(vec3(.036,.134,.33),vec3(.045,.236,.51),noon),day);
        zenith = mix(zenith,vec3(.06,.092,.15)*(.32+.68*day),storm);
        vec3 rim = mix(vec3(.099,.167,.30),mix(vec3(1.48,.64,.31),vec3(.78,1.06,1.23),noon),day);
        rim = mix(rim,haze,.18+.7*storm);
        // Short blue paths overhead, warm long paths at the horizon.
        vec3 col = mix(zenith,rim,exp(-height*5.6));
        col += zenith * (.21+.24*mu*mu);
        vec3 light = mix(vec3(.49,.78,1.3),mix(vec3(1.6,.76,.245),vec3(1.,.93,.76),noon),day);
        float g = .77;
        float scatter = (1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
        col += light*clear*(.034*scatter+.36*exp(-radius*7.))*(.35+.65*day);

        if(day<.99 && d.y>.015) {
          vec2 star = d.xz/(1.+d.y)*245.;
          float seed = hash(floor(star));
          float pin = 1.-smoothstep(.01,.235,length(fract(star)-.5));
          col += vec3(.97,1.04,1.26)*pin*smoothstep(.969,1.,seed)*
                 smoothstep(.015,.24,height)*(1.-day)*clear;
        }
        float disk = 1.-smoothstep(.027,.030,radius);
        vec3 tangent = normalize(cross(keyDir,vec3(0,1,0)));
        float phase = smoothstep(-.004,.004,length(d-keyDir-.016*tangent)-.024);
        col += disk*light*mix(.09+2.7*phase,6.,day)*clear;

        if(height>.004) {
          vec2 p = d.xz/(height+.115)*1.48;
          p.x += wind;
          p.y += .19*wind;
          float mass = bank(p);
          float edge = .56-storm*.23;
          float body = smoothstep(edge-.052,edge+.089,mass);
          // The shifted field models a lit cloud lip and a cool recessed underside.
          float back = bank(p+keyDir.xz*.097+vec2(0.,.045));
          float lip = clamp((mass-back)*5.2+.25,0.,1.);
          float silver = 1.-smoothstep(.008,.115,abs(mass-edge));
          vec3 shade = mix(vec3(.021,.036,.083),
                           mix(vec3(.29,.185,.25),vec3(.46,.61,.79),noon),day);
          vec3 top = mix(vec3(.13,.20,.31),mix(vec3(1.35,.63,.36),vec3(1.38,1.43,1.48),noon),day);
          vec3 cumulus = mix(shade,top,lip);
          cumulus += light*(silver*.31+lip*.095*scatter)*(.25+.75*day);
          cumulus = mix(cumulus,shade*vec3(.55,.84,.94)*(.52+lip),storm*.91);
          col = mix(col,cumulus,body*smoothstep(.004,.118,height)*(.88+.11*storm));
        }
        // Beyond the miniature, below the horizon, deepen the haze towards the
        // nadir. A slow, broad cloud field gives the paper island a soft ground.
        float vapor = cloudNoise(d.xz*6. + wind*.1);
        vec3 basin = mix(haze,vec3(.05,.16,.19),smoothstep(-.05,.93,-d.y)*(.96-.22*vapor));
        col = mix(basin,col,smoothstep(-.042,.055,d.y));
        gl_FragColor = vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  sky.name = 'Wind and sky'
  sky.frustumCulled = false
  sky.renderOrder = 9000
  return sky
}
