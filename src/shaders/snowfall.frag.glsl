#ifdef NIGHT
  varying vec3 flakeLight;
#endif
varying float alpha;
varying vec2 plate;
varying float shape;
#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  float opacity=alpha;
  #ifndef CRYSTAL
    vec2 h=abs(plate);
    float a=max(h.x,dot(h,vec2(.5,.866)));
    float b=max(h.y,dot(h,vec2(.866,.5)));
    float edge=max(a,b*(1.06+.54*shape));
    float aa=clamp(.45*fwidth(edge),.065,.37);
    opacity*=1.-smoothstep(.80-aa,.80+aa,edge);
  #endif
  #ifdef NIGHT
    vec3 tint=min(vec3(.941,.938,.926),flakeLight*(.84+.195*shape));
  #else
    vec3 tint=mix(vec3(.836,.917,1.),vec3(1.,.986,.962),shape);
  #endif
  gl_FragColor=vec4(tint,opacity);
}
