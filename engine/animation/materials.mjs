// Surface treatment for the single vertex-coloured Kit batch. Coordinates are
// in feet. UVs reset on every board while damp, light and dirt stay in place.
// Values are linear RGB here, before the renderer applies sRGB and distance fog.
export const declarations = `
  varying vec2 crossingGrain;
  varying vec4 crossingEyeShadow;
  uniform sampler2D crossingFinish;
  uniform vec3 crossingSun, crossingHorizon, crossingBeam;
  uniform float crossingWet, crossingClearing, crossingWater;
`

export const vertex = `
  crossingGrain=uv;
  crossingEyeShadow=vec4(0.);
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    crossingEyeShadow=directionalShadowMatrix[0]*vec4(cameraPosition,1.);
  #endif
`

// The finish projection supplies local context without identifying a material
// by an exact vertex colour. Protect rooms below the eaves, including on hills.
export const coat = `
{
  vec3 P=crossingWorld;
  vec3 N=transformNormalByInverseViewMatrix(normal,viewMatrix);
  vec3 V=normalize(cameraPosition-P);
  float dist=length(cameraPosition-P);
  float up=smoothstep(.48,.98,N.y);
  float wall=1.-smoothstep(.12,.68,abs(N.y));
  vec2 fieldUV=P.xz/512.+.5;
  vec4 roof=texture2D(crossingField,fieldUV);
  vec4 finish=texture2D(crossingFinish,fieldUV);
  vec4 lamp=texture2D(crossingLights,fieldUV);
  vec3 warm=vec3(1.,.395,.105);
  float base=roof.a*127.5;
  float localY=P.y-base;
  float eaveY=finish.a*127.5;
  float room=step(.12,roof.r-roof.a);
  float dry=smoothstep(-.55,.21,eaveY-P.y)*step(.001,roof.r);
  float age=1.-smoothstep(63.,180.,dist);
  float awning=1.-smoothstep(.25,2.8,abs(P.y-eaveY));
  float tile=step(.001,roof.r)*smoothstep(-1.,.45,P.y-eaveY)*up;
  float paving=roof.b*up*(1.-tile);
  float eave=finish.g*(1.-dry);
  float traffic=finish.r*paving;
  float feet=1.-smoothstep(.18,3.6,localY);
  float edge=roof.g*feet;
  float deck=smoothstep(.965,.998,N.y);
  float waterY=P.y-crossingWater;
  float damp=finish.b*(1.-smoothstep(1.3,8.,waterY));
  float spray=smoothstep(.74,1.,finish.b)*(1.-smoothstep(8.,41.,waterY));
  float splash=max(damp,spray);

  // A broad mineral stain and small granular pits break up large flat faces.
  // Stretched noise follows vertical runoff and the fibres of cut timbers.
  vec2 place=P.xz+vec2(.36,.84)*P.y;
  vec3 bed=texture2D(crossingTile,place*.053).rgb-.5;
  vec3 grain=texture2D(crossingTile,place*.32+bed.rg*.02).rgb-.5;
  vec2 fiberUV=crossingGrain*vec2(.54,.046)+.009*bed.rg;
  vec2 grainUV=vec2(dot(P.xz,vec2(.68,.83)),P.y)*vec2(.47,.026);
  vec2 fibre=texture2D(crossingTile,mix(fiberUV,grainUV,wall)).rg-.5;
  // The ochre foundry earth and paving stones are less red than the
  // structural oak. Avoid projecting board grain on bare terrain.
  float timber=smoothstep(1.78,2.43,vColor.r/(vColor.g+.015))*(1.-smoothstep(.21,.43,vColor.g));
  float pits=dot(grain,vec3(.21,.58,.37));
  float crack=smoothstep(.14,.32,.42*fibre.r+.76*fibre.g+.13*pits);
  float seam=wall*roof.g*1.74;
  float streak=(.57*crack+.69*smoothstep(-.02,.35,fibre.r+.15*pits))*seam;
  float lime=1.-smoothstep(.012,.045,abs(bed.r+.14*bed.g+.08*pits-.084));
  float pore=.44*bed.r+.25*bed.g+.32*pits;
  float scratch=smoothstep(.08,.26,pits+bed.g*.31);
  float scuff=traffic*(.72+.28*scratch);
  // The width of a board runs along U in the Kit box. Taper the fine
  // fibres out before they become narrower than a pixel.
  float ringU=crossingGrain.x+.083*fibre.r+.05*bed.r;
  float rings=sin(ringU*51.+grain.r*2.)*(1.-smoothstep(.022,.084,fwidth(ringU)));
  float relief=pore+timber*(.36*fibre.r+.52*fibre.g-.37*crack+.083*rings);
  relief+=paving*(.14*lime-.18*scratch)-streak*(.45+.26*crossingWet);
  outgoingLight*=clamp(1.+age*relief+.38*scuff-.32*edge,.32,1.74);
  outgoingLight+=vec3(.042,.029,.017)*scuff;
  // Damp shaded joints grow moss around the foundation and at curb stones.
  // The travelled centre stays scuffed clean. Tin and copper trim pick up
  // smaller patches of a cooler green oxidation.
  float margin=roof.b*(1.-smoothstep(.13,.68,finish.r));
  float nook=max(edge*1.84,max(.39*seam+.31*awning*seam,.61*margin*deck));
  float deposit=max(nook,max(.86*splash,.74*tile*awning));
  float fleck=bed.g*.63+bed.r*.72+pits*.54;
  float moss=smoothstep(.65,1.06,deposit+fleck+.21*streak)*smoothstep(.08,.41,deposit);
  moss*=age*(1.-scuff)*(.87-.28*crossingWet);
  vec3 patina=mix(vec3(.105,.21,.033),vec3(.046,.19,.095),timber);
  float lightness=dot(outgoingLight,vec3(.2126,.7152,.0722));
  outgoingLight=mix(outgoingLight,patina*(.21+1.78*lightness)*(.9+.6*pits),moss);

  // A lantern's table is computed once per town. Height attenuation keeps
  // the roof in shadow even when it shares a footprint with a hearth.
  vec2 delta=(lamp.ba*255.-128.)*.25+(.5-fract(fieldUV*1024.))*.5;
  float dh=P.y-lamp.r*127.5;
  float hot=lamp.g*21./(21.+dot(delta,delta)+dh*dh);
  float interior=room*(1.-smoothstep(14.,19.,localY));
  outgoingLight*=1.-roof.g*.71*(1.-smoothstep(.6,7.,localY));
  outgoingLight*=mix(vec3(1.),vec3(.66,.84,1.1),crossingStorm);
  outgoingLight+=diffuseColor.rgb*warm*(hot*(.11+1.05*crossingEvening)+interior*(.083+.08*crossingEvening));
  outgoingLight+=warm*smoothstep(1.8,2.75,vColor.r)*crossingEvening*.6;

  // Windward faces receive spray. The exposed top of a roof can be glossy
  // even while the floor or sheltered step beneath it stays dry.
  float wind=max(0.,dot(N,vec3(-.76,.42,-.49)));
  float exposed=(1.-dry)*(.14+.39*wind+.86*up);
  float wet=clamp(crossingWet*(exposed+eave*.44+streak*.54)+splash*.9,0.,1.);
  vec3 reflected=reflect(-V,N);
  float rim=pow3(1.-clamp(dot(N,V),0.,1.));
  float sunHit=smoothstep(.002,.064,length(reflectedLight.directDiffuse));
  vec3 sky=mix(vec3(.25,.47,.75),crossingHorizon,.39);
  float glint=max(dot(reflected,crossingSun),0.);
  float polish=.29*pow(glint,18.)+1.36*pow(glint,126.);
  float metal=smoothstep(.42,.9,vColor.r)*smoothstep(.14,.34,vColor.g-vColor.b);
  outgoingLight*=1.-wet*(.22+.13*grain.g);
  outgoingLight+=sky*wet*(.016+.21*rim)*smoothstep(-.11,.18,reflected.y);
  outgoingLight+=crossingBeam*sunHit*polish*(wet*(.28+.46*grain.r)+.32*metal);

  // A puddle mirrors the local sky or nearby roof silhouette along the
  // reflection vector. Broken highlights follow the viewer and lamp location.
  float wetRoad=max(paving,eave*.2)*deck*(1.-dry);
  if(crossingWet>.0 && wetRoad>.004) {
    vec2 uv=P.xz;
    vec2 wash=texture2D(crossingTile,uv*.036+bed.gr*.016).rg;
    float pool=smoothstep(.478,.598,.67*wash.x+.33*wash.y+.111*finish.r+.153*eave-.072*crossingClearing+.104*pits);
    float mirror=wetRoad*pool;
    vec2 wave=texture2D(crossingTile,uv*vec2(.042,.157)+crossingTime*.024).rg-.5;
    float ripple=wave.g+.33*wave.r;
    vec3 ray=normalize(reflected+vec3(wave.x,.52*ripple,wave.y)*(.072+.14*crossingStorm));
    float probe=clamp(10./max(.28,ray.y),8.,29.);
    float skyline=texture2D(crossingField,fieldUV+ray.xz*probe/512.).r*127.5;
    float shade=smoothstep(-1.,3.,skyline-P.y-probe*ray.y);
    vec3 reflection=mix(sky,vec3(.043,.059,.073),shade);
    float streakSun=pow(max(dot(ray,crossingSun),0.),41.)*(.52+wave.r);
    reflection+=crossingBeam*sunHit*streakSun*2.4;
    vec2 forward=normalize(-V.xz+.0001);
    float along=dot(delta,forward);
    float lateral=abs(dot(delta,vec2(-forward.y,forward.x))+ripple*1.54);
    float lampTrail=smoothstep(-1.,1.9,along)*(1.-smoothstep(.1,1.53+.11*max(0.,along),lateral));
    float spark=smoothstep(-.27,.26,ripple);
    float glossy=.15+.36*rim;
    outgoingLight*=1.-wetRoad*crossingWet*(.14+pool*.26);
    outgoingLight+=reflection*glossy*(.12*wetRoad+.88*mirror);
    outgoingLight+=warm*lamp.g*wetRoad*crossingEvening*(.08+lampTrail*(.32+rim*1.8)*(.29+spark)*(.34+.72*pool));
    if(crossingStorm>.5 && dist<31.) {
      vec2 cell=uv*.84;
      vec3 seed=textureLod(crossingTile,(floor(cell)+.5)/192.,0.).rgb;
      float phase=fract(crossingTime*(.82+.62*seed.r)+seed.b);
      vec2 jitter=fract(seed.bg*vec2(14.1,9.7));
      float radius=length(fract(cell)-(.22+jitter*.56));
      float ring=1.-smoothstep(.003,.024,abs(radius-(.16+.06*seed.g)*phase));
      float impact=smoothstep(.17,.76,fract(seed.b*73.))*(1.-phase)*smoothstep(.07,.2,phase);
      outgoingLight+=sky*ring*mirror*impact*.83*(1.-smoothstep(12.,31.,dist));
    }
  }

  // Use the cached directional shadow to integrate light in the air on the
  // path from the camera to this surface. Shafts stop at the first visible
  // surface. The static sample jitter keeps a paused frame repeatable.
  #if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0
    if(crossingClearing>.5 && dist>4. && cameraPosition.y<118.) {
      vec3 a=crossingEyeShadow.xyz/crossingEyeShadow.w;
      vec3 b=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
      float lengthInAir=min(104.,dist);
      vec3 stepRay=(b-a)*(lengthInAir/(dist*8.));
      vec3 q=a+stepRay*interleavedGradientNoise(gl_FragCoord.xy);
      float volume=0.;
      for(int i=0;i<8;i++){
        volume+=texture(directionalShadowMap[0],q);
        q+=stepRay;
      }
      float scatter=.42+pow4(max(0.,dot(-V,crossingSun)))*1.62;
      float low=1.-smoothstep(48.,118.,cameraPosition.y);
      outgoingLight+=crossingBeam*scatter*volume*.00019*(lengthInAir-4.)*low;
    }
  #endif
  // Mist lingers close to the water, with more still in suspension at
  // the falls. Elevated streets can come out above the wet layer.
  float mist=1.-smoothstep(4.,31.,waterY+bed.r*9.);
  float depth=smoothstep(9.,110.,dist);
  outgoingLight=mix(outgoingLight,sky,depth*mist*(.03+.105*crossingWet+.12*spray));
}
`
