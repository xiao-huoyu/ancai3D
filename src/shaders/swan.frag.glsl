varying vec3 pigment;
varying vec3 p;
varying vec3 facing;
varying vec4 plume;
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  vec3 ray=p-cameraPosition;
  #ifdef MIRROR
    if(p.y<=WATER_Y+.001)discard;
    ray.y=p.y+cameraPosition.y-2.*WATER_Y;
  #endif
  vec3 dir=normalize(ray);
  vec3 n=normalize(facing);
  if(dot(n,dir)>0.)n=-n;
  float dist=length(ray);
  vec3 c=toLinear(pigment);
  float close=1.-smoothstep(5.,26.,dist);
  bool bare=plume.z>1.5 && pigment.r>1.4*pigment.g;
  if(plume.z<1.5 && close>0.) {
    // Overlapping contour feathers: paler worn edges, a dark root and fine
    // barbs. Rows are offset so the scales interlock.
    vec2 q=plume.xy*(plume.z<.5?vec2(19.,26.):vec2(26.,15.));
    q.x+=.5*mod(floor(q.y),2.);
    vec2 f=fract(q)-vec2(.5,.5);
    float scale=length(vec2(f.x+.18,f.y*1.05));
    float edge=smoothstep(.34,.47,scale)*(1.-smoothstep(.50,.60,scale));
    float barb=noise(plume.xy*vec2(34.,88.)+plume.w*31.);
    float near=1.-smoothstep(2.,9.,dist);
    c*=1.+close*(.80*edge-.20)+near*.34*(barb-.5);
    n=normalize(n+near*.17*vec3(f.x,.35-scale,f.y));
  }
  float cosine=max(0.,dot(n,sunward));
  // The bird is not in the cached shadow map; it receives shade from the
  // bridge and trees and hides its own underside.
  float shadow=sunlight(p+vec3(0.,.12,0.),vec3(0.,1.,0.));
  float hidden=mix(.55,1.,smoothstep(-.02,.24,p.y+1.58));
  vec3 light=skyFill(n)*hidden*openness(p,vec3(0.))+KEY*shadow*cosine;
  #ifdef MOONLIGHT
    light+=lampEnergy(p,n);
  #endif
  vec3 color=c*light;
  // Oiled black feathers mirror a broad piece of sky. This sheen, not the
  // pigment, draws the shape of a black bird against dark water.
  vec3 r=reflect(dir,n);
  float grazing=pow(1.-max(0.,-dot(n,dir)),4.);
  float satin=bare?.045:.030;
  color+=skyGradient(vec3(r.x,abs(r.y)+.05,r.z))*(satin+grazing*.16)*hidden*smoothstep(-.5,.4,r.y);
  color+=KEY*shadow*(bare?.16:.055)*pow(max(0.,dot(r,sunward)),bare?34.:11.);
  gl_FragColor=vec4(display(atmosphere(color,ray)),1.);
}
