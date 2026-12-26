uniform sampler2D sprays;
#ifdef ALPHA_TO_COVERAGE
  float leafCoverage = 1.;
#endif
vec3 spray(vec3 info) {
  // Sheltered side leaves share the clipped hedge's opacity and atlas cell.
  float k = info.x>15.5 ? 6. : min(5., floor(info.x+.5)-8.);
  vec2 tile = vec2(mod(k,2.),3.-floor(k*.5));
  vec4 s = texture2D(sprays, (tile+info.yz*.99+.005)/vec2(2.,4.));
  float cutoff = abs(k-3.)<.1 ? .19 : .34;
  #ifdef ALPHA_TO_COVERAGE
    // Resolve fine branches in the multisample buffer. The single-sample
    // shadow pass and non-MSAA devices retain the same silhouette cutoff.
    float halfWidth = clamp(.55*fwidth(s.a),.06,min(.28,cutoff));
    leafCoverage = smoothstep(cutoff-halfWidth,cutoff+halfWidth,s.a);
    if (leafCoverage<=0.) discard;
  #else
    if (s.a < cutoff) discard;
  #endif
  return s.rgb/max(.01,s.a);
}
