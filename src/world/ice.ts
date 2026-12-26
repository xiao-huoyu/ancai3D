import * as THREE from 'three'
import type { Daylight } from './daylight'
import { island, islandRim, waterOpening, waterY } from '../data/minghu'
import { createHorizon } from './horizon'
import { snowFree } from '../data/scenery'
import { mobileAssets } from '../engine/renderer'
import { lake } from '../data/campus'
import { bounds, contains, edgeDistance, type Polygon } from '../data/geometry'
import fragmentShader from '../shaders/ice.frag.glsl?raw'

const shore = new THREE.Path(waterOpening(lake).map(([x, z]) => new THREE.Vector2(x, -z)))
const area = bounds(lake)

// Distance from open water to the nearest edge, 16 m = 1. One small texture
// drives the colour of the shallows and calms the ripples beside the banks.
function shoreField() {
  const cell = 0.8, pad = 2
  const ring = waterOpening(lake), b = bounds(lake)
  const area = new THREE.Vector4(b.minX - pad, b.minZ - pad, b.maxX - b.minX + pad * 2, b.maxZ - b.minZ + pad * 2)
  const w = Math.ceil(area.z / cell), h = Math.ceil(area.w / cell)
  const data = new Uint8Array(w * h)
  const wet = (poly: Polygon, x: number, z: number) => contains(poly, x, z)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = area.x + (i + 0.5) * area.z / w, z = area.y + (j + 0.5) * area.w / h
    if (!wet(ring, x, z)) continue
    let d = edgeDistance(ring, x, z)
    if (Math.hypot(x - island.x, z - island.z) < 40) d = wet(islandRim, x, z) ? 0 : Math.min(d, edgeDistance(islandRim, x, z))
    data[j * w + i] = Math.min(255, d / 16 * 255)
  }
  const map = new THREE.DataTexture(data, w, h, THREE.RedFormat)
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.unpackAlignment = 1
  map.needsUpdate = true
  return { map, area }
}

export function snowyTerrain() {
  const ground = new THREE.Shape([
    new THREE.Vector2(-2000, -2000),
    new THREE.Vector2(2000, -2000),
    new THREE.Vector2(2000, 2000),
    new THREE.Vector2(-2000, 2000),
  ])
  ground.holes.push(shore)
  return new THREE.ShapeGeometry(ground).rotateX(-Math.PI / 2)
}

// Reuse the real facade buffers, with an index of just the triangles near the lake.
// The opaque terrain hides their mirrored copies everywhere except inside the OSM shore.
// This avoids a second scene render and keeps the snow and streetlights single-pass.
function reflectMesh(source: THREE.Mesh, reflections: THREE.Group, light: Daylight) {
  if (source.material !== light.material) return
  const origin = source.geometry
  const positions = origin.getAttribute('position')
  const indices: number[] = []
  // Mobile mirrors retain the bridge, coping, lamp panes, island canopy
  // and other substantial surfaces. Sub-pixel pickets, buds, screws and
  // individual chain links still render above the water in the main pass.
  // Facades, unlike the waterfront, are tens to hundreds of metres
  // behind the water. Their distant reflection needs the main window,
  // parapet and wall surfaces, not individual mullions or trim.
  const mobile = mobileAssets()
  const threshold = origin.name.startsWith('Minghu/') ? .064 : 6.4
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  for (let i = 0; i < positions.count; i += 3) {
    const x = positions.getX(i),
      z = positions.getZ(i)
    if (mobile) {
      a.fromBufferAttribute(positions, i)
      b.fromBufferAttribute(positions, i + 1).sub(a)
      c.fromBufferAttribute(positions, i + 2).sub(a)
      if (b.cross(c).lengthSq() < threshold ** 2) continue
    }
    if (x > area.minX - 108 && x < area.maxX + 108 && z > area.minZ - 154 && z < area.maxZ + 127) {
      indices.push(i, i + 1, i + 2)
    }
  }
  if (!indices.length) return
  const g = new THREE.BufferGeometry()
  for (const [name, attr] of Object.entries(origin.attributes)) g.setAttribute(name, attr)
  g.setIndex(indices)
  reflections.add(new THREE.Mesh(g, light.mirror))
}

export function addIce(
  scene: THREE.Scene,
  reflections: THREE.Group,
  facades: THREE.Group,
  texture: THREE.Texture,
  light: Daylight,
  swans?: { wakes?: { map: { value: THREE.Texture | null }; enabled: { value: boolean } }; contacts: THREE.Vector4[] },
) {
  for (const obj of facades.children) if (obj instanceof THREE.Mesh) reflectMesh(obj, reflections, light)
  reflections.scale.y = -1
  reflections.position.y = 2 * waterY
  // Draw the mirrored campus and the mirrored sky first, then the lake over
  // them, then everything above water. Desktop water reads the canvas at that
  // moment, when it holds nothing but the reflected world, so a rippled
  // reflection can never pick up a railing or a deck in the foreground.
  reflections.renderOrder = -4
  const dome = new THREE.Group()
  dome.renderOrder = -3
  const below = createHorizon(light, true)
  dome.add(below)
  // Ice and phones blend over the mirrored scene without a canvas copy.
  const ripple = snowFree && !mobileAssets()
  const screen = { value: null as THREE.FramebufferTexture | null }
  const size = new THREE.Vector2()
  const field = shoreField()
  const ice = new THREE.Mesh(
    new THREE.ShapeGeometry(new THREE.Shape(shore.getPoints())).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      defines: { SWANS: swans?.contacts.length ?? 0, ...(ripple ? { WATER_RIPPLES: 1 } : {}) },
      uniforms: {
        ...light.uniforms, roughnessMap: { value: texture }, mirror: { value: 0 },
        surfaceImage: screen, surfaceSize: { value: size },
        shoreMap: { value: field.map }, shoreArea: { value: field.area },
        wakeMap: swans?.wakes?.map ?? { value: null }, wakeEnabled: swans?.wakes?.enabled ?? { value: false },
        swans: { value: swans?.contacts ?? [] },
      },
      // Stay in the opaque list, where the draw order above applies.
      transparent: false,
      blending: ripple ? THREE.NormalBlending : THREE.CustomBlending,
      vertexShader: `
      varying vec3 p;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
      fragmentShader: light.shader + fragmentShader,
    }),
  )
  ice.onBeforeRender = (renderer) => {
    if (!reflections.visible || renderer.getRenderTarget()) {
      size.set(0, 0)
      return
    }
    renderer.getDrawingBufferSize(size)
    if (!ripple) return
    const stored = screen.value?.image
    if (!stored || stored.width !== size.x || stored.height !== size.y) {
      screen.value?.dispose()
      screen.value = new THREE.FramebufferTexture(size.x, size.y)
      // The campus canvas is RGB (alpha:false). Copying it into RGBA is
      // invalid on WebGL2 / ANGLE, including hardware Chrome on Windows.
      screen.value.format = renderer.getContext().getContextAttributes()?.alpha ? THREE.RGBAFormat : THREE.RGBFormat
      screen.value.internalFormat = screen.value.format === THREE.RGBFormat ? 'RGB8' : 'RGBA8'
      screen.value.magFilter = screen.value.minFilter = THREE.LinearFilter
    }
    renderer.copyFramebufferToTexture(screen.value!)
  }
  ice.position.y = waterY
  ice.renderOrder = -2
  scene.add(reflections, dome, ice)
  return (camera: THREE.Camera, over: boolean) => {
    const { x, z } = camera.position
    const nearby =
      !over && x > area.minX - 64 && x < area.maxX + 64 && z > area.minZ - 64 && z < area.maxZ + 64
    const mix = nearby
      ? (1 - THREE.MathUtils.smoothstep(edgeDistance(lake, x, z), 26, 62)) *
      (1 - THREE.MathUtils.smoothstep(camera.position.y, 55, 80))
      : 0
    reflections.visible = dome.visible = mix > 0
    below.position.copy(camera.position)
    ice.material.uniforms.mirror.value = mix
    return mix > 0
  }
}
