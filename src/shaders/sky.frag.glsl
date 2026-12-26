varying vec3 ray;
#ifdef MOONLIGHT
// Sparse, unresolved points above the city haze. No lens streaks.
float starlight(vec2 uv) {
  vec2 cell=floor(uv);
  vec2 center=.16+.68*vec2(hash(cell),hash(cell+17.11));
  float pixels=clamp(length(fwidth(uv))*.48,.013,.13);
  vec2 d=(fract(uv)-center)/pixels;
  float magnitude=hash(cell+22.71);
  return exp(-dot(d,d)*2.4)*smoothstep(.935,1.,magnitude)*(.45+.55*hash(cell+5.3));
}

// The moon, a little larger than life so that the limb and the dark seas
// stay readable at campus scale: about 0.93 degrees across.
vec4 moonDisc(vec3 dir,float r) {
  const float radius=.0081;
  float aa=clamp(fwidth(r)*.62,.00003,.0035);
  float disc=1.-smoothstep(radius-aa,radius+aa,r);
  if(disc<=0.)return vec4(0.);
  vec3 tangent=normalize(cross(sunward,vec3(0.,1.,0.)));
  vec2 uv=vec2(dot(dir,tangent),dot(dir,cross(tangent,sunward)))/radius;
  // Broad seas on one side, a paler highland and a few bright rays.
  float seas=smoothstep(.38,.66,.62*noise(uv*1.55+vec2(37.5,12.2))+.27*noise(uv*3.6+4.1)+.11*noise(uv*8.3));
  seas*=smoothstep(1.02,.55,length(uv-vec2(-.16,.17)));
  float grain=.5*noise(uv*7.1+9.)+.5*noise(uv*15.7);
  float limb=sqrt(max(0.,1.-dot(uv,uv)*.86));
  vec3 rock=mix(vec3(.93,.90,.82),vec3(.50,.51,.52),seas*.80);
  return vec4(rock*(.90+.20*(grain-.5)*2.*.5)*mix(.62,1.,limb),disc);
}
#endif

void main(){
  vec3 dir=normalize(ray);
  #ifdef BELOW_WATER
    // The lower half of the dome, seen only through the lake opening: the
    // exact mirror image of the sky at infinity, clouds and moon included.
    vec3 look=vec3(dir.x,-dir.y,dir.z);
  #else
    vec3 look=vec3(dir.x,max(0.,dir.y),dir.z);
  #endif
  float r=distance(look,sunward);
  float y=max(0.,look.y);
  int octaves=mobile?4:5;
  vec4 veil=clouds(look,octaves);
  vec3 sky=skyGradient(look);
  #ifdef MOONLIGHT
    vec2 st=look.xz/(1.+y);
    float dark=smoothstep(.13,.50,y)*(1.-veil.a)*smoothstep(.05,.24,r);
    sky+=vec3(.33,.40,.50)*starlight(st*80.4)*dark;
    vec4 moon=moonDisc(look,r);
    sky=mix(sky,moon.rgb*.98,moon.a);
    sky=mix(sky,veil.rgb,veil.a*(1.-.55*moon.a));
    // A tight aureole in thin air. It fades within three moon widths.
    float ring=max(0.,r-.0081);
    sky+=(vec3(.050,.055,.062)*exp(-ring*150.)+vec3(.0105,.0125,.0165)*exp(-ring*19.))*(1.-moon.a);
  #elif defined(CLEAR_GROUND)
    sky=mix(sky,veil.rgb,veil.a);
    sky+=vec3(.62,.47,.27)*exp(-r*11.)+vec3(1.4,1.18,.80)*exp(-r*52.);
    sky+=beams(look,31.);
    sky=mix(sky,vec3(7.,6.3,4.9),1.-smoothstep(.0100,.0132,r));
  #else
    sky=mix(sky,veil.rgb,veil.a);
    // The low sun burns softly through the layer without a hard disc.
    sky+=vec3(.36,.265,.165)*exp(-r*7.4)+vec3(.95,.80,.58)*exp(-r*34.);
    sky+=beams(look,31.);
    sky=mix(sky,vec3(2.6,2.35,1.95),(1.-smoothstep(.011,.021,r))*.85);
  #endif
  gl_FragColor=vec4(display(sky),1.);
}
