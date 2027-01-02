(()=>{function X(r="full"){let t={backend:"waiting",frames:0},a=new WeakMap,i=null,o=null,s=`#version 300 es
    out vec2 uv;
    void main() {
      uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(uv*2.-1., 0., 1.);
    }`,c=`#version 300 es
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
      if(grade>=3) {
        vec2 p=1.0/vec2(textureSize(plate,0));
        vec2 a=vec2(p.x,0.), b=vec2(0.,p.y);
        vec3 l=texture(plate,uv-a).rgb,r=texture(plate,uv+a).rgb;
        vec3 t=texture(plate,uv+b).rgb,d=texture(plate,uv-b).rgb;
        vec3 blur=(l+r+t+d)*.25;
        vec3 lum=vec3(.2126,.7152,.0722);
        float y=dot(c,lum);
        float edge=smoothstep(.072,.38,length(l-r)+length(t-d));
        float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.54);
        if(grade==3){
          // Paper tint, pooled pigment, broken contours and faint diagonal hatching.
          vec3 wash=mix(c,blur,.42);
          vec3 bands=floor(wash*8.+.42+grain*.2)/8.;
          vec3 paper=vec3(1.,.943,.801);
          vec3 base=mix(wash,bands,.58)*.69+paper*.31;
          float hatch=step(.84,fract((gl_FragCoord.x+gl_FragCoord.y*.65)/6.))*(1.-smoothstep(.14,.58,y));
          c=mix(base,vec3(.14,.157,.135),.72*edge+.1*hatch)+.038*(grain-.5);
        }else if(grade==4){
          // Warm painted miniatures with a shallow focus band.
          float radius=pow(abs(uv.y-.49)*1.95,2.)*4.4;
          vec2 v=p*radius;
          vec3 soft=.25*(texture(plate,uv+v).rgb+texture(plate,uv-v).rgb+
            texture(plate,uv+vec2(-v.x,v.y)).rgb+texture(plate,uv+vec2(v.x,-v.y)).rgb);
          c=mix(c,soft,.83*smoothstep(.25,3.7,radius));
          c=mix(vec3(dot(c,lum)),c,1.35)*vec3(1.08,1.04,.964)+.025;
        }else{
          // Retain scene light and increase local contrast at surface boundaries.
          vec3 contrast=(c-blur)*.37;
          c=(mix(vec3(y),c,.86)+contrast)*mix(vec3(.90,.98,1.10),vec3(1.075,1.015,.94),smoothstep(.07,.7,y));
          c=c*(1.04+.14*smoothstep(.16,.65,y))-.022;
          c+=.055*(bright(p*3.)+bright(-p*3.))*(1.-c);
        }
        color=vec4(clamp(c,0.,1.),src.a);return;
      }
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
    }`;function v(e){let n=e.createProgram();for(let[u,R]of[[e.VERTEX_SHADER,s],[e.FRAGMENT_SHADER,c]]){let x=e.createShader(u);e.shaderSource(x,R),e.compileShader(x),e.attachShader(n,x),e.deleteShader(x)}if(e.linkProgram(n),!e.getProgramParameter(n,e.LINK_STATUS)){let u=e.getProgramInfoLog(n);throw e.deleteProgram(n),new Error(u)}let f=e.createTexture();e.bindTexture(e.TEXTURE_2D,f);for(let u of[e.TEXTURE_WRAP_S,e.TEXTURE_WRAP_T])e.texParameteri(e.TEXTURE_2D,u,e.CLAMP_TO_EDGE);for(let u of[e.TEXTURE_MIN_FILTER,e.TEXTURE_MAG_FILTER])e.texParameteri(e.TEXTURE_2D,u,e.LINEAR);let d={program:n,tex:f,grade:e.getUniformLocation(n,"grade")};return a.set(e,d),e.canvas.addEventListener("webglcontextlost",()=>a.delete(e),{once:!0}),d}function l(e,n){if(e.isContextLost()||!e.drawingBufferWidth||!e.drawingBufferHeight)return;let f=e.drawingBufferWidth,d=e.drawingBufferHeight,u=p=>e.getParameter(p),R=u(e.CURRENT_PROGRAM),x=u(e.VERTEX_ARRAY_BINDING),S=u(e.VIEWPORT),A=u(e.COLOR_WRITEMASK),M=u(e.ACTIVE_TEXTURE),b=[e.CULL_FACE,e.DEPTH_TEST,e.BLEND,e.SCISSOR_TEST,e.STENCIL_TEST,e.SAMPLE_ALPHA_TO_COVERAGE].filter(p=>e.isEnabled(p));e.activeTexture(e.TEXTURE0);let D=u(e.TEXTURE_BINDING_2D);try{let p=a.get(e)||v(e);if(o={gl:e,item:p},!n&&(f!==p.w||d!==p.h))return;e.bindTexture(e.TEXTURE_2D,p.tex),n&&((f!==p.w||d!==p.h)&&(e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,f,d,0,e.RGBA,e.UNSIGNED_BYTE,null),p.w=f,p.h=d),e.copyTexSubImage2D(e.TEXTURE_2D,0,0,0,0,0,f,d)),(!n||r!=="original")&&(b.forEach(T=>e.disable(T)),e.colorMask(!0,!0,!0,!0),e.viewport(0,0,f,d),e.bindVertexArray(null),e.useProgram(p.program),e.uniform1i(p.grade,_[r]),e.drawArrays(e.TRIANGLES,0,3)),Object.assign(t,{backend:"webgl2",width:f,height:d,frames:t.frames+1})}finally{e.bindTexture(e.TEXTURE_2D,D),e.activeTexture(M),e.useProgram(R),e.bindVertexArray(x),e.viewport(...S),e.colorMask(...A),b.forEach(p=>e.enable(p))}}function m(e){let n=e.getContext();if(!(!n||t.backend==="fallback"))try{l(n,!0),i=()=>l(n,!1)}catch(f){t.backend="fallback",console.warn("Using original scene lighting",f)}}function h(e,n,f){n.id==="scene"&&(i=f);let{data:d,width:u,height:R}=e;if(Object.assign(t,{backend:"software",width:u,height:R,frames:t.frames+1}),r==="original")return e;if(_[r]>=3)return U(e,r);let x=r==="full"?d.slice():null;for(let S=1;S<R-1;S++){let A=S/R-.5;for(let M=1,b=4*(S*u+1);M<u-1;M++,b+=4){let D=M/u-.5,p=1.033-.268*(D*D+A*A);if(x)for(let y=b;y<b+3;y++){let C=.25*(x[y+4]+x[y-4]+x[y+u*4]+x[y-u*4]),B=Math.max(0,Math.min(1,(Math.abs(C-x[y])-15)/95));d[y]=x[y]+(C-x[y])*.25*B+Math.max(0,C-185)*.285*(1-x[y]/255)}let T=.2126*d[b]+.7152*d[b+1]+.0722*d[b+2],k=Math.max(0,Math.min(1,(T-54)/155));k=k*k*(3-2*k),d[b]=p*((1.068*d[b]-.068*T)*(.951+.084*k)+.003*(255-T)),d[b+1]=p*((1.068*d[b+1]-.068*T)*(1.008-.002*k)+.006*(255-T)),d[b+2]=p*((1.068*d[b+2]-.068*T)*(1.056-.099*k)+.014*(255-T))}}return e}function E(){if(o){let{item:e,gl:n}=o;n.deleteProgram(e.program),n.deleteTexture(e.tex),a.delete(n),o=null}i=null}return{frame:m,software:h,stats:t,dispose:E,get mode(){return r},set(e){Object.hasOwn(_,e)&&(r=e,i?.())}}}var _=Object.freeze({original:0,lite:1,full:2,illustrated:3,miniature:4,realistic:5});function U(r,t){let{width:a,height:i,data:o}=r,s=o.slice();for(let c=1;c<i-1;c++){let v=Math.min(3,Math.floor(15*(c/i-.5)**2));for(let l=1;l<a-1;l++){let m=4*(a*c+l),h=.2126*s[m]+.7152*s[m+1]+.0722*s[m+2],E=Math.min(.8,(Math.abs(s[m-4]-s[m+4])+Math.abs(s[m-a*4]-s[m+a*4]))/140);for(let e=0;e<3;e++){let n=m+e,f=s[n],d=.25*(s[n-4]+s[n+4]+s[n-a*4]+s[n+a*4]);if(t==="illustrated"){let u=Math.round((f*.67+d*.33)/29)*20+[73,69,57][e];o[n]=u*(1-E)+E*38+((l+c*3)%19-9)*.48}else if(t==="miniature"){let u=v&&l>=v&&l<a-v?.5*(s[n-v*4]+s[n+v*4]):f;o[n]=(.65*f+.35*u)*1.29-h*.25+6}else o[n]=f*.91+h*.13+(f-d)*.42+(e-1)*(12-h*.115)}}}return r}function G(r,t,a){if(!r?.traverseVisible||!["illustrated","miniature","realistic"].includes(t))return a();let i=new Map,o=t==="miniature",s=t==="realistic";try{return r.traverseVisible(c=>{if(c.isLight){let l=c.intensity;i.set(c,()=>c.intensity=l),c.intensity*=s?c.isPointLight||c.isSpotLight?1.35:c.isDirectionalLight?1.17:.91:o?1.14:1.08}if(!c.isMesh)return;let v=l=>{if(!l?.isMeshStandardMaterial||l.transparent||i.has(l))return;let{roughness:m,metalness:h}=l;i.set(l,()=>{l.roughness=m,l.metalness=h}),s?l.roughness=Math.max(.21,m*.84):(l.roughness=o?.58:1,l.metalness=o?h*.28:0)};Array.isArray(c.material)?c.material.forEach(v):v(c.material)}),a()}finally{for(let c of i.values())c()}}function N(r){let t,a=new WeakSet;return{capture(i,o,s){if(!i?.render||!o?.traverseVisible||!s||(t={renderer:i,scene:o,camera:s},a.has(i)))return;a.add(i);let c=i.render;i.render=function(v,l,...m){let h=()=>c.call(this,v,l,...m);return v===t.scene&&l===t.camera?G(v,r.mode,h):h()}},refresh(){if(!t||!t.renderer.domElement.isConnected)return!1;let{renderer:i,scene:o,camera:s}=t;return i.render(o,s),r.frame(i),!0},get attached(){return!!t}}}var g=X(),I=N(g),P=[],L,w;function F(){let r=document.querySelector("[data-ph-relief]");if(!r)return;let t=g.mode;if(w||(w=new Image,w.onload=F,w.src=r.src),!!w.naturalWidth){if(_[t]<3)r.src=w.src,r.style.filter=t==="original"?"":t==="lite"?"saturate(1.06)":"saturate(1.08) contrast(1.04) sepia(.06)";else{let a=document.createElement("canvas");a.width=w.naturalWidth,a.height=w.naturalHeight;let i=a.getContext("2d");try{i.drawImage(w,0,0);let o=i.getImageData(0,0,a.width,a.height);i.putImageData(U(o,t),0,0),r.style.filter="",r.src=a.toDataURL("image/jpeg",.95)}catch{r.src=w.src,r.style.filter="",g.stats.backend="fallback";return}}g.stats.backend="illustration",g.stats.frames++}}function O(r){if(!Object.hasOwn(_,r))return;g.set(r),F(),I.refresh();let t=document.querySelector("ph-tools")?.shadowRoot?.querySelector("#look");t&&(t.value=r);for(let a of P)a.setAttribute("aria-pressed",String(a.value===r));L&&(L.textContent="Style \xB7 "+(P.find(a=>a.value===r)?.textContent??t?.selectedOptions[0]?.textContent??"Field"))}window.phLight={get mode(){return g.mode},get native(){return I.attached},frame:g.frame,software:g.software,stats:g.stats,capture:I.capture,set:O};function V(){let r=document.querySelector("lm-presentation"),t=r?.shadowRoot;if(!t||t.querySelector("#style-open"))return;let a=document.querySelector("ph-tools")?.shadowRoot?.querySelector("#look"),i=document.createElement("div");i.innerHTML=`<style>
    #style-open{color:#f8eac9;background:#183b36;border-color:#afaa8e;position:fixed;bottom:57px;right:12px;z-index:2147483644;box-shadow:0 2px 6px #0003;font-weight:600}
    :host([data-folded]) #style-open{display:none}
    #styles button[aria-pressed=true]{background:#163d35;color:#fff1c9}
    #styles button{margin:4px 4px 4px 0}
    #styles p{margin:12px 0}
    #styles #style-close{float:right}
    #styles a{color:#245e50}
    @media(min-width:540px){#dock #style-open{position:static}}
    @media(max-width:345px){#style-open{bottom:102px}}
    </style><button id="style-open" aria-haspopup="dialog">Style \xB7 Field</button>
    <dialog id="styles" aria-labelledby="style-title"><button id="style-close">Done</button>
    <h2 id="style-title">Map style</h2>
    <p>Choose a finish for this scene. Switch to an aerial or walk view to see it. Paper plans and player sheets keep their original ink.</p>
    <div id="choices"></div>
    <p id="scope"></p>
    <p>Illustrated adds contours and hatching. Miniature emphasizes painted colors and shallow focus. Realistic adjusts surface contrast and light.</p>
    <p>Preview saves are separate. Switching styles never sends an image to the player window.</p>
    <p id="return"></p></dialog>`,t.append(i);let o=h=>t.getElementById(h);L=o("style-open"),o("dock").append(L);let s=o("styles"),c=window.plateData.map,v=c.view==="relief"?"Regional relief \xB7 static artwork.":c.view==="software"?"Software rendering.":"Native scene.";L.onclick=()=>{o("scope").textContent=g.stats.backend==="fallback"?I.attached?"Image finish unavailable. Lighting adjustments only.":"Image finish unavailable. Original view retained.":I.attached?"Scene lighting, compatible material adjustments and an image finish. Existing models keep their geometry.":g.stats.backend==="waiting"?"Open an aerial, walk or relief view to inspect its rendering support.":v+" Image finish only on this view.",s.showModal()},o("style-close").onclick=()=>s.close();for(let[h,E]of Object.entries({illustrated:"Illustrated",miniature:"Miniature",realistic:"Realistic",full:"Field"})){let e=document.createElement("button");e.textContent=E,e.value=h,e.onclick=()=>{O(h),s.close()},o("choices").append(e),P.push(e),a&&h!=="full"&&a.add(new Option(E,h))}function l(h,E){let e=document.createElement("a");e.href=E,e.textContent=h,o("return").append(e,document.createElement("br"))}l("All maps and style guide",new URL("styles.html",document.querySelector('script[src$="light.js"]').src).href);let m=new URLSearchParams(location.search).get("style");O(P.some(h=>h.value===m)?m:"full")}document.addEventListener("DOMContentLoaded",V,{once:!0});window.addEventListener("load",V,{once:!0});})();
