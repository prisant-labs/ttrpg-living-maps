// One linear-light resolve, with no prior frame, profile grade or focus blur.
// The host draws the study profile and any overlays after this pass.
export const vertexShader = `
  varying vec2 st;
  void main() {
    st = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`

export const fragmentShader = `
  varying vec2 st;
  uniform sampler2D source;
  uniform highp sampler2D depthMap;
  uniform vec2 pixel, clipPlanes;
  uniform bool contact, smoothing, exposure, glow;

  float distanceAt(vec2 uv) {
    float n = clipPlanes.x, f = clipPlanes.y;
    float depth = texture2D(depthMap, uv).x;
    return n*f / (n + (1.-depth)*(f-n));
  }

  // Opposing differences cancel on a ramp. Discard pairs crossing a
  // large depth gap so roofs don't print a dark outline onto the street.
  float crease(vec2 offset, float z, float reach) {
    vec2 dz = vec2(z-distanceAt(st+offset), z-distanceAt(st-offset)) / reach;
    float range = max(abs(dz.x), abs(dz.y));
    float bend = clamp(dz.x,-.35,.35) + clamp(dz.y,-.35,.35);
    return smoothstep(.018,.29,bend) * (1.-smoothstep(.45,1.,range));
  }

  float contactLight(float z) {
    float reach = clamp(.045*z,.08,.46);
    vec2 p = pixel * clamp(.006/pixel.y,2.,6.);
    float shade = crease(vec2(p.x,0.),z,reach) + crease(vec2(0.,p.y),z,reach)
                + crease(.707*p,z,reach) + crease(.707*vec2(p.x,-p.y),z,reach);
    return 1. - .035*shade;
  }

  // Small, contrast-limited spatial filter. No accumulation on a paused
  // camera and no broad blur over thin stair treads or the focus band.
  vec3 soften(vec3 c) {
    vec2 x = vec2(pixel.x,0.), y = vec2(0.,pixel.y);
    vec3 mean = .25 * (texture2D(source,st+x).rgb + texture2D(source,st-x).rgb
                     + texture2D(source,st+y).rgb + texture2D(source,st-y).rgb);
    vec3 delta = mean-c;
    float change = abs(dot(delta,vec3(.2126,.7152,.0722)));
    return c + .22 * smoothstep(.035,.24,change) * clamp(delta,-.32,.32);
  }

  // Warm highlights on geometry only. Keep the sky and distant lights
  // behind a near edge out of the filter. Cap gain on very bright surfaces.
  vec3 lamp(vec2 offset, float z) {
    vec2 uv = st+offset;
    float d = distanceAt(uv);
    if (d >= clipPlanes.y*.999 || d > z+max(.24,.04*z)) return vec3(0.);
    vec3 c = texture2D(source,uv).rgb;
    float warm = smoothstep(.14,.56,c.r-c.b) * smoothstep(.02,.15,c.g);
    return warm * smoothstep(1.05,2.35,c.r) * min(c,vec3(3.));
  }

  vec3 aura(float z) {
    vec2 p = pixel * clamp(.004/pixel.y,1.5,4.);
    vec2 x = vec2(p.x,0.), y = vec2(0.,p.y);
    vec3 inner = lamp(x,z) + lamp(-x,z) + lamp(y,z) + lamp(-y,z);
    vec3 outer = lamp(x+y,z) + lamp(x-y,z) + lamp(y-x,z) + lamp(-x-y,z);
    return .009*inner + .005*outer;
  }

  void main() {
    vec4 src = texture2D(source,st);
    vec3 c = src.rgb;
    if (smoothing) c = soften(c);
    if (contact || glow) {
      float z = distanceAt(st);
      if (z < clipPlanes.y*.999) {
        if (contact) c *= contactLight(z);
        if (glow) c += aura(z);
      }
    }
    if (exposure) c *= 1.09;
    gl_FragColor = vec4(c,src.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
