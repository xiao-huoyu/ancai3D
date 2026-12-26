#ifdef CAMPUS_CASTER
  uniform float casterStep;
#endif
attribute vec3 color;
attribute vec3 surface;
varying vec3 pigment;
varying vec3 detail;
varying vec3 p;
varying vec2 coverage;
#ifdef USE_INSTANCING
  attribute vec2 coverageRange;
#endif
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vec4 v = vec4(position, 1.);
  pigment = color;
  #ifdef USE_INSTANCING
    v = instanceMatrix * v;
    coverage = coverageRange;
  #else
    coverage = vec2(0., 1.);
  #endif
  p = v.xyz;
  #ifdef WINDOWS
    detail = vec3(0.,uv);
  #else
    detail = surface * vec3(1., 1./255., 1./255.);
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * v;
  #ifdef CAMPUS_CASTER
    // Round the sun-facing silhouette in world space before the light camera
    // is translated. The rasterizer can otherwise drop a thin twig on a cache move.
    if(casterStep>0.) {
      vec2 orthogonal = (mat3(viewMatrix) * (modelMatrix*v).xyz).xy;
      vec2 snapped = floor(orthogonal/casterStep+.5)*casterStep;
      gl_Position.xy = (snapped + viewMatrix[3].xy) * vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    }
  #endif
  #include <logdepthbuf_vertex>
}
