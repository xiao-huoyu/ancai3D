attribute vec3 color;
attribute vec4 trait; // part, along, feather u, feather v
attribute vec4 site;  // x, y, z, heading
attribute vec4 pose;  // size, neck, look, dip
attribute vec4 tilt;  // roll, pitch, standing, seed
varying vec3 pigment;
varying vec3 p;
varying vec3 facing;
varying vec4 plume;
#include <common>
#include <logdepthbuf_pars_vertex>

vec3 bezier(vec3 a,vec3 b,vec3 c,vec3 d,float t) {
  float s=1.-t;
  return a*s*s*s+b*(3.*s*s*t)+c*(3.*s*t*t)+d*(t*t*t);
}
vec3 tangent(vec3 a,vec3 b,vec3 c,vec3 d,float t) {
  float s=1.-t;
  return (b-a)*(3.*s*s)+(c-b)*(6.*s*t)+(d-c)*(3.*t*t);
}
vec3 yaw(vec3 v,float a) { float c=cos(a),s=sin(a); return vec3(c*v.x+s*v.z,v.y,c*v.z-s*v.x); }
vec3 pitch(vec3 v,float a) { float c=cos(a),s=sin(a); return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z); }
vec3 roll(vec3 v,float a) { float c=cos(a),s=sin(a); return vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z); }

void main() {
  vec3 v=position,n=normal;
  float part=trait.x;
  float raise=pose.y,look=pose.z,dip=pose.w;
  // The S curve: out of the breast, back over the shoulders, forward to the head.
  vec3 A=vec3(0.,.092,.232);
  vec3 B=mix(vec3(0.,.170,.610),vec3(0.,.235,.505),raise);
  vec3 C=mix(vec3(0.,.480,.010),vec3(0.,.640,.115),raise);
  vec3 D=mix(vec3(0.,.625,.330),vec3(0.,.775,.310),raise);
  // Lower the bill to the water without pushing it below.
  B=mix(B,vec3(0.,.440,.470),dip);
  C=mix(C,vec3(0.,.520,.800),dip);
  D=mix(D,vec3(0.,.140,.700),dip);
  // Head turns start low in the neck, so the curve twists as a whole.
  C.x+=sin(look)*.035;
  vec3 swing=D-A;
  D=A+yaw(swing,look*.38);
  if(part>.5 && part<1.5) {
    float t=trait.y;
    vec3 axis=normalize(tangent(A,B,C,D,t));
    vec3 right=normalize(cross(vec3(0.,1.,0.),vec3(sin(look*.4*t),0.,1.)));
    vec3 up=normalize(cross(axis,right));
    right=cross(up,axis);
    v=bezier(A,B,C,D,t)+right*position.x+up*position.y;
    n=normalize(right*normal.x+up*normal.y);
  } else if(part>1.5 && part<2.5) {
    float nod=mix(.10,1.02,dip)+.03*sin(tilt.w*40.);
    v=D+yaw(pitch(position,nod),look);
    n=yaw(pitch(normal,nod),look);
  } else if(part>2.5) {
    // Legs exist only for the birds that stand on the ice.
    v*=tilt.z;
  }
  #ifdef ON_ICE
    // A resting bird settles: the keel spreads flat over the ice.
    if(part<.5 && tilt.z<.5) {
      float press=smoothstep(-.02,-.052,v.y);
      v.xz*=1.+.10*smoothstep(.09,-.03,v.y);
      v.y=max(v.y,-.052);
      n=normalize(mix(n,vec3(0.,-1.,0.),press*.8));
    }
  #endif
  if(part<2.5) {
    v=roll(pitch(v,tilt.y),tilt.x);
    n=roll(pitch(n,tilt.y),tilt.x);
  }
  v=yaw(v*pose.x,site.w)+site.xyz;
  p=v;
  facing=yaw(n,site.w);
  pigment=color;
  plume=vec4(trait.zw,part,tilt.w);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
  #include <logdepthbuf_vertex>
}
