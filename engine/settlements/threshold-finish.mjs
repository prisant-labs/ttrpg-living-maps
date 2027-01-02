import * as T from 'three'

// Studio only. Render in linear light, then convert once. The plan, labels
// and presentation surfaces never enter this pass.
export function lens(renderer,scene,camera){
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1)})
  const quad=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const mat=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{plate:{value:target.texture},depthMap:{value:target.depthTexture},
      stepSize:{value:new T.Vector2()},clip:{value:new T.Vector2()},effects:{value:new T.Vector4()}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D plate,depthMap;
      uniform vec2 stepSize,clip;
      uniform vec4 effects;
      varying vec2 v;
      float depth(vec2 p){return clip.x*clip.y/(clip.y-texture2D(depthMap,p).r*(clip.y-clip.x));}
      void main(){
        vec3 c=texture2D(plate,v).rgb,blur=vec3(0.),glow=vec3(0.);
        float z=depth(v),occ=0.;
        for(int i=0;i<4;i++){
          vec2 d=stepSize*vec2(i==0?1.:i==1?-1.:0.,i==2?1.:i==3?-1.:0.);
          blur+=texture2D(plate,v+d).rgb*.25;
          glow+=max(texture2D(plate,v+3.*d).rgb-vec3(1.),vec3(0.))*.25;
          float dz=z-depth(v+d*3.);
          occ+=smoothstep(.008,.07,dz)*(1.-smoothstep(.15,.45,dz));
        }
        c=mix(c,blur,effects.y*.26*smoothstep(.05,.45,length(c-blur)));
        c*=1.-effects.x*.062*occ;
        c=(c+effects.w*.105*glow)*(1.+.14*effects.z);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  quad.add(mesh)
  return {
    draw({contact,smooth,exposure,glow}){
      if(!renderer.extensions.has('EXT_color_buffer_float'))return false
      const {width:w,height:h}=renderer.domElement
      target.setSize(w,h)
      mat.uniforms.stepSize.value.set(1/w,1/h)
      mat.uniforms.clip.value.set(camera.near,camera.far)
      mat.uniforms.effects.value.set(+contact,+smooth,+exposure,+glow)
      const original=renderer.getRenderTarget()
      try{
        renderer.setRenderTarget(target)
        if(renderer.getContext().checkFramebufferStatus(0x8d40)!==0x8cd5)return false
        renderer.render(scene,camera)
      }finally{renderer.setRenderTarget(original)}
      renderer.render(quad,ortho)
      return true
    },
    dispose(){mesh.geometry.dispose();mat.dispose();target.dispose()}
  }
}
