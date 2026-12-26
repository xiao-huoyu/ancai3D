import * as THREE from 'three'
import mark from '../data/guide-mark.json'

// A project-wide visual identifier, identical for every visitor. No clocks,
// device IDs, storage or requests. The detection program stays off the site.
// Created once above the replaceable weather scene and disposed with the scene.
export function addGuideMark(scene: THREE.Scene) {
  const pixels = new Uint8Array(32 * 32)
  for (let i = 0; i < pixels.length; i++) {
    pixels[i] = (parseInt(mark.mask[i >> 2], 16) & (8 >> (i & 3))) ? 255 : 0
  }
  const pattern = new THREE.DataTexture(pixels, 32, 32, THREE.RedFormat)
  pattern.needsUpdate = true
  const triangle = new THREE.BufferGeometry()
  triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0], 3))
  const last = new THREE.Group()
  last.name = mark.id
  last.renderOrder = 100000
  // One display-code step on either side of the original colour. Separate
  // additive/subtractive lobes avoid raising black or tinting the image. No
  // framebuffer copy, second scene render, extra frame loop or depth writes.
  for (const positive of [true, false]) {
    const mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending,
      blendEquation: positive ? THREE.AddEquation : THREE.ReverseSubtractEquation,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { pattern: { value: pattern }, side: { value: positive ? 1 : 0 } },
      vertexShader: 'in vec3 position; void main(){ gl_Position = vec4(position, 1.0); }',
      fragmentShader: `
        precision highp float;
        precision highp int;
        uniform sampler2D pattern;
        uniform float side;
        out vec4 frag;
        void main(){
          ivec2 cell = (ivec2(gl_FragCoord.xy) / ${mark.block}) & ivec2(31);
          float on = 1.0 - abs(texelFetch(pattern, cell, 0).r - side);
          frag = vec4(vec3(on / 255.0), 0.0);
        }`,
    })
    const pass = new THREE.Mesh(triangle, mat)
    pass.frustumCulled = false
    pass.raycast = () => {}
    last.add(pass)
  }
  // Layer 0 only. The three shadow cameras use layers 1, 2 and 3.
  scene.add(last)
}
