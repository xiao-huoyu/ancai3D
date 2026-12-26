uniform vec3 sunward;
uniform vec3 haze;
uniform float density;
uniform highp sampler2DShadow nearDepth;
uniform highp sampler2DShadow farDepth;
uniform mat4 nearProjection;
uniform mat4 farProjection;
uniform vec3 localBlend;
uniform bool mobile;
uniform highp sampler2DShadow actorDepth;
uniform mat4 actorProjection;
uniform bool actorEnabled;
uniform float twilightClock;

uniform sampler2D skyline;

// ---- Shared light model -------------------------------------------------
// Paint colours are authored for the screen. Shading happens in linear light
// and every surface, the sky and the lake leave through one tone curve.
vec3 toLinear(vec3 c) { return c*(c*(c*.305306+.682171)+.012523); }
float toLinear(float c) { return c*(c*(c*.305306+.682171)+.012523); }

const float SHOULDER=.60;
vec3 display(vec3 x) {
  x=max(x,vec3(0.));
  float peak=max(x.r,max(x.g,x.b));
  if(peak>SHOULDER) {
    // Roll highlights off smoothly and let very bright colours pale a little,
    // so sunlit stone, snow and lamp glass keep their detail.
    float room=1.-SHOULDER;
    float rolled=1.-room*room/(peak+room-SHOULDER);
    x*=rolled/peak;
    x=mix(x,vec3(rolled),1.-1./(.14*(peak-rolled)+1.));
  }
  return mix(x*12.92,1.055*pow(max(x,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,x));
}
// Inverse of the curve above, for reflections read back from the canvas.
vec3 fromDisplay(vec3 c) {
  vec3 x=toLinear(c);
  float peak=max(x.r,max(x.g,x.b));
  if(peak<=SHOULDER) return x;
  float room=1.-SHOULDER;
  return x*(room*room/max(.045,1.-peak)+SHOULDER-room)/peak;
}

// One set of light colours per scene. Directions, not surfaces, decide the
// hue: warm key light, cool sky from above, warm bounce from the ground.
#ifdef MOONLIGHT
  const vec3 KEY=vec3(.082,.100,.132);
  const vec3 ZENITH=vec3(.0036,.0086,.0225);
  const vec3 MIDSKY=vec3(.0090,.0195,.0440);
  const vec3 SKYFILL=vec3(.0325,.0425,.0630);
  const vec3 SIDEFILL=vec3(.0240,.0290,.0395);
  const vec3 BOUNCE=vec3(.0110,.0115,.0130);
#elif defined(CLEAR_GROUND)
  const vec3 KEY=vec3(2.22,1.84,1.36);
  const vec3 ZENITH=vec3(.058,.182,.480);
  const vec3 MIDSKY=vec3(.205,.440,.800);
  const vec3 SKYFILL=vec3(.330,.418,.556);
  const vec3 SIDEFILL=vec3(.276,.311,.362);
  const vec3 BOUNCE=vec3(.200,.183,.140);
#else
  const vec3 KEY=vec3(1.74,1.29,.75);
  const vec3 ZENITH=vec3(.215,.325,.500);
  const vec3 MIDSKY=vec3(.430,.520,.640);
  const vec3 SKYFILL=vec3(.352,.402,.498);
  const vec3 SIDEFILL=vec3(.300,.330,.385);
  const vec3 BOUNCE=vec3(.255,.262,.285);
#endif

vec3 skyFill(vec3 n) {
  vec3 low=mix(BOUNCE,SIDEFILL,smoothstep(-1.,.15,n.y));
  vec3 fill=mix(low,SKYFILL,smoothstep(-.1,1.,n.y));
  // The bright quarter of the sky around the sun also warms shaded walls.
  float glow=max(0.,dot(n,normalize(vec3(sunward.x,.25,sunward.z))));
  return fill+KEY*.035*glow*glow;
}

// Colour of the air at the horizon, before any tone mapping.
vec3 airRadiance(vec3 dir) {
  float r=distance(sunward,dir);
  vec3 air=toLinear(haze);
  #ifdef MOONLIGHT
    return air+vec3(.0105,.0125,.0160)*exp(-r*r*2.3);
  #elif defined(CLEAR_GROUND)
    return mix(air,vec3(1.02,.86,.63),.74*exp(-r*r*2.05));
  #else
    return mix(air,vec3(.97,.80,.62),.72*exp(-r*r*1.55));
  #endif
}

// Clear gradient: haze at the horizon, the scattering blue above.
vec3 skyGradient(vec3 dir) {
  float y=max(0.,dir.y);
  float r=distance(sunward,dir);
  vec3 sky=mix(MIDSKY,ZENITH,smoothstep(.10,.92,y));
  #ifdef MOONLIGHT
    float air=exp(-y*8.2);
    sky+=vec3(.0052,.0068,.0094)*exp(-r*3.4);
  #elif defined(CLEAR_GROUND)
    float air=exp(-y*6.4);
    sky+=vec3(.27,.20,.11)*exp(-r*r*3.4);
  #else
    float air=exp(-y*3.9);
    sky=mix(sky,vec3(.90,.76,.60),.42*exp(-r*r*2.6));
  #endif
  return mix(sky,airRadiance(dir),air);
}

const mat2 TURN=mat2(.80,.60,-.60,.80);
float drift(vec2 q,int octaves) {
  float sum=0.,gain=.5,total=0.;
  for(int i=0;i<5;i++) {
    if(i>=octaves)break;
    sum+=gain*noise(q);
    total+=gain;
    q=TURN*q*2.07+vec2(19.1,7.7);
    gain*=.52;
  }
  return sum/total;
}

// Cloud cover (a) and its linear colour (rgb). The same field is used for
// the dome, window panes and the lake, so reflections agree with the sky.
vec4 clouds(vec3 dir,int octaves) {
  float y=max(0.,dir.y);
  if(y<.004)return vec4(0.);
  float r=distance(sunward,dir);
  vec2 plane=dir.xz/(y+.13)+vec2(.0011,.0004)*twilightClock;
  vec2 bend=vec2(noise(plane*.83+3.7),noise(plane*.83+31.3))-.5;
  #if defined(CLEAR_GROUND) && !defined(MOONLIGHT)
    // High cirrus: long soft fibres with open blue between the banks.
    vec2 q=TURN*plane*vec2(.72,2.15)+bend*1.55+vec2(12.7,4.1);
    float field=drift(q,octaves);
    float bank=smoothstep(.26,.66,noise(plane*.47+vec2(4.3,11.9))+.22*(noise(plane*1.7)-.5));
    float cover=smoothstep(.44,.80,field)*bank*smoothstep(.015,.17,y)*.88;
    vec3 tint=mix(vec3(.80,.89,1.03),vec3(1.46,1.42,1.36),smoothstep(.50,.76,field));
    tint=mix(tint,vec3(1.55,1.36,1.08),.55*exp(-r*r*2.4));
    return vec4(tint,cover);
  #elif defined(MOONLIGHT)
    vec2 q=TURN*plane*vec2(.63,1.95)+bend*1.7+vec2(22.3,17.3);
    float field=drift(q,octaves);
    float bank=smoothstep(.34,.76,noise(plane*.42+vec2(9.3,2.9)));
    float cover=smoothstep(.45,.84,field)*bank*smoothstep(.01,.16,y)*.64;
    // Thin vapour is dim unless the moon stands behind it.
    vec3 tint=mix(vec3(.0205,.0225,.0275),vec3(.0135,.0195,.0310),smoothstep(.04,.42,y));
    tint+=vec3(.044,.050,.058)*exp(-r*r*15.)+vec3(.016,.020,.027)*exp(-r*2.7);
    return vec4(tint,cover);
  #else
    // A broken, luminous winter layer: broad folds, not streaks.
    vec2 q=TURN*plane*vec2(.62,1.18)+bend*1.35+vec2(2.,35.);
    float field=drift(q,octaves);
    float cover=smoothstep(.30,.70,field)*smoothstep(.0,.13,y)*.90;
    vec3 tint=mix(vec3(.565,.605,.680),vec3(.835,.835,.850),smoothstep(.40,.72,field));
    tint=mix(tint,vec3(1.03,.865,.690),.62*exp(-r*r*2.0)*smoothstep(.34,.66,field));
    return vec4(tint,cover);
  #endif
}

vec3 skyRadiance(vec3 dir,int octaves) {
  vec4 veil=clouds(dir,octaves);
  return mix(skyGradient(dir),veil.rgb,veil.a);
}

// How much of the sky is hidden by nearby buildings and crowns. One coarse
// tap of the height plan gives every wall foot, passage and grove a soft
// gradient that follows the real layout.
float openness(vec3 p,vec3 n) {
  if(mobile)return 1.;
  vec2 here=vec2(.5+(p.x+n.x*5.5)/1024.,1.-(p.z+n.z*5.5+670.)/1280.);
  vec2 crowd=textureLod(skyline,here,3.4).rg*51.;
  float roof=max(0.,crowd.r-max(0.,p.y))/9.;
  float tree=max(0.,crowd.g-max(0.,p.y))/8.;
  return 1.-.56*(1.-exp(-roof))-.30*(1.-exp(-tree));
}

// Depth change of the receiving plane across the shadow map, so that every
// tap of a wide filter is compared with the plane and not with its centre.
// A low winter sun would otherwise print sawtooth bands on flat snow.
vec2 planeTilt(mat4 projection,vec3 n,vec2 extent,float depth) {
  float facing=dot(n,sunward);
  if(facing<=0.) return vec2(0.);
  vec3 m=mat3(projection)*n;
  m.xy*=extent*extent/(depth*depth);
  return -m.xy/m.z*min(1.,facing/.16);
}

// Shift the receiver along its normal by a fraction of the filter footprint.
// The local light frustum spans 282 m in depth, the distant one 1800 m.
float fixedLight(vec3 p, vec3 n) {
  float slope = 1. - max(0., dot(n, sunward));
  float visibility = 1.;
  float nearWeight = 0.;
  if (localBlend.z > 0.) {
    vec2 texel = 1. / vec2(textureSize(nearDepth, 0));
    float pitch = 108. * texel.x;
    vec3 q = (nearProjection * vec4(p + n * pitch * (.66 + slope*1.45), 1.)).xyz;
    // Leave 13 m of guard space in light X and 13*sin(elevation) in Y.
    vec2 edge = abs(q.xy-localBlend.xy)/vec2(.745,.84);
    nearWeight = localBlend.z * (1.-smoothstep(.69,1.,max(edge.x,edge.y)));
    if (nearWeight > 0.) {
      q = q*.5+.5;
      q.z -= pitch*.52/282.;
      vec2 o = texel*.68;
      if(mobile) {
        visibility = (texture(nearDepth,q+vec3(o.x,o.y,0.))+
                      texture(nearDepth,q+vec3(o.x,-o.y,0.))+
                      texture(nearDepth,q+vec3(-o.x,o.y,0.))+
                      texture(nearDepth,q-vec3(o,0.)))*.25;
      } else {
        // The sun is a disc and thin cloud widens it. A 3 x 3 tent of
        // bilinear comparisons leaves a soft edge without visible grain.
        #if defined(CLEAR_GROUND) && !defined(MOONLIGHT)
          o = texel*1.42;
        #else
          o = texel*2.05;
        #endif
        vec2 tilt=planeTilt(nearProjection,n,vec2(108.,72.),282.);
        vec3 a=vec3(o.x,0.,tilt.x*o.x), b=vec3(0.,o.y,tilt.y*o.y);
        visibility = texture(nearDepth,q)*.25
          +(texture(nearDepth,q+a)+texture(nearDepth,q-a)
          +texture(nearDepth,q+b)+texture(nearDepth,q-b))*.125
          +(texture(nearDepth,q+a+b)+texture(nearDepth,q+a-b)
          +texture(nearDepth,q-a+b)+texture(nearDepth,q-a-b))*.0625;
      }
    }
  }
  if (nearWeight >= 1.) return visibility;
  float pitch = 1536. / float(textureSize(farDepth,0).x);
  vec3 q = (farProjection * vec4(p + n * pitch * (.42+slope*.96), 1.)).xyz;
  if (max(abs(q.x),abs(q.y)) > .999) return 1.;
  q = q*.5+.5;
  q.z -= pitch*.45/1800.;
  float distant;
  if(mobile) distant=texture(farDepth,q);
  else {
    vec2 o=.62/vec2(textureSize(farDepth,0));
    vec2 tilt=planeTilt(farProjection,n,vec2(1536.,768.),1800.);
    vec3 a=vec3(o.x,0.,tilt.x*o.x), b=vec3(0.,o.y,tilt.y*o.y);
    distant=(texture(farDepth,q+a+b)+texture(farDepth,q-a-b)
      +texture(farDepth,q+a-b)+texture(farDepth,q-a+b))*.25;
  }
  return mix(distant,visibility,nearWeight);
}

float sunlight(vec3 p, vec3 n) {
  float light=fixedLight(p,n);
  if (!actorEnabled || light<.001) return light;
  vec3 q=(actorProjection*vec4(p,1.)).xyz*.5+.5;
  if (max(abs(q.x-.5),abs(q.y-.5))>.498 || abs(q.z-.5)>.029) return light;
  vec2 stepSize=.81/vec2(textureSize(actorDepth,0));
  float litSamples=texture(actorDepth,q+vec3(stepSize,0.))+texture(actorDepth,q-vec3(stepSize,0.))
    +texture(actorDepth,q+vec3(stepSize.x,-stepSize.y,0.))+texture(actorDepth,q+vec3(-stepSize.x,stepSize.y,0.));
  return light*litSamples*.25;
}

// Screen-space variant, for sprites and imported surfaces that already
// hold a finished colour.
vec3 airLight(vec3 dir) { return display(airRadiance(dir)); }

// Accumulate light through the gaps between boughs, only on rays turned
// towards the sun. Dither along the ray to hide sample bands in the mist.
float shafts(vec3 dir, float lengthToSurface) {
  float forward=max(0.,dot(dir,sunward));
  if(localBlend.z<=0. || forward<.51 || cameraPosition.y>=25.) return 0.;
  float reach=min(31.,lengthToSurface);
  float brightness=0.;
  float strength=pow(forward,6.)*smoothstep(.51,.85,forward)*localBlend.z*(1.-smoothstep(18.,25.,cameraPosition.y));
  vec3 start=(nearProjection*vec4(cameraPosition,1.)).xyz*.5+.5;
  vec3 delta=(nearProjection*vec4(dir*reach,0.)).xyz*.5;
  float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  int count=mobile ? 5 : 10;
  for (int i=0;i<10;i++){
    if(i>=count)break;
    vec3 q=start+delta*((float(i)+offset)/float(count));
    vec2 edge = abs(q.xy*2.-1.-localBlend.xy)/vec2(.745,.84);
    brightness+=texture(nearDepth,q)*(1.-smoothstep(.85,1.,max(edge.x,edge.y)));
  }
  return strength*(brightness/float(count))*reach*.0058;
}

float fogAmount(float dist) { return 1.-exp(-density*density*dist*dist); }

vec3 beams(vec3 dir,float dist) {
  #ifdef MOONLIGHT
    return vec3(0.);
  #elif defined(CLEAR_GROUND)
    return vec3(.74,.56,.34)*shafts(dir,dist)*.62;
  #else
    return vec3(.62,.50,.37)*shafts(dir,dist)*.70;
  #endif
}

// Aerial perspective in linear light.
vec3 atmosphere(vec3 radiance,vec3 ray) {
  float dist=length(ray);
  vec3 dir=ray/max(dist,.001);
  return mix(radiance+beams(dir,dist),airRadiance(dir),fogAmount(dist));
}

// The same air over a colour that has been through the tone curve.
vec3 aerial(vec3 color, vec3 ray) {
  float dist=length(ray);
  vec3 dir=ray/max(dist,.001);
  return mix(color+beams(dir,dist)*.8,airLight(dir),fogAmount(dist));
}
