import * as THREE from 'three'
import type { Daylight } from './daylight'
import fragmentShader from '../shaders/sky.frag.glsl?raw'

/** The visible dome, or its mirrored lower half for the lake to reflect. */
export function createHorizon(light: Daylight, belowWater = false) {
  const sky = new THREE.Mesh(
    belowWater
      ? new THREE.SphereGeometry(2300, 44, 15, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
      : new THREE.SphereGeometry(2300, 44, 30),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      defines: belowWater ? { BELOW_WATER: 1 } : {},
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        // Keep the sky behind terrain even when the flight camera is miles away.
        vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position=clip.xyww;
      }`,
      uniforms: light.uniforms,
      fragmentShader: light.shader + fragmentShader,
    }),
  )
  sky.renderOrder = 2
  return sky
}
