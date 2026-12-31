import {fieldGLSL} from './air.mjs'

const finish=`
{
  vec3 p=cutPosition;
  vec3 n=transformNormalByInverseViewMatrix(normal,viewMatrix);
  vec3 v=normalize(cameraPosition-p);
  float dist=distance(cameraPosition,p);
  float up=smoothstep(.59,.99,n.y);
  // A vertical cliff can rise several feet within one cover texel.
  // Query just outside the face. Never stamp the overhead field onto a
  // steep cliff as a repeating pattern of inside and outside columns.
  float ground=smoothstep(.30,.83,n.y);
  float steep=1.-smoothstep(.28,.75,abs(n.y));
  float skyHeight=heightAt(p.xz+n.xz*.31*steep);
  float inside=smoothstep(.24,1.8,skyHeight-p.y)*(1.-steep*smoothstep(20.,66.,dist));
  vec2 q=p.xz+p.y*vec2(.18,.62);
  vec3 grain=texture2D(cutNoise,q*.036).rgb-.5;
  vec2 fibre=texture2D(cutNoise,q*vec2(.188,.026)+grain.xy*.024).rg-.5;
  float pits=texture2D(cutNoise,q*.238+grain.xy*.033).g-.5;
  float nearWeight=1.-smoothstep(46.,125.,dist);
  float hatch=fibre.y*.31+pits*.34+grain.x*.24+grain.b*.041;
  float shade=0.;
  if(cutRich>.5&&dist<94.){
    vec4 neighbors=vec4(heightAt(p.xz+vec2(.89,0.)),heightAt(p.xz-vec2(.89,0.)),
                         heightAt(p.xz+vec2(0.,.89)),heightAt(p.xz-vec2(0.,.89)));
    shade=dot(smoothstep(vec4(p.y+.42),vec4(p.y+1.92),neighbors),vec4(.25));
  }
  // Ambient occlusion affects fill only. The opaque visibility test has
  // already been applied to the direct illumination by the lighting pass.
  outgoingLight-=reflectedLight.indirectDiffuse*(inside*.18+.31*shade*(1.-inside));
  outgoingLight*=1.+nearWeight*hatch*.71;
  vec3 toSun=cutLightDir;
  float lit=0.;
  #if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0
    vec3 sc=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
    if(all(lessThan(abs(sc-.5),vec3(.5)))){
      lit=texture(directionalShadowMap[0],sc-vec3(0.,0.,.000055));
    }
    lit*=cutSun*smoothstep(.01,.23,dot(n,toSun));
  #endif
  vec3 f=reflect(-v,n);
  float fres=pow(1.-clamp(dot(v,n),0.,1.),3.);
  float wet=cutWet*(1.-inside)*(.03+.97*ground);
  float skyOpen=1.-inside*(1.-smoothstep(27.,74.,dist));
  float gloss=pow(max(0.,dot(f,toSun)),38.);
  #ifdef CUT_WATER
    vec2 ripple=texture2D(cutNoise,p.xz*vec2(.034,.16)+vec2(cutTime*.026,0.)).rg-.5;
    f=reflect(-v,normalize(n+vec3(ripple.x*.34,0.,ripple.y*.48)));
    gloss=pow(max(0.,dot(f,toSun)),77.);
    wet=1.;
    fres=.26+.67*fres;
  #endif
  if(wet>.001){
    float pool=smoothstep(.015,.172,grain.x+.54*grain.y+.14*pits);
    vec3 mirror=mix(cutTop,cutRim,1.-smoothstep(.02,.85,f.y));
    float blocked=0.;
    if(cutRich>.5){
      for(int i=0;i<4;i++){
        float t=3.+float(i*i)*2.6;
        vec3 probe=p+f*t;
        blocked=max(blocked,smoothstep(.1,2.,heightAt(probe.xz)-probe.y));
      }
    }
    mirror=mix(mirror,vec3(.042,.073,.084),blocked);
    outgoingLight*=1.-wet*(.14+.18*pool);
    outgoingLight+=cutReflection*wet*(mirror*(.065+.63*fres)*(.24+.76*pool)+cutBeam*lit*gloss*1.16);
    if(cutRich>.5&&cutRain>.01&&dist<31.&&ground>.75){
      vec2 tile=p.xz*.84;
      vec3 seed=textureLod(cutNoise,(floor(tile)+.5)/192.,0.).rgb;
      float t=fract(seed.z+cutTime*.89);
      float r=length(fract(tile)-(.14+.72*seed.xy));
      float ring=1.-smoothstep(.004,.027,abs(r-t*.31));
      outgoingLight+=cutRain*ring*pool*.24*(1.-t)*smoothstep(0.,.23,t)*(1.-smoothstep(12.,31.,dist));
    }
  }
  #ifdef CUT_METAL
    outgoingLight+=cutBeam*lit*(.24*gloss+pow(gloss,3.)*.56);
  #endif
  // Light shafts integrate only between the eye and this visible surface.
  // Shadow coordinates are orthographic. Reject samples beyond the map.
  #if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0
    if(cutRich>.5&&cutMist>.01&&dist>3.&&cameraPosition.y<76.){
      float reach=min(76.,dist);
      vec3 ds=(sc-cutEye)*(reach/dist/6.);
      vec3 s=cutEye+ds*interleavedGradientNoise(gl_FragCoord.xy);
      float shafts=0.;
      for(int k=0;k<6;k++){
        if(all(lessThan(abs(s-.5),vec3(.5))))shafts+=texture(directionalShadowMap[0],s);
        s+=ds;
      }
      float glow=.42+pow(max(0.,dot(toSun,-v)),4.)*1.36;
      outgoingLight+=cutBeam*glow*cutMist*cutSun*shafts*.00039*(reach-3.)*(1.-smoothstep(38.,76.,cameraPosition.y));
    }
  #endif
  float low=1.-smoothstep(-18.,12.,p.y+grain.x*7.);
  float depth=smoothstep(4.,148.,dist);
  float veil=depth*cutMist*(.43+.22*low)*skyOpen;
  // Aerial washes recede beyond the block. Keep the court in focus.
  float farBank=smoothstep(100.,305.,dist)*(.26+.25*cutMist);
  float air=smoothstep(64.,156.,cameraPosition.y);
  veil=max(veil,farBank)*(1.-air*.68);
  outgoingLight=finishColor(mix(outgoingLight,cutHaze,veil));
}
`

export function applySurfaces(scene,uniforms){
  const touched=new Map()
  scene.traverse(node=>{
    if(!node.isMesh)return
    for(const m of Array.isArray(node.material)?node.material:[node.material]){
      if(touched.has(m)||!(m.isMeshLambertMaterial||m.isMeshPhongMaterial||m.isMeshStandardMaterial))continue
      const hook=m.onBeforeCompile,key=m.customProgramCacheKey
      const variant=(node.userData.water||m.userData.water?'#define CUT_WATER\n':'')+
        (node.userData.copper||m.userData.copper?'#define CUT_METAL\n':'')
      touched.set(m,{hook,key})
      m.onBeforeCompile=function(shader,renderer){
        hook.call(this,shader,renderer)
        Object.assign(shader.uniforms,uniforms)
        const pair='varying vec3 cutPosition,cutEye;\n'
        shader.vertexShader=pair+shader.vertexShader.replace('#include <shadowmap_vertex>',`
          #include <shadowmap_vertex>
          cutPosition=(modelMatrix*vec4(transformed,1.)).xyz;
          cutEye=vec3(0.);
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            cutEye=(directionalShadowMatrix[0]*vec4(cameraPosition,1.)).xyz;
          #endif
        `)
        shader.fragmentShader=variant+pair+fieldGLSL+shader.fragmentShader.replace(
          '#include <opaque_fragment>',finish+'\n#include <opaque_fragment>')
      }
      m.customProgramCacheKey=()=>key.call(m)+variant+'cut-finish-1'
      m.needsUpdate=true
    }
  })
  return ()=>{
    for(const [m,{hook,key}] of touched){
      m.onBeforeCompile=hook;m.customProgramCacheKey=key;m.needsUpdate=true
    }
    touched.clear()
  }
}
