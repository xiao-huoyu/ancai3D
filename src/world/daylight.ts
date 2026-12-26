import * as THREE from 'three'
import { waterY } from '../data/minghu'
import { mobileAssets } from '../engine/renderer'
import { night, snowFree } from '../data/scenery'
import { nightLights } from './nocturne'
import { skyline } from './reflections'
import type { Prop } from './layout'
import { createSprays } from './sprays'
import cutout from '../shaders/spray.glsl?raw'
import illumination from '../shaders/daylight.glsl?raw'
import lamps from '../shaders/lamps.glsl?raw'
import vertexShader from '../shaders/surface.vert.glsl?raw'
import surface from '../shaders/surface.frag.glsl?raw'
import noise from '../shaders/noise.glsl?raw'

// ENU axes: west is -X and south is +Z. A clear winter afternoon, about
// 22 degrees above the horizon. All specular highlights use the same vector.
export const sunward = (night ? new THREE.Vector3(.212, .284, -1) : new THREE.Vector3(-.8, .405, .6)).normalize()
// Air at the horizon, as it appears on screen. The fog of standard materials
// (characters, cats) reads the same colour from `hazeColor`.
const skyHaze = () => night ? new THREE.Vector3(.152, .168, .200)
  : snowFree ? new THREE.Vector3(.800, .868, .932) : new THREE.Vector3(.842, .850, .872)
export const hazeColor = () => new THREE.Color().setRGB(...skyHaze().toArray(), THREE.SRGBColorSpace)

function lightMap(width: number, height: number, layer = 1) {
  const camera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 1, 1801)
  if (width < 200) {
    camera.near = 759
    camera.far = 1041
    camera.updateProjectionMatrix()
  }
  camera.layers.set(layer)
  const depth = new THREE.DepthTexture(1, 1)
  depth.compareFunction = THREE.LessEqualCompare
  depth.minFilter = depth.magFilter = THREE.LinearFilter
  const target = new THREE.WebGLRenderTarget(1, 1, { format: THREE.RedFormat, depthTexture: depth })
  const projection = new THREE.Matrix4()
  const anchor = new THREE.Vector3()
  let valid = false
  return {
    target,
    width,
    depth,
    projection,
    anchor,
    invalidate() {
      valid = false
    },
    get valid() {
      return valid
    },
    aim(center: THREE.Vector3, pixels: number) {
      // Snap to the light's texel grid so shadows stay still as the viewer moves.
      target.setSize(pixels, Math.round((pixels * height) / width))
      anchor.copy(center)
      camera.position.copy(sunward).multiplyScalar(900).add(center)
      camera.lookAt(center)
      camera.updateMatrixWorld()
      const view = camera.matrixWorldInverse.elements
      const step = width / pixels
      for (const i of [12, 13]) view[i] = Math.round(view[i] / step) * step
      camera.matrixWorld.copy(camera.matrixWorldInverse).invert()
      camera.position.setFromMatrixPosition(camera.matrixWorld)
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      valid = true
      return camera
    },
  }
}

// Both shadow indices reuse the visible vertex buffers. The near map can
// resolve much finer trim. Classify faces in the light's plane, not by
// camera distance, so a cache recenter never changes their silhouette.
function shadowIndices(source: THREE.BufferGeometry, mobile: boolean) {
  const geometry = new THREE.BufferGeometry()
  const positions = source.getAttribute('position')
  const vertices: number[] = []
  const fine: number[] = []
  const nearby: number[] = []
  const localCutoff = 1.7 * (108 / 1152) ** 2
  // The 2048-wide map covers the same area as the 3072-wide map.
  // Compact phones use the two-texel silhouettes as a separately packed batch.
  const cutoff = 0.23
  const mobileCutoff = mobile ? 4 * (1536 / 2048) ** 2 : cutoff * (3072 / 2048) ** 2
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3()
  for (let i = 0; i < positions.count; i += 3) {
    a.fromBufferAttribute(positions, i)
    b.fromBufferAttribute(positions, i + 1).sub(a)
    c.fromBufferAttribute(positions, i + 2).sub(a)
    const area = Math.abs(b.cross(c).dot(sunward))
    if (area > mobileCutoff) vertices.push(i, i + 1, i + 2)
    else if (area > cutoff) fine.push(i, i + 1, i + 2)
    else if (mobile && area > localCutoff) nearby.push(i, i + 1, i + 2)
  }
  geometry.setAttribute('position', positions)
  geometry.setAttribute('surface', source.getAttribute('surface'))
  geometry.setIndex(vertices.concat(fine, nearby))
  return { coarse: geometry, mobileCount: vertices.length, globalCount: vertices.length + fine.length }
}

export function createDaylight(scene: THREE.Scene, renderer: THREE.WebGLRenderer, props: Prop[]) {
  const mobile = mobileAssets()
  const global = lightMap(1536, 768)
  const local = lightMap(108, 72)
  const actor = lightMap(3, 3, 2)
  const actorCenter = new THREE.Vector3()
  const actorDepth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, colorWrite: false })
  const middle = new THREE.Vector3(0, 9, -30)
  const center = new THREE.Vector3()
  const animate = (snowFree || night) && !matchMedia('(prefers-reduced-motion: reduce)').matches
  const start = performance.now()
  const uniforms = {
    twilightClock: { value: 0 },
    lampMap: { value: night ? nightLights(scene, props) : null },
    sprays: { value: createSprays() },
    skyline: { value: skyline(props) },
    sunward: { value: sunward },
    haze: { value: skyHaze() },
    density: { value: 0.0038 },
    farDepth: { value: global.depth },
    nearDepth: { value: local.depth },
    farProjection: { value: global.projection },
    nearProjection: { value: local.projection },
    mobile: { value: false },
    localBlend: { value: new THREE.Vector3() },
    actorEnabled: { value: false },
    actorProjection: { value: actor.projection },
    actorDepth: { value: global.depth },
  }
  const flags = (snowFree ? '#define CLEAR_GROUND 1\n' : '') + (night ? '#define MOONLIGHT 1\n' : '')
  // The tone curve alone, for materials that keep their own lighting.
  const curve = illumination.slice(illumination.indexOf('const float SHOULDER'), illumination.indexOf('// Inverse of the curve above'))
  const shader = flags + noise + '\n' + (night ? lamps : '') + illumination + '\n'
  const gl = renderer.getContext()
  const alphaToCoverage = gl.getParameter(gl.SAMPLES) > 1
  const material = new THREE.ShaderMaterial({
    alphaToCoverage,
    vertexShader,
    fragmentShader: shader + cutout + '\n' + surface,
    uniforms,
    side: THREE.DoubleSide,
  })
  const mirror = new THREE.ShaderMaterial({
    alphaToCoverage,
    vertexShader,
    fragmentShader: shader + cutout + '\n' + surface,
    uniforms,
    side: THREE.DoubleSide,
    defines: { MIRROR: 1, WATER_Y: waterY, ...(snowFree ? { CLEAR_GROUND: 1 } : {}) },
  })
  function dormWindows(windows: THREE.Texture) {
    return new THREE.ShaderMaterial({
      uniforms: { ...uniforms, windows: { value: windows } },
      side: THREE.DoubleSide,
      defines: { WINDOWS: 1 },
      fragmentShader: material.fragmentShader,
      vertexShader,
    })
  }
  const casterStep = { value: 0 }
  const depthPass = new THREE.ShaderMaterial({
    vertexShader,
    defines: { CAMPUS_CASTER: 1 },
    uniforms: { sprays: uniforms.sprays, casterStep },
    fragmentShader:
      cutout +
      `
      varying vec3 detail;
      void main(){
        if (detail.x>7.5 && detail.x<16.5) spray(detail);
        gl_FragColor = vec4(1.);
      }`,
    colorWrite: false,
    side: THREE.DoubleSide,
  })
  // Apply the static shadow to the direct contribution of standard glTF
  // materials. Leave the diffuse skylight intact, including on the winter hat.
  // The lights below carry the same energy as KEY and SKYFILL in the shaders,
  // so a person stands in the light of the wall behind, through one tone curve.
  function receiveSun(mat: THREE.Material) {
    mat.customProgramCacheKey = () => 'actor' + flags
    mat.onBeforeCompile = (program) => {
      if (night) program.uniforms.lampMap = uniforms.lampMap
      program.uniforms.campusDepth = uniforms.nearDepth
      program.uniforms.campusProjection = uniforms.nearProjection
      program.vertexShader =
        'varying vec3 campusPoint;\n' +
        program.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n campusPoint=(modelMatrix*vec4(transformed,1.)).xyz;',
        )
      program.fragmentShader = curve + (night ? lamps : '') +
        `
        varying vec3 campusPoint;
        uniform highp sampler2DShadow campusDepth;
        uniform mat4 campusProjection;
      ` +
        program.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `
        #include <lights_fragment_end>
        vec3 projected=(campusProjection*vec4(campusPoint,1.)).xyz*.5+.5;
        float sunMask=texture(campusDepth,projected);
        reflectedLight.directDiffuse *= sunMask;
        reflectedLight.directSpecular *= sunMask;
        ${night ? 'reflectedLight.indirectDiffuse += diffuseColor.rgb * lampEnergy(campusPoint, inverseTransformDirection(normal,viewMatrix));' : ''}
      `,
        ).replace('#include <colorspace_fragment>', 'gl_FragColor.rgb=display(gl_FragColor.rgb);')
    }
  }
  // Signs, the reed bed and the far crowns on phones use textured Three.js
  // materials. Treat their picture as paint and light it like every wall. The
  // prior hook still selects the sign layer or the covered pixels. `crown` marks
  // foliage and scales it to the modelled leaves nearby; `glow` keeps names
  // legible after dark, well below any lamp.
  function relight(mat: THREE.MeshBasicMaterial, { crown = 0, glow = 0 } = {}) {
    const prior = mat.onBeforeCompile
    mat.fog = false
    mat.customProgramCacheKey = () => 'relit' + crown + '/' + glow + flags + prior.toString()
    mat.onBeforeCompile = (program, gl) => {
      prior.call(mat, program, gl)
      Object.assign(program.uniforms, uniforms)
      program.vertexShader = 'varying vec3 campusPoint;\n' + program.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        campusPoint=transformed;
        #ifdef USE_INSTANCING
          campusPoint=(instanceMatrix*vec4(campusPoint,1.)).xyz;
        #endif
        campusPoint=(modelMatrix*vec4(campusPoint,1.)).xyz;`,
      )
      program.fragmentShader = shader + 'varying vec3 campusPoint;\n' + program.fragmentShader
        .replace('#include <opaque_fragment>', `
          #include <opaque_fragment>
          vec3 sight=campusPoint-cameraPosition;
          ${crown
            ? `// A whole crown or tuft in one picture already holds its own shading.
          vec3 face=vec3(0.,1.,0.);
          vec3 energy=(skyFill(face)*.80+KEY*.50)*${crown.toFixed(2)};`
            : `vec3 face=normalize(cross(dFdx(campusPoint),dFdy(campusPoint)));
          float slope=max(0.,dot(face,sunward));
          vec3 energy=skyFill(face)*openness(campusPoint,face);
          if(slope>.001) energy+=KEY*slope*sunlight(campusPoint,face);`}
          ${night ? `energy+=lampEnergy(campusPoint,face)+vec3(${glow.toFixed(3)});` : ''}
          gl_FragColor.rgb=display(atmosphere(gl_FragColor.rgb*energy,sight));
        `)
        .replace('#include <tonemapping_fragment>', '')
        .replace('#include <colorspace_fragment>', '')
        .replace('#include <fog_fragment>', '')
    }
  }
  const [key, above, below] = night
    ? [[.082, .100, .132], [.0325, .0425, .0630], [.0110, .0115, .0130]]
    : snowFree
      ? [[2.22, 1.84, 1.36], [.330, .418, .556], [.200, .183, .140]]
      : [[1.74, 1.29, .75], [.352, .402, .498], [.255, .262, .285]]
  const linear = ([r, g, b]: number[]) => new THREE.Color(r, g, b)
  const direct = new THREE.DirectionalLight(linear(key), Math.PI)
  direct.position.copy(sunward)
  scene.add(new THREE.HemisphereLight(linear(above), linear(below), Math.PI), direct)
  // Use tight boxes for the long gates, stepped buildings and mirrored
  // geometry. A bounding sphere often covers the entire lake or campus.
  const boxes: { mesh: THREE.Mesh; bounds: THREE.Box3 }[] = []
  const proxies: ({ mesh: THREE.Mesh; detailed: THREE.BufferGeometry } & ReturnType<typeof shadowIndices>)[] = []
  const frustum = new THREE.Frustum()
  const clip = new THREE.Matrix4()
  // Layer 3 is reserved for the phone's 75 cm/texel campus map. Merge
  // immovable silhouettes into one upload instead of drawing entire groups
  // separately. Leave the main view, reflections and local map on their
  // original layers. Geometry is shared by all visits until the next rebuild.
  function compactArchitecture() {
    const a = new THREE.Vector3()
    const xyz: number[] = [], uv: number[] = []
    for (const { mesh, coarse, mobileCount } of proxies) {
      const p = coarse.getAttribute('position'), s = coarse.getAttribute('surface')
      const indices = coarse.index!.array
      for (let i = 0; i < mobileCount; i++) {
        const k = indices[i]
        a.fromBufferAttribute(p, k).applyMatrix4(mesh.matrixWorld)
        xyz.push(a.x, a.y, a.z)
        uv.push(s.getX(k), s.getY(k), s.getZ(k))
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
    geo.setAttribute('surface', new THREE.Uint8BufferAttribute(uv, 3))
    const mesh = new THREE.Mesh(geo, depthPass)
    mesh.name = 'Mobile distant architecture shadows'
    mesh.layers.set(3)
    scene.add(mesh)
  }
  function collect() {
    scene.updateMatrixWorld(true)
    scene.traverse((mesh) => {
      if (
        !(mesh instanceof THREE.Mesh) ||
        mesh instanceof THREE.InstancedMesh ||
        mesh.layers.isEnabled(3) ||
        (mesh.material !== material && mesh.material !== mirror)
      )
        return
      const g = mesh.geometry
      if (mesh.material === material) proxies.push({ mesh, detailed: g, ...shadowIndices(g, mobile) })
      const points = g.getAttribute('position')
      const box = new THREE.Box3()
      if (g.index) {
        const point = new THREE.Vector3()
        for (const i of g.index.array) box.expandByPoint(point.fromBufferAttribute(points, i))
      } else box.setFromBufferAttribute(points)
      boxes.push({ mesh, bounds: box.applyMatrix4(mesh.matrixWorld) })
    })
    if (mobile) compactArchitecture()
  }
  function cull(camera: THREE.Camera, maxDistance = Infinity) {
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const { mesh, bounds } of boxes) {
      mesh.visible = frustum.intersectsBox(bounds) && bounds.distanceToPoint(camera.position) < maxDistance
    }
  }
  function invalidate() {
    global.invalidate()
    local.invalidate()
  }
  type PrepareProps = (camera: THREE.Camera, low: boolean, over: boolean, origin?: THREE.Vector3) => void
  function update(
    camera: THREE.Camera,
    low: boolean,
    over: boolean,
    density: number,
    prepare: PrepareProps,
    walker?: THREE.Vector3,
  ) {
    if (low !== uniforms.mobile.value) invalidate()
    uniforms.mobile.value = low
    uniforms.density.value = density
    const p = camera.position
    const fade = THREE.MathUtils.smoothstep
    const weight = over
      ? 0
      : (1 - fade(p.y, 55, 80)) * (1 - fade(Math.abs(p.x), 460, 500)) * (1 - fade(Math.abs(p.z), 630, 670))
    function bake(map: typeof local, origin: THREE.Vector3, width: number) {
      const view = map.aim(origin, Math.min(width, renderer.capabilities.maxTextureSize))
      const compact = map === global && mobile && low
      const useIndices = !compact && (map === global || (map === local && mobile && low))
      if (map === global) view.layers.set(compact ? 3 : 1)
      if (map !== actor) {
        casterStep.value = map === local ? map.width / map.target.width / 64 : 0
        prepare(view, low, map === global, origin)
        cull(view)
      }
      const saved = renderer.getRenderTarget()
      const clear = renderer.autoClear
      const original = scene.overrideMaterial
      try {
        if (useIndices) {
          for (const item of proxies) {
            const count = map === local ? Infinity : low ? item.mobileCount : item.globalCount
            item.coarse.setDrawRange(0, count)
            item.mesh.geometry = item.coarse
          }
        }
        renderer.autoClear = false
        scene.overrideMaterial = map === actor ? actorDepth : depthPass
        renderer.setRenderTarget(map.target)
        renderer.clearDepth()
        renderer.render(scene, view)
      } finally {
        if (useIndices) for (const item of proxies) item.mesh.geometry = item.detailed
        renderer.setRenderTarget(saved)
        scene.overrideMaterial = original
        renderer.autoClear = clear
      }
    }
    if (!global.valid) bake(global, middle, low ? 2048 : 3072)
    if (weight > 0 && (!local.valid || Math.hypot(p.x - local.anchor.x, p.z - local.anchor.z) > 13)) {
      center.set(p.x, 9, p.z)
      bake(local, center, low ? 1152 : 2304)
    }
    // The blend follows the viewer every frame, independently of the 13 m
    // cache step. Its third component fades the whole near map during flight.
    const blend = uniforms.localBlend.value
    if (weight > 0) blend.set(p.x, 9, p.z).applyMatrix4(local.projection)
    blend.z = weight
    uniforms.nearDepth.value = local.valid ? local.depth : global.depth
    uniforms.actorEnabled.value = !!walker
    if (walker) {
      actorCenter.copy(walker)
      actorCenter.y += 0.93
      bake(actor, actorCenter, low ? 160 : 256)
    }
    uniforms.actorDepth.value = walker ? actor.depth : global.depth
    camera.updateMatrixWorld()
    cull(camera, density > 0 ? 2.05 / density : Infinity)
  }
  return {
    uniforms,
    shader,
    material,
    mirror,
    update,
    invalidate,
    receiveSun,
    relight,
    collect,
    dormWindows,
    time(elapsed?: number) {
      if (animate) uniforms.twilightClock.value = elapsed ?? (performance.now() - start) * .001
    },
    dispose() {
      uniforms.lampMap.value?.dispose()
      for (const item of proxies) item.coarse.dispose()
      global.target.dispose()
      local.target.dispose()
      actor.target.dispose()
      actorDepth.dispose()
      depthPass.dispose()
    },
  }
}

export type Daylight = ReturnType<typeof createDaylight>
