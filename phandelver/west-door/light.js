/* Phandelver • a display-space finish for the illustrated scenes. */
(() => {
  'use strict';
  const stats = {backend:'waiting', frames:0};
  const cache = new WeakMap();
  let redraw = null, mode = 'full';

  // The same full-screen triangle covers the viewport at every rendering scale.
  const vertex = `#version 300 es
    out vec2 uv;
    void main() {
      uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(uv*2.-1., 0., 1.);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec2 uv;
    out vec4 color;
    uniform sampler2D plate;
    uniform int grade;
    vec3 bright(vec2 offset) {
      vec3 c = texture(plate,uv+offset).rgb;
      float peak = max(max(c.r,c.g),c.b);
      return c*smoothstep(.73,1.,peak);
    }
    void main() {
      vec4 src = texture(plate,uv);
      if(grade==0){color=src;return;}
      vec3 c = src.rgb;
      if(grade==2) {
        vec2 px = 1./vec2(textureSize(plate,0));
        vec2 dx = vec2(px.x,0.), dy = vec2(0.,px.y);
        vec3 nearColor = .25*(texture(plate,uv+dx).rgb+texture(plate,uv-dx).rgb
                          +texture(plate,uv+dy).rgb+texture(plate,uv-dy).rgb);
        c = mix(c,nearColor,.25*smoothstep(.06,.43,length(c-nearColor)));
        vec2 a = px * 2.75, b = vec2(a.x,-a.y);
        vec3 halo = .15*(bright(2.*dx)+bright(-2.*dx)+bright(2.*dy)+bright(-2.*dy))
                   +.1*(bright(a)+bright(-a)+bright(b)+bright(-b));
        c += halo * .117 * (1.-c);
      }
      float y = dot(c,vec3(.2126,.7152,.0722));
      vec3 split = mix(vec3(.951,1.008,1.056),vec3(1.035,1.006,.957),smoothstep(.21,.82,y));
      c = mix(vec3(y),c,1.068)*split+vec3(.003,.006,.014)*(1.-y);
      vec2 d = uv-.5;
      color = vec4(clamp(c*(1.033-.268*dot(d,d)),0.,1.),src.a);
    }`;

  function make(gl) {
    const program = gl.createProgram();
    for(const [type,text] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,text);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
      const problem=gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(problem);
    }
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
    for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
    const item = {program,tex,grade:gl.getUniformLocation(program,'grade')};
    cache.set(gl,item);
    gl.canvas.addEventListener('webglcontextlost',()=>cache.delete(gl),{once:true});
    return item;
  }

  // Save only state touched by this pass, so the scene renderer keeps its caches.
  function present(gl,copy) {
    if(gl.isContextLost() || !gl.drawingBufferWidth || !gl.drawingBufferHeight)return;
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const get = key => gl.getParameter(key);
    const program=get(gl.CURRENT_PROGRAM), vao=get(gl.VERTEX_ARRAY_BINDING);
    const viewport=get(gl.VIEWPORT), mask=get(gl.COLOR_WRITEMASK), slot=get(gl.ACTIVE_TEXTURE);
    const flags=[gl.CULL_FACE,gl.DEPTH_TEST,gl.BLEND,gl.SCISSOR_TEST,gl.STENCIL_TEST,gl.SAMPLE_ALPHA_TO_COVERAGE].filter(x=>gl.isEnabled(x));
    gl.activeTexture(gl.TEXTURE0);
    const oldTex=get(gl.TEXTURE_BINDING_2D);
    try {
      const item = cache.get(gl) || make(gl);
      if(!copy && (w!==item.w || h!==item.h))return;
      gl.bindTexture(gl.TEXTURE_2D,item.tex);
      if(copy) {
        if(w!==item.w || h!==item.h) {
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
          item.w=w;
          item.h=h;
        }
        gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);
      }
      if(!copy || mode!=='original'){
        flags.forEach(x=>gl.disable(x));
        gl.colorMask(true,true,true,true);
        gl.viewport(0,0,w,h);
        gl.bindVertexArray(null);
        gl.useProgram(item.program);
        gl.uniform1i(item.grade,mode==='full'?2:mode==='lite'?1:0);
        gl.drawArrays(gl.TRIANGLES,0,3);
      }
      Object.assign(stats,{backend:'webgl2',width:w,height:h,frames:stats.frames+1});
    } finally {
      gl.bindTexture(gl.TEXTURE_2D,oldTex);
      gl.activeTexture(slot);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.viewport(...viewport);
      gl.colorMask(...mask);
      flags.forEach(x=>gl.enable(x));
    }
  }

  function frame(renderer) {
    const gl = renderer.getContext();
    if(!gl || stats.backend==='fallback')return;
    try {
      present(gl,true);
      redraw=()=>present(gl,false);
    } catch(error) {
      stats.backend='fallback';
      console.warn('Using original scene lighting',error);
    }
  }

  function software(img,canvas,repaint) {
    if(canvas.id==='scene')redraw=repaint;
    const {data:a,width:w,height:h}=img;
    Object.assign(stats,{backend:'software',width:w,height:h,frames:stats.frames+1});
    if(mode==='original')return img;
    const src=mode==='full'?a.slice():null;
    for(let y=1;y<h-1;y++){
      const dy=y/h-.5;
      for(let x=1,i=4*(y*w+1);x<w-1;x++,i+=4){
        const dx=x/w-.5, v=1.033-.268*(dx*dx+dy*dy);
        if(src)for(let k=i;k<i+3;k++){
          const n=.25*(src[k+4]+src[k-4]+src[k+w*4]+src[k-w*4]);
          const t=Math.max(0,Math.min(1,(Math.abs(n-src[k])-15)/95));
          a[k]=src[k]+(n-src[k])*.25*t+Math.max(0,n-185)*.285*(1-src[k]/255);
        }
        const l=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];
        let t=Math.max(0,Math.min(1,(l-54)/155));
        t=t*t*(3-2*t);
        a[i]=v*((1.068*a[i]-.068*l)*(.951+.084*t)+.003*(255-l));
        a[i+1]=v*((1.068*a[i+1]-.068*l)*(1.008-.002*t)+.006*(255-l));
        a[i+2]=v*((1.068*a[i+2]-.068*l)*(1.056-.099*t)+.014*(255-l));
      }
    }
    return img;
  }
  function atlas() {
    const image=document.querySelector('[data-ph-relief]');
    if(!image)return;
    image.style.filter=mode==='original'?'':mode==='lite'?'saturate(1.06)':'saturate(1.08) contrast(1.04) sepia(.06)';
    stats.backend='illustration';
    stats.frames++;
  }
  document.addEventListener('DOMContentLoaded',atlas,{once:true});
  window.phLight = {
    get mode(){return mode;}, stats, frame, software,
    set(value){
      if(!['full','lite','original'].includes(value))return;
      mode=value;
      atlas();
      if(redraw)redraw();
    }
  };
})();
