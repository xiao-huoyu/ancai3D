uniform sampler2D lampMap;

// The only atlas lookup for nearby luminaires. Decode a first angular
// moment, then reorient it for a receiver above ground. Return irradiance
// in linear units so a pair of overlapping beams doesn't clip to white.
vec3 lampEnergy(vec3 p,vec3 normal,out vec3 toward) {
  vec2 uv=vec2(.5+p.x/1024.,1.-(p.z+670.)/1280.);
  vec4 tap=texture2D(lampMap,uv);
  vec3 moment=tap.gba/max(.004,tap.r);
  float height=max(.45,moment.z*20.);
  vec2 aim=moment.xy*2.-1.;
  float rise=sqrt(max(.082,1.-dot(aim,aim)));
  vec3 delta=vec3(aim.x,rise*(1.-p.y/height),aim.y);
  float d2=max(.002,dot(delta,delta));
  toward=delta*inversesqrt(d2);
  float facing=max(0.,dot(normal,toward));
  // Opal diffusers have some stray upward light, cut off by their covers.
  float cutoff=1.-smoothstep(height*.77,height+max(.34,.28*height),p.y);
  // A little light reaches the undersides of leaves beside the housing.
  // Avoid a hard horizontal cut through a canopy just above the shade.
  float spill=.12*max(0.,-normal.y)*(1.-smoothstep(height,1.72*height,p.y));
  float angular=min(1.48,facing/rise)*min(1.62,1./d2);
  float power=2.5*tap.r*tap.r*(cutoff*(.19+.81*angular)+spill);
  // Lower garden lights are warmer than the high road and field fittings.
  vec3 tint=mix(vec3(1.,.61,.319),vec3(1.,.811,.621),smoothstep(2.1,7.7,height));
  vec3 energy=mix(tint,vec3(.845,.908,1.),smoothstep(9.,15.,height))*power;
  // 21 existing ground uplights stand at the west gate (v=4.32). The
  // down-light atlas can't represent their upward beams on the inscription.
  if(abs(p.z-44.8)<13.7 && abs(p.x+317.)<2.4 && p.y>1.) {
    float u=p.z-44.8;
    float v=-317.-p.x;
    float face=1.53*(u/12.)*(u/12.)-.96;
    float radius=mix(.32,1.65,smoothstep(.45,7.2,p.y));
    float offset=abs(v-face);
    float overlap=abs(u-1.24*round(u/1.24));
    vec3 toLight=vec3(v-4.32,.462-p.y,0.);
    float beam=exp(-.67*(offset*offset+overlap*overlap)/(radius*radius));
    beam*=smoothstep(1.,5.1,p.y)*(1.-smoothstep(11.4,13.6,abs(u)));
    beam*=max(0.,dot(normal,normalize(toLight)))*min(1.1,73./dot(toLight,toLight));
    energy+=vec3(.907,.718,.493)*beam;
  }
  return energy;
}
vec3 lampEnergy(vec3 p,vec3 normal) {
  vec3 toward;
  return lampEnergy(p,normal,toward);
}
