import * as finish from './materials.mjs'

// Shared tile is seeded in light.mjs. All sky and paving work is evaluated in 3D space.
export const skyVertex=`
varying vec3 vSky;
void main(){
  vSky=position;
  gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);
  gl_Position.z=gl_Position.w;
}`

export const skyFragment=`
varying vec3 vSky;
uniform vec3 horizon,zenith,cloud,beam,lightDir;
uniform sampler2D tile;
uniform float evening,storm,seconds,clearing;
void main(){
  vec3 ray=normalize(vSky);
  float y=max(ray.y,0.);
  vec3 paint=mix(horizon,zenith,pow(smoothstep(0.,.86,y),.38));
  vec2 uv=ray.xz / (.14+y)+vec2(.004,.001)*seconds;
  float toward=max(dot(ray,lightDir),0.);
  float n=texture2D(tile,uv*.127).r + .08*texture2D(tile,uv*.43).r;
  float m=smoothstep(.50-.1*storm,.68-.1*storm,n)*smoothstep(0.,.18,y);
  paint=mix(paint,cloud*(.63+.6*n),m*(.60+.29*storm));
  float gild=(1.-smoothstep(.0,.06,abs(n-.53)))*smoothstep(.035,.17,y);
  paint += beam*(.095*gild+.55*pow(toward,14.)+1.3*pow(toward,260.)+1.6*smoothstep(.9987,.999,toward))*(1.-m*.67);
  float star=smoothstep(.994,1.,texture2D(tile,ray.xz/(.45+y)*1.8).b);
  paint+=vec3(star*smoothstep(.2,.87,y)*evening*(1.-storm)*(1.-m));
  if(clearing>.5){
    // A faint sunward cloud rim and an arc around the antisolar point.
    float arc=dot(-ray,lightDir);
    vec3 band=1.-smoothstep(.002,.015,abs(vec3(.745,.755,.765)-arc));
    paint+=beam*gild*.38+band*.22*(1.-m)*smoothstep(.06,.27,y);
  }
  gl_FragColor=vec4(paint,1.);
  #include <colorspace_fragment>
}`

// Falling drops are anchored to the ground. Wrap the populated volume around the viewer.
// Both ends of a streak share the same cutoff, including over moving door awnings.
export const rainVertex=`
uniform sampler2D shelter;
uniform float seconds;
attribute vec2 drift;
varying float alpha;
void main(){
  float speed=25.+drift.x*17.;
  float y=cameraPosition.y+mod(position.y-cameraPosition.y-seconds*speed+30.,60.)-30.;
  vec2 center=cameraPosition.xz;
  vec2 at=center+mod(position.xz-center+vec2(-y*.065,-y*.026)+56.,112.)-56.;
  float h=texture2D(shelter,at/512.+.5).r*127.5;
  vec3 p=vec3(at.x,y,at.y);
  float dist=length(p-cameraPosition);
  alpha=.33*smoothstep(.7,6.,dist)*(1.-smoothstep(28.,53.,dist))*
        smoothstep(h,h+1.2,y)*(1.-smoothstep(24.,30.,abs(y-cameraPosition.y)))*mix(.55,1.,drift.x);
  p+=vec3(-.065,1.,-.026)*drift.y*(.52+.54*drift.x);
  alpha*=mix(1.,.18,drift.y);
  gl_Position=projectionMatrix * viewMatrix * vec4(p,1.);
}`
export const rainFragment=`
varying float alpha;
void main(){
  gl_FragColor=vec4(.62,.81,1.,alpha);
  #include <colorspace_fragment>
}`

// Light's own geometry occludes the far half of the halo, as do walls and roof planes.
export const haloVertex=`
attribute float scale;
uniform float pixels;
varying float amount;
void main(){
  vec4 pos=viewMatrix*vec4(position,1.);
  float dist=length(pos.xyz);
  amount=(1.-smoothstep(61.,134.,dist)) * smoothstep(1.,4.,dist) * scale;
  pos.xyz-=pos.xyz*.38/max(.5,dist);
  gl_Position=projectionMatrix*pos;
  gl_PointSize=min(160.,pixels*projectionMatrix[1][1]*2.6*scale/max(-pos.z,.5));
}`
export const haloFragment=`
uniform float evening;
varying float amount;
void main(){
  vec2 d=gl_PointCoord*2.-1.;
  float r=dot(d,d);
  float a=amount*evening*(.17*exp(-4.4*r)+.25*exp(-20.*r)+.32*exp(-102.*r));
  gl_FragColor=vec4(1.,.36,.07,a);
  #include <colorspace_fragment>
}`

const surface=`
{
  vec2 lampUV=crossingWorld.xz/512.+.5;
  vec4 lamp=texture2D(crossingLights,lampUV);
  vec4 cover=texture2D(crossingField,lampUV);
  float localY=crossingWorld.y-cover.a*127.5;
  float h=crossingWorld.y;
  float hot=lamp.g;
  float insideWeight=step(.001,cover.r);
  float deep=step(.12,cover.r-cover.a);
  vec3 amber=vec3(1.,.395,.105);
  vec3 ink=diffuseColor.rgb;
  // Preserve cool shadow on the upper walls and concentrate firelight around the
  // lanterns instead of tinting every surface under the projection of a roof.
  vec2 dxz=(lamp.ba*255.-vec2(128.))*.25;
  dxz+=(vec2(.5)-fract(lampUV*1024.))*.5;
  float d=h-lamp.r*127.5;
  float gold=hot*17./(17.+dot(dxz,dxz)+d*d);
  float ambient=deep*(1.-smoothstep(14.,19.,localY));
  // Soft contact under the trees, under the wall and near the foundation.
  outgoingLight*=1.-cover.g*.9*(1.-smoothstep(1.,9.,localY));
  outgoingLight*=mix(vec3(1.),vec3(.67,.88,1.06),crossingStorm);
  outgoingLight+=ink*amber*(gold*(.045+.98*crossingEvening)+ambient*(.086+.064*crossingEvening));
  outgoingLight+=amber*smoothstep(1.8,2.75,vColor.r)*crossingEvening*.6;

  if(crossingStorm>.5 && cover.b>.005 && crossingSlope>.7 && insideWeight<.5){
    vec3 dry=outgoingLight;
    vec3 look=normalize(cameraPosition-crossingWorld);
    vec2 ripple=texture2D(crossingTile,crossingWorld.xz*.048).rg;
    float sheen=smoothstep(.27,.62,ripple.r)*cover.b;
    vec2 direction=normalize(look.xz+vec2(.00001));
    float forward=dot(dxz,-direction);
    vec2 across=vec2(-direction.y,direction.x);
    vec2 street=crossingWorld.xz;
    float roll=mix(texture2D(crossingTile,street*.035+crossingTime*.019).g,
                   texture2D(crossingTile,street*.159-crossingTime*.073).g,.46);
    float off=abs(dot(dxz,across)+(roll-.5)*1.36);
    float spec=(1.-smoothstep(.14,1.58+.08*max(0.,forward),off))*smoothstep(-1.,2.,forward);
    float angle=pow(max(0.,1.-look.y),2.);
    float sparkle=.1+.9*smoothstep(.23,.67,roll);
    outgoingLight*=mix(vec3(.59,.66,.81),vec3(.28,.38,.58),sheen);
    outgoingLight+=vec3(.23,.37,.56)*(.08+angle*.45)*(.25+.75*sheen);
    outgoingLight+=amber*hot*(.09+spec*sparkle*(.38+1.72*angle))*(.44+.66*sheen);
    // Ripples use fixed locations in the paving so turning does not drag them.
    vec2 cell=street*.8;
    vec3 seed=texture2D(crossingTile,(floor(cell)+.5)/192.).rgb;
    float phase=fract(crossingTime*1.12+seed.b);
    float impact=length(fract(cell)-(.24+seed.rg*.52))-.27*phase;
    float ring=1.-smoothstep(.005,.026,abs(impact));
    float close=1.-smoothstep(9.,24.,length(cameraPosition-crossingWorld));
    outgoingLight+=vec3(.23,.38,.58)*ring*close*sheen*(1.-phase)*smoothstep(.10,.18,phase);
    outgoingLight=mix(dry,outgoingLight,smoothstep(.02,.96,cover.b));
  }
}`

const stainedGlass=`
{
  // Restrict transmitted candlelight to the amber sash panels. Other
  // panes and the open central lookout window keep their original transmission.
  float amberPane=1.-smoothstep(.014,.072,length(vColor.rgb-vec3(1.195,.644,.146)));
  outgoingLight+=vec3(1.,.32,.038)*amberPane*crossingEvening*1.35;
}`

export function inject(shader,uniforms,glazing=false,finished=false){
  const before='#include <begin_vertex>',after='#include <opaque_fragment>'
  if(!shader.vertexShader.includes(before)||!shader.fragmentShader.includes(after))throw Error('Expected Kit vertex and fragment material hooks')
  Object.assign(shader.uniforms,uniforms)
  shader.vertexShader='varying vec3 crossingWorld; varying float crossingSlope;\n'+shader.vertexShader.replace(before,before+'\ncrossingWorld=(modelMatrix*vec4(transformed,1.)).xyz; crossingSlope=abs(normal.y);')
  if (finished&&!glazing) {
    shader.vertexShader='varying vec2 crossingGrain; varying vec4 crossingEyeShadow;\n'+shader.vertexShader.replace(before,before+'\n'+finish.vertex)
    shader.fragmentShader=finish.declarations+shader.fragmentShader
  }
  shader.fragmentShader=`
    varying vec3 crossingWorld; varying float crossingSlope;
    uniform sampler2D crossingField,crossingTile,crossingLights;
    uniform float crossingEvening,crossingStorm,crossingTime;
  `+shader.fragmentShader.replace(after,(glazing?stainedGlass:finished?finish.coat:surface)+'\n'+after)
}
