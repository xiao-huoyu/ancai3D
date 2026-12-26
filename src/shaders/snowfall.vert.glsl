#ifdef NIGHT
  uniform sampler2D lampMap;
  varying vec3 flakeLight;
#endif
uniform float flakeClock;
uniform float pixels;
uniform float wind;
uniform float strength;
uniform float nearFade;
uniform float mobileSnow;
attribute vec4 seed;
varying float alpha;
varying vec2 plate;
varying float shape;
#include <common>
#include <logdepthbuf_pars_vertex>
mat2 spin(float a) {
  float c=cos(a),s=sin(a);
  return mat2(c,s,-s,c);
}
void main() {
  float id=seed.w, t=flakeClock;
  float type=fract(id*16.158);
  float phase=6.28318*seed.z;
  #ifdef CRYSTAL
    vec3 cell=mix(vec3(6.6,5.8,6.6),vec3(5.6,4.9,5.6),mobileSnow);
  #else
    vec3 cell=vec3(42.,16.,42.);
  #endif
  vec3 p=seed.xyz*cell;
  p.y-=(.49+.67*id+.15*seed.x)*t+.075*cos(phase+t*1.56);
  p.x+=wind*(.19+.17*seed.y)*t+.212*sin(phase+t*(.81+seed.x));
  p.z+=.244*cos(phase+t*(.57+type))+.063*sin(t*1.9+19.*seed.x);
  // World-space wrapping, faded before the seam. No particles fixed to the lens.
  vec3 rel=mod(p-cameraPosition+.5*cell,cell)-.5*cell;
  p=rel+cameraPosition;
  #ifdef NIGHT
    // Evaluate the same lamp field once per vertex. Each flake changes
    // exposure as it crosses a beam, including just below the lamp shade.
    vec4 tap=texture2D(lampMap,vec2(.5+p.x/1024.,1.-(p.z+670.)/1280.));
    float h=max(.45,tap.a*20./max(.004,tap.r));
    float gain=tap.r*(1.-smoothstep(.89*h,1.21*h,p.y));
    flakeLight=vec3(.262,.298,.362)+vec3(1.02,.84,.62)*gain;
  #endif
  vec4 eye=viewMatrix*vec4(p,1.);
  float d=max(.1,-eye.z), dist=length(rel);
  float roll=seed.x*75.+t*(.31+type*1.17)*(seed.y>.5?1.:-1.);
  float phase2=phase+t*(.62+.58*seed.y);
  float projected=max(1.,.5*pixels*projectionMatrix[1][1]);
  shape=type;
  plate=position.xy;
  #ifdef CRYSTAL
    // From tiny irregular plates to long-branched dendrites.
    vec2 v=position.xy;
    float radius=length(v);
    if(position.z>.5) {
      float root=position.z<1.5?.303:.581;
      float limb=position.z<1.5?smoothstep(.10,.48,type):smoothstep(.33,.76,type);
      v*=mix(root/max(.001,radius),1.,limb);
    }
    v*=1.+.081*sin(dot(v,vec2(6.71,5.87))+phase)*radius;
    vec3 offset=vec3(spin(roll)*v,.052*radius*radius*sin(seed.x*170.));
    offset.yz=spin(phase2+.64*sin(phase2*1.34))*offset.yz;
    offset.xz=spin(seed.x*8.+.73*cos(phase2))*offset.xz;
    float size=(.011+.033*seed.y*seed.y+.014*type)*mix(1.,1.13,mobileSnow);
    eye.xyz+=mat3(viewMatrix)*offset*min(size, d*max(.045,27./projected));
    vec3 edge=1.-smoothstep(vec3(.37),vec3(.5),abs(rel)/cell);
    alpha=(.69+.31*seed.y)*(.86+.14*cos(phase2))*edge.x*edge.y*edge.z;
    alpha*=smoothstep(nearFade,nearFade+.43,d);
  #else
    // Small plates taper to a sub-pixel, six-pointed silhouette. Fade the
    // background population into the detailed near volume.
    float size=max(.95*d/projected,.009+.018*seed.y*seed.y);
    vec2 v=position.xy*vec2(1.,.38+.62*abs(cos(phase2)));
    eye.xy+=spin(roll)*v*size;
    alpha=(.56+.34*id)*(1.-smoothstep(14.,21.,dist))*smoothstep(1.6,3.2,d);
    alpha*=1.-smoothstep(6.,8.,abs(rel.y));
  #endif
  alpha*=strength*smoothstep(.015,.29,p.y);
  gl_Position=projectionMatrix*eye;
  #include <logdepthbuf_vertex>
}
