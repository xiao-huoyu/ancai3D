uniform sampler2D roughnessMap;
uniform float mirror;
uniform vec2 surfaceSize;
uniform sampler2D shoreMap;
uniform vec4 shoreArea;
uniform sampler2D wakeMap;
uniform bool wakeEnabled;
#if !defined(CLEAR_GROUND) && SWANS > 0
  uniform vec4 swans[SWANS];
#endif
#ifdef WATER_RIPPLES
  uniform sampler2D surfaceImage;
  uniform mat4 projectionMatrix;
#endif
varying vec3 p;
#include <logdepthbuf_pars_fragment>

// Metres to the nearest bank, island or quay. The edge of the map is shore.
float shoreDistance(vec2 at) {
  return texture2D(shoreMap,(at-shoreArea.xy)/shoreArea.zw).r*16.;
}

// Share of the sky a point of water loses to the bridge deck, its solid
// foundation strip and the twelve lamp footings.
float underBridge(vec2 at) {
  float u=abs(at.x-40.);
  float along=smoothstep(168.6,171.5,at.y)*(1.-smoothstep(225.5,228.,at.y));
  float d=max(0.,u-7.7);
  float deck=u<7.7 ? .80 : .40*(1.-d/sqrt(d*d+2.4));
  float dz=at.y-177.;
  dz-=clamp(floor(dz/8.8+.5),0.,5.)*8.8;
  float q=max(abs(u-11.25),abs(dz));
  float footing=.34*(1.-smoothstep(.46,1.05,q));
  return 1.-(1.-deck*along)*(1.-footing);
}

#ifdef CLEAR_GROUND
// Capillary ripples over short gravity waves. Each train is faded out before
// it can alias; `lost` returns the slope variance that a pixel no longer
// resolves, which then widens the reflection instead of sparkling.
vec2 ripples(vec2 at,out float lost) {
  float t=twilightClock;
  vec2 dx=dFdx(at),dy=dFdy(at);
  float gust=.42+1.05*noise(at*.047+vec2(.021,-.034)*t)*noise(at*.19+vec2(-.05,.045)*t+7.)*1.6;
  // A sheltered basin is calmer beside its banks.
  vec2 bend=vec2(noise(at*.31+3.1),noise(at*.31+17.7))-.5;
  vec2 q=at+bend*1.15;
  vec2 slope=vec2(0.);
  lost=0.;
  float k=1.75,gain=.0180;
  for(int i=0;i<9;i++) {
    if(mobile && i>=6)break;
    float turn=-.62+2.399*float(i);
    // Directions fan out around the north-westerly breeze.
    float a=.72+.95*sin(turn);
    vec2 d=vec2(cos(a),sin(a));
    float phase=dot(d,q)*k-sqrt(9.81*k+.00007*k*k*k)*t*.82+float(i)*1.91;
    float width=abs(dot(d,dx))+abs(dot(d,dy));
    float keep=exp(-.30*k*k*width*width);
    slope+=d*(gain*keep*cos(phase));
    lost+=.5*gain*gain*(1.-keep*keep);
    q+=d.yx*.041*sin(phase*.5);
    k*=1.53;
    gain*=.955;
  }
  float pixel=max(length(dx),length(dy));
  float fine=1.-smoothstep(.012,.075,pixel);
  if(fine>.0) {
    vec2 grit=texture2D(roughnessMap,at*vec2(.33,.41)+vec2(.031,.022)*t).rb
      +texture2D(roughnessMap,at*vec2(.52,.37)-vec2(.027,.036)*t+.37).br-1.;
    slope+=grit*.011*fine;
  }
  lost=lost*gust*gust+.00004;
  return slope*gust;
}

// Radiance leaving the body of a small eutrophic campus lake: olive brown
// over the shallows, dark bottle green further out.
vec3 lakeBody(vec2 at,float shore,vec3 light) {
  float silt=noise(at*.23)*.6+noise(at*.71+5.)*.4;
  vec3 deep=vec3(.0330,.0520,.0380);
  vec3 shallow=mix(vec3(.084,.086,.050),vec3(.112,.100,.062),silt);
  vec3 body=mix(shallow,deep,smoothstep(.1,4.6,shore+.9*(silt-.5)));
  return body*light;
}
#endif

void main(){
  #include <logdepthbuf_fragment>
  vec3 ray=p-cameraPosition;
  float dist=length(ray);
  vec3 dir=ray/dist;
  vec3 up=vec3(0.,1.,0.);
  vec2 pos=p.xz;
  float shore=shoreDistance(pos);
  float covered=underBridge(pos);
  float open=(1.-covered)*mix(1.,openness(p,vec3(0.)),.7);
  float clear=sunlight(p,up);
  vec2 screenUV=surfaceSize.x>0. ? gl_FragCoord.xy/surfaceSize : vec2(0.);

  #ifdef CLEAR_GROUND
  float lost;
  vec2 slope=ripples(pos,lost);
  slope*=.55+.45*smoothstep(.2,3.5,shore);
  if(wakeEnabled && surfaceSize.x>0.) {
    vec4 wake=texture2D(wakeMap,screenUV);
    vec2 crest=(wake.rb-wake.ga)*.235;
    slope+=crest;
    // Crests thinner than a pixel blur the reflection instead of flickering.
    vec2 change=fwidth(crest);
    lost+=dot(change,change)*.30;
  }
  vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
  float facing=max(.012,dot(-dir,normal));
  // Facets turned away from a low viewer are hidden, so an unresolved rough
  // patch never reaches the full mirror reflectance of flat water.
  float rough=sqrt(lost);
  float fresnel=.02+.98*pow(1.-min(1.,facing+rough*.62),5.);
  vec3 r=reflect(dir,normal);
  r.y=abs(r.y);

  vec3 light=skyFill(up)*open+KEY*clear*sunward.y*.8;
  #ifdef MOONLIGHT
    light+=lampEnergy(p,up)*.8;
  #endif
  vec3 body=lakeBody(pos,shore,light);
  // Forward scatter lifts the thin crests when they lean towards the sun.
  body*=1.+clamp(-dot(slope,normalize(sunward.xz))*2.2,-.35,.6)*clear;
  body=atmosphere(body,ray);

  // Sun or moon on resolved facets, spread by the unresolved ones.
  float s=distance(r,sunward);
  float w=.022+rough*1.7;
  vec3 glint=KEY*clear*fresnel*.0165/(w*w)*exp(-s*s/(2.*w*w))*(1.-covered);

  vec3 sky=skyRadiance(r,mobile?2:3);
  vec3 reflected=sky*mix(1.,.35,covered);
  #ifdef WATER_RIPPLES
  if(mirror>0. && surfaceSize.x>0.) {
    // The canvas holds the mirrored campus and sky below the waterline.
    // Follow each facet's reflected ray through that virtual world.
    float reach=mix(7.,46.,smoothstep(2.,55.,dist));
    vec3 image=vec3(0.);
    float spread=min(.11,rough*1.25);
    vec2 aim=normalize(dir.xz);
    for(int i=0;i<3;i++) {
      float shift=float(i-1)*spread;
      vec2 m=slope+aim*shift;
      vec3 t=reflect(dir,normalize(vec3(-m.x,1.,-m.y)));
      vec4 q=projectionMatrix*viewMatrix*vec4(p+vec3(t.x,-max(.004,t.y),t.z)*reach,1.);
      vec2 uv=q.xy/max(q.w,.001)*.5+.5;
      // Ease back to the undisturbed image near the frame.
      vec2 rim=smoothstep(vec2(-.02),vec2(.05),uv)*smoothstep(vec2(-.02),vec2(.05),1.-uv);
      uv=mix(clamp(uv,vec2(.002),vec2(.998)),uv,rim.x*rim.y);
      image+=fromDisplay(texture2D(surfaceImage,uv).rgb)*(i==1?.44:.28);
    }
    reflected=mix(reflected,image,mirror);
  }
  #endif
  vec3 water=mix(body,reflected,fresnel)+glint;
  #ifdef WATER_RIPPLES
    float alpha=1.;
  #else
    // Phones keep the mirrored scene behind a translucent surface.
    float hold=mix(1.,1.-fresnel*.86,mirror);
    water=mix(mix(body,reflected,fresnel*.22),water,1.-mirror)+glint;
    float alpha=hold;
  #endif
  gl_FragColor=vec4(display(water),alpha);

  #else
  // Winter: a grey-green sheet with wind-packed snow, clear dark windows,
  // trapped air and long hairline cracks. It never moves.
  float drift1=noise(pos*vec2(.115,.21)+vec2(4.,9.));
  float drift2=noise(TURN*pos*vec2(.34,.62)+2.7);
  float grain=texture2D(roughnessMap,pos*vec2(.09,.13)).r;
  float fine=texture2D(roughnessMap,pos*.41).b;
  float snow=smoothstep(.47,.70,.50*drift1+.31*drift2+.25*grain+.13*(1.-smoothstep(0.,2.6,shore)));
  vec2 cell=pos*.105+vec2(noise(pos*.19),noise(pos*.19+8.))*.62+vec2(noise(pos*1.3),noise(pos*1.3+5.))*.055;
  vec2 pixel=fwidth(cell);
  vec2 edge=abs(fract(cell)-.5);
  float vein=abs(noise(cell*1.7)-.5)*2.;
  float hair=max(.0035,.7*max(pixel.x,pixel.y));
  float crack=(1.-smoothstep(hair*.5,hair*1.9,vein))*min(1.,.0042/hair)*(1.-snow*.85)*smoothstep(.35,.62,drift2);
  vec3 ice=mix(vec3(.115,.165,.172),vec3(.265,.325,.338),.55*grain+.45*drift2);
  ice=mix(ice,vec3(.055,.090,.098),smoothstep(.55,.80,drift2)*(1.-snow)*.55);
  ice+=crack*vec3(.17,.19,.20);
  vec3 albedo=mix(ice,vec3(.80,.835,.88)*(.93+.10*fine),snow);
  // Birds resting on the sheet: a tight contact shade under the keel or the
  // feet and a soft cast shadow, long in the low winter sun.
  #if SWANS > 0
  for(int i=0;i<SWANS;i++) {
    vec2 q=pos-swans[i].xy;
    if(dot(q,q)>9.)continue;
    vec2 ahead=vec2(sin(swans[i].z),cos(swans[i].z));
    float stands=swans[i].w;
    vec2 local=vec2(dot(q,vec2(ahead.y,-ahead.x)),dot(q,ahead));
    float keel=length(local/vec2(.20,.40));
    open*=1.-mix(.80,.42,stands)*(1.-smoothstep(.45,1.65,keel));
    vec2 away=-normalize(sunward.xz)/tan(asin(sunward.y));
    // Body, then neck and head, as two ellipses thrown along the ground.
    vec2 a=q-away*(.13+.27*stands);
    vec2 run=normalize(away);
    vec2 e=vec2(dot(a,run),dot(a,vec2(run.y,-run.x)));
    float across=mix(.40,.19,abs(dot(ahead,run)));
    float body=1.-smoothstep(.62,1.18,length(e/vec2(.40+.16*abs(dot(ahead,run)),across)));
    vec2 b=q-ahead*.30-away*(.46+.27*stands);
    vec2 f=vec2(dot(b,run),dot(b,vec2(run.y,-run.x)));
    float neck=1.-smoothstep(.55,1.25,length(f/vec2(.68,.055)));
    clear*=1.-.92*max(body,neck*.85);
  }
  #endif
  vec3 light=skyFill(up)*open+KEY*clear*sunward.y;
  #ifdef MOONLIGHT
    light+=lampEnergy(p,up);
  #endif
  // Slightly uneven plates catch the sky; snow does not.
  vec2 tilt=(vec2(noise(pos*.62),noise(pos*.62+21.))-.5)*.030+(vec2(grain,fine)-.5)*.010;
  vec3 normal=normalize(vec3(tilt.x,1.,tilt.y));
  float fresnel=.03+.97*pow(1.-max(0.,dot(-dir,normal)),5.);
  float polish=(1.-snow)*.78;
  vec3 r=reflect(dir,normal);
  r.y=abs(r.y);
  float s=distance(r,sunward);
  vec3 base=albedo*light;
  base+=KEY*clear*polish*fresnel*(3.2*exp(-s*s*95.)+.55*exp(-s*s*14.));
  base+=KEY*clear*snow*.30*step(.992,hash(floor(pos*37.)+floor(dir.xz*31.)))*(1.-smoothstep(4.,18.,dist));
  float share=fresnel*polish;
  vec3 far=mix(base,skyRadiance(r,2)*mix(1.,.4,covered),share);
  gl_FragColor=vec4(display(atmosphere(mix(far,base,mirror),ray)),mix(1.,1.-share*.92,mirror));
  #endif
}
