import * as T from 'three'

const vertexShader = `
  varying vec2 st;
  void main(){
    st = uv;
    gl_Position = vec4(position.xy,0.,1.);
  }`

// Filter each sample before averaging so that a narrow filament can glow
// even when its surroundings fall below the threshold.
const bright = `
  varying vec2 st;
  uniform sampler2D source;
  uniform vec2 pixel;
  uniform float exposure;
  vec3 extractLight(vec2 offset){
    vec3 c = texture2D(source, st+offset*pixel).rgb * exposure;
    float peak = max(max(c.r,c.g),c.b);
    return min(c,vec3(5.))*smoothstep(.66,1.65,peak);
  }
  void main(){
    vec3 b = extractLight(vec2(1.,1.))+extractLight(vec2(-1.,1.))
           + extractLight(vec2(1.,-1.))+extractLight(vec2(-1.,-1.));
    gl_FragColor = vec4(b*.25,1.);
  }`

const composite = `
  varying vec2 st;
  uniform sampler2D source, glow;
  uniform vec2 pixel, spread;
  uniform bool lite;
  vec3 halo(vec2 o){ return texture2D(glow,st+o*spread).rgb; }
  void main(){
    vec3 c = texture2D(source,st).rgb;
    // A small tent at high-contrast edges to soften subpixel roof trim.
    if(!lite){
      vec3 n = texture2D(source,st+vec2(pixel.x,0.)).rgb
             + texture2D(source,st-vec2(pixel.x,0.)).rgb
             + texture2D(source,st+vec2(0.,pixel.y)).rgb
             + texture2D(source,st-vec2(0.,pixel.y)).rgb;
      float jump = length(n*.25-c);
      c = mix(c,n*.25,.23*smoothstep(.06,.43,jump));
    }
    {
      vec3 aura = halo(vec2(0.))*.2;
      aura += .13*(halo(vec2(1.,0.))+halo(vec2(-1.,0.))+halo(vec2(0.,1.))+halo(vec2(0.,-1.)));
      if(!lite) {
        aura += .07*(halo(vec2(1.35,1.35))+halo(vec2(-1.35,1.35))
                    +halo(vec2(1.35,-1.35))+halo(vec2(-1.35,-1.35)));
      }
      c += .185*aura/toneMappingExposure;
      vec2 edge = st-.5;
      c *= 1.055-.64*dot(edge,edge);
    }
    gl_FragColor = vec4(c,1.);
    #include <tonemapping_fragment>
    {
      vec3 mapped = gl_FragColor.rgb;
      float y = dot(mapped,vec3(.2126,.7152,.0722));
      vec3 split = mix(vec3(.89,1.018,1.11),vec3(1.058,1.004,.918),smoothstep(.08,.6,y));
      mapped = mix(vec3(y),mapped,1.096)*split;
      // A little blue in the toe keeps the night quay readable.
      gl_FragColor.rgb = clamp(mapped + vec3(.003,.006,.014)*(1.-y),0.,1.);
    }
    #include <colorspace_fragment>
  }`

export function makeFinish(renderer,scene,camera) {
  const hdr = !!(renderer.extensions?.has('EXT_color_buffer_float') ||
                 renderer.extensions?.has('EXT_color_buffer_half_float'))
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType
  const frame = new T.WebGLRenderTarget(1,1,{type})
  const bloom = new T.WebGLRenderTarget(1,1,{type,depthBuffer:false})
  frame.texture.name = 'Settlement color'
  bloom.texture.name = 'Bright pass'
  const size = new T.Vector2()
  const uniforms = {
    source:{value:frame.texture}, glow:{value:bloom.texture},
    exposure:{value:1}, pixel:{value:new T.Vector2()}, spread:{value:new T.Vector2()},
    lite:{value:false}
  }
  const plane = new T.PlaneGeometry(2,2)
  const ortho = new T.OrthographicCamera(-1,1,1,-1,0,2)
  function pass(fragmentShader,toneMapped){
    const mesh = new T.Mesh(plane,new T.ShaderMaterial({
      uniforms, vertexShader, fragmentShader, depthWrite:false, depthTest:false, toneMapped
    }))
    mesh.frustumCulled = false
    const stage = new T.Scene()
    stage.add(mesh)
    return stage
  }
  const filter = pass(bright,false)
  const final = pass(composite,true)

  function render(lite){
    renderer.getDrawingBufferSize(size)
    const w = Math.max(1,size.x), h = Math.max(1,size.y)
    const divisor = lite ? 6 : 4
    frame.setSize(w,h)
    bloom.setSize(Math.ceil(w/divisor),Math.ceil(h/divisor))
    uniforms.pixel.value.set(1/w,1/h)
    uniforms.spread.value.set(1.27/bloom.width,1.27/bloom.height)
    uniforms.lite.value = !!lite
    uniforms.exposure.value = renderer.toneMappingExposure
    const output = renderer.getRenderTarget()
    const reset = renderer.info.autoReset
    try {
      // Preserve cumulative draw accounting across the extra scene renders.
      renderer.setRenderTarget(frame)
      renderer.render(scene,camera)
      renderer.info.autoReset = false
      renderer.setRenderTarget(bloom)
      renderer.render(filter,ortho)
      renderer.setRenderTarget(output)
      renderer.render(final,ortho)
    } finally {
      renderer.info.autoReset = reset
      renderer.setRenderTarget(output)
    }
  }
  function dispose(){
    filter.children[0].material.dispose()
    final.children[0].material.dispose()
    frame.dispose()
    bloom.dispose()
    plane.dispose()
  }
  return {render,dispose}
}
