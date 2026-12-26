uniform sampler2D base;
uniform sampler2D roughnessMap;
uniform vec2 gate;
varying vec3 p;
#include <logdepthbuf_pars_fragment>
// Integrate each mortar line over the pixel, converging to its average
// coverage when several lines fit inside one pixel at grazing angles.
float pavingJoints(vec2 tile, vec2 pixel, float halfWidth) {
  vec2 d=abs(fract(tile+.5)-.5);
  vec2 h=max(.5*pixel,vec2(.0001));
  vec2 line=max(min(d+h,vec2(halfWidth))-max(d-h,vec2(-halfWidth)),vec2(0.))/(2.*h);
  line=mix(line,vec2(2.*halfWidth),smoothstep(vec2(.17),vec2(.47),h));
  return line.x+line.y-line.x*line.y;
}
void main(){
  #include <logdepthbuf_fragment>
  vec3 ray = p-cameraPosition;
  float dist=length(ray);
  vec2 uv=vec2(.5+p.x/1024.,1.-(p.z+670.)/1280.);
  vec3 col=texture2D(base,uv).rgb;
  vec3 grain=texture2D(roughnessMap,p.xz*.146).rgb;
  float rough=grain.g;
  float mask=1.-smoothstep(17.,80.,dist);
  float slush=texture2D(roughnessMap,p.xz*.062).g;
  col+=((grain.r-.51)*.2+(grain.b-.5)*.058+(slush-.5)*.048)*mask;
  vec2 pixel=fwidth(p.xz);
  vec2 q=p.xz-gate;
  if(abs(q.x)<37. && q.y>-119. && q.y<27.6) {
    bool outer=abs(q.x)>33.3 && q.y<-.1;
    bool court=q.y>.6 && abs(q.x)<21.3 && (abs(q.x)>7.96 || q.y>8.98)
               && length(max(abs(q-vec2(0.,8.))-vec2(13.55,11.66),0.))<8.;
    if(outer||court||(q.y<0.&&abs(abs(q.x)-22.)<1.37)){
      vec2 rate=outer?vec2(5.,9.):vec2(1.28,2.04);
      vec2 tile=q*rate;tile.x+=.5*step(.5,fract(tile.y*.5));
      float joints=pavingJoints(tile,pixel*rate,outer?.047:.018);
      col-=vec3(.14,.122,.104)*mask*(.18+joints*.93);
    } else if (abs(q.x)>26.6 && abs(q.x)<33.1 && q.y<.3) {
      col+=vec3(.06,.06,.058)*mask*(rough-.35);
    }
  }
  float lawn=0.;
  #ifdef CLEAR_GROUND
  lawn=smoothstep(.071,.168,col.g-col.b);
  // Dormant December grass: olive tufts, straw patches and bare spots at
  // three scales, with individual blades close to the viewer.
  float patches=noise(p.xz*.061)*.42+noise(p.xz*.21+9.)*.34+noise(p.xz*1.27)*.24;
  float tuft=noise(p.xz*5.3)*.55+noise(p.xz*13.7)*.45;
  float blades=noise(p.xz*vec2(47.,31.)+tuft*4.);
  float close=1.-smoothstep(3.,22.,dist);
  vec3 sward=mix(vec3(.448,.532,.284),vec3(.630,.622,.386),smoothstep(.34,.72,patches));
  sward=mix(sward,vec3(.572,.505,.372),smoothstep(.66,.86,patches+.20*(tuft-.5))*.72);
  sward*=.90+.24*(tuft-.5)*mask+.42*(blades-.5)*close;
  col=mix(col,sward+(col-vec3(.55,.63,.38))*.34,lawn);
  // Leaves gather along the kerbs and under the crowns.
  if(dist<30.) {
    vec2 grid=p.xz*3.1;
    vec2 cell=floor(grid);
    vec2 seed=vec2(hash(cell),hash(cell+31.7));
    vec2 leaf=TURN*(fract(grid)-.28-.44*seed);
    float crowd=textureLod(skyline,uv,2.6).g*51.;
    float chance=(.05+.34*smoothstep(.4,4.5,crowd))*(.55+.75*noise(p.xz*.42+3.));
    float shape=1.-smoothstep(.055,.105,length(leaf*vec2(1.,1.9+seed.x)));
    float litter=shape*step(1.-chance,hash(cell+11.3))*(1.-smoothstep(9.,30.,dist));
    col=mix(col,mix(vec3(.46,.31,.18),vec3(.63,.50,.30),seed.y),litter*.86);
  }
  // Open asphalt: exposed aggregate and faint worn wheel tracks.
  float asphalt=(1.-lawn)*(1.-smoothstep(.50,.60,col.r))*(1.-smoothstep(.02,.07,abs(col.r-col.b)));
  col*=1.+asphalt*(.30*(noise(p.xz*96.)-.5)*close+.10*(noise(p.xz*.9)-.5));
  #else
  if(abs(q.x)<26. && q.y>-93. && q.y<27.) {
    // Split at the campus name wall. The tracks lead around its east end.
    float path=22.91*smoothstep(-23.,-5.,q.y)*(1.-smoothstep(5.,19.3,q.y));
    float edge=smoothstep(1.22,2.17,abs(abs(q.x)-path)+slush-.5);
    vec2 tile=vec2(q.x*1.1,q.y*1.68);
    tile.x+=step(.5,fract(tile.y*.5))*.5;
    float seam=pavingJoints(tile,pixel*vec2(1.1,1.68),.014);
    float snow=clamp(slush*.67+grain.r*.47+edge*.75,0.,1.);
    col-=vec3(.24,.21,.175)*(1.-snow)*(.75+seam*mask*.95);
    // Staggered heel and toe marks in the compacted snow.
    float stride=q.y+4.77*(smoothstep(-19.,-7.,q.y)+smoothstep(4.8,15.6,q.y));
    float stepSide=mod(floor(stride/.56),2.)*2.-1.;
    vec2 a=vec2((q.x-path+.38+.22*sin(q.y*.42))*.94+.12*stepSide,mod(stride,.56)-.28);
    a.x+=stepSide*a.y*.22;
    float footprint=min(length(vec2(a.x,(a.y+.061)*.76)),length(vec2(a.x*1.18,(a.y-.078)*1.22)));
    footprint+=(grain.r-.5)*.045;
    col+=(.087*(1.-smoothstep(.07,.113,footprint))-.23*(1.-smoothstep(.034,.079,footprint)))*(1.-smoothstep(4.,16.,dist));
    rough=mix(rough,1.,snow*.48);
  }
  #endif
  vec2 apron=p.xz-vec2(-317.,44.8);
  float across=abs(apron.y);
  if((apron.x>-24. && apron.x<138. && across<(apron.x<0.?29.:10.))
     || (apron.x>157. && apron.x<313. && across<20.)
     || (abs(p.x+239.24)<34. && p.z>0. && p.z<29.)
     || length(p.xz-vec2(41.3,44.7))<52.65) {
    // Exposed stone joints and narrow snow streaks along the paving.
    vec2 stone=apron*vec2(1.5,1.04);
    stone.y+=step(.5,fract(.5*stone.x))*.5;
    float joints=pavingJoints(stone,pixel*vec2(1.5,1.04),.0205);
    float clean=1.-smoothstep(.28,.81,slush*.69+grain.r*.46);
    float fade=1.-smoothstep(6.,38.,dist);
    col-=vec3(.138,.12,.094)*fade*clean*(.46+joints);
    rough=mix(rough,.64,fade*clean);
  }
  float clear = sunlight(p, vec3(0.,1.,0.));
  vec3 up=vec3(0.,1.,0.);
  vec3 dir=normalize(ray);
  float sparkle=smoothstep(.90,1.,grain.b);
  float gloss=pow(max(0.,dot(reflect(dir,up),sunward)),10.+rough*40.);
  vec3 albedo=toLinear(clamp(col,0.,1.));
  float open=openness(p,vec3(0.));
  #if !defined(CLEAR_GROUND)
    // Wind-packed relief. A shallow slope against the low sun separates the
    // white field into soft lit and shaded folds instead of one flat sheet.
    vec2 fold=p.xz*.33;
    float here=noise(fold)*.62+noise(fold*2.7)*.26+noise(fold*8.1)*.12*mask;
    vec2 aim=normalize(sunward.xz)*.34;
    float there=noise(fold+aim)*.62+noise((fold+aim)*2.7)*.26+noise((fold+aim)*8.1)*.12*mask;
    float relief=(here-there)*(1.-smoothstep(60.,220.,dist));
    vec3 light=skyFill(up)*open*(1.+relief*.10)+KEY*clear*max(.04,sunward.y+relief*.62);
    // Light travels through the upper millimetres and leaves slightly blue
    // in the shade.
    albedo*=mix(vec3(.93,.965,1.),vec3(1.),clear);
  #else
    vec3 light=skyFill(up)*open+KEY*clear*sunward.y;
  #endif
  #ifdef MOONLIGHT
  // Dark-adapted sight favours green and blue, so turf stays readable
  // in moonlight instead of closing up to brown-black.
  albedo*=mix(vec3(1.),vec3(1.36,1.72,1.95),lawn);
  vec3 toward;
  vec3 local=lampEnergy(p,up,toward);
  light+=local;
  vec3 radiance=albedo*light;
  // Rough, mostly dry stone keeps a narrow reflection at grazing angles.
  float sheen=pow(max(0.,dot(reflect(dir,up),toward)),18.+rough*31.);
  radiance+=local*(.006+.055*sheen)*(.51+.69*grain.b)*(1.-.75*lawn);
  radiance+=KEY*gloss*clear*(.10+.12*grain.r)*(1.-.8*lawn);
  #else
  vec3 radiance=albedo*light;
  float grazing=pow(1.-max(0.,-dir.y),5.);
  #ifdef CLEAR_GROUND
    radiance+=KEY*clear*gloss*mask*(.10-.06*rough)*(1.-.8*lawn);
    radiance+=skyGradient(vec3(dir.x,.12,dir.z))*grazing*.055*(1.-lawn)*(1.-rough*.6);
  #else
    // Single crystals wink at grazing angles towards the sun.
    float wink=step(.985,hash(floor(p.xz*41.)+floor(dir.xz*37.)));
    radiance+=KEY*clear*mask*(sparkle*.05+wink*.55*(1.-smoothstep(3.,16.,dist))*(.25+gloss));
    radiance+=KEY*clear*gloss*.05;
  #endif
  #endif
  float edge=smoothstep(680.,1570.,max(abs(p.x),abs(p.z)));
  gl_FragColor=vec4(display(mix(atmosphere(radiance,ray),airRadiance(dir),edge)),1.);
}
