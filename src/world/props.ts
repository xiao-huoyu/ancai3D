import { benchSnow as snow, snowFree } from '../data/scenery'
import * as THREE from 'three'
import { sunward, type Daylight } from './daylight'
import { waterY } from '../data/minghu'
import { mobileAssets } from '../engine/renderer'
import { fieldKey, addFieldAssets } from './field-assets'
import type { Prop, Species } from './layout'
import { habitWidth, specimen } from './specimen'
import { WorldKit, Surface, type Point } from './kit'
import { leafyCluster } from './sprays'
import { buildPine, trunkProfile, rootSnow } from './pine'
import { buildLamp } from './landmarks'
import { randomSeed } from '../engine/random'

const metal = 0x384255
// Bend each segment gradually out of the trunk. Tapered forks support a fine
// lattice of terminal twigs, kept on the distant crowns as well.
function bareTree(k: WorldKit, close: boolean) {
  const rand = randomSeed(33087)
  const stem = (a: Point, b: Point, r: number, tip: number, faces: number) => {
    const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
    const middle = new THREE.Vector3(...a).addScaledVector(axis, 0.5)
    const length = axis.length()
    const rot = new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()),
    )
    k.cylinder(
      middle.x,
      middle.y,
      middle.z,
      tip,
      r,
      length,
      faces,
      0x705646,
      rot.x,
      rot.y,
      rot.z,
      Surface.Bark,
    )
    if (close && Math.abs(axis.y) < 0.82) {
      k.cylinder(
        middle.x,
        middle.y + r * 0.87,
        middle.z,
        tip * 0.66,
        r * 0.71,
        length * 0.94,
        3,
        snow,
        rot.x,
        rot.y,
        rot.z,
      )
    }
  }
  if (!close) {
    // A distant trunk and six silhouette branches, each with a forked spray.
    trunkProfile(k, 5.55, 0.28, 0.093, 0x705646)
    for (let j = 0; j < 6; j++) {
      const angle = j * 2.4,
        x = Math.cos(angle),
        z = Math.sin(angle)
      const y = 2.63 + j * 0.49
      const u = x * (2.36 - 0.139 * j),
        v = z * (2.36 - 0.139 * j)
      k.triangle([0, y - 0.11, 0], [0, y + 0.19, 0], [u, y + 2.26, v], 0x645049, Surface.Bark)
      const perp = angle + 1.24
      const bx = Math.cos(perp) * 1.97,
        bz = Math.sin(perp) * 1.97
      k.quad(
        [u * 0.51 - bx, y + 1.02, v * 0.51 - bz],
        [u * 0.51 + bx, y + 1.02, v * 0.51 + bz],
        [u * 1.14 + bx, y + 4.12, v * 1.14 + bz],
        [u * 1.14 - bx, y + 4.12, v * 1.14 - bz],
        0xffffff,
        Surface.Twigs,
      )
      // Turn the twig card across its supporting branch. Both are double-sided.
      const tx = Math.cos(angle + 0.16),
        tz = Math.sin(angle + 0.16)
      k.quad(
        [u * 0.55 - tx * 2, y + 1.12, v * 0.55 - tz * 2],
        [u * 0.55 + tx * 2, y + 1.12, v * 0.55 + tz * 2],
        [u * 1.22 + tx * 2.81, y + 5.29, v * 1.22 + tz * 2.81],
        [u * 1.22 - tx * 2.81, y + 5.29, v * 1.22 - tz * 2.81],
        0xffffff,
        Surface.Twigs,
      )
    }
    return
  }
  const branch = (start: Point, a: number, r: number, h: number, size: number, level: number) => {
    const u = Math.cos(a),
      v = Math.sin(a)
    const bend = (rand() - 0.5) * 0.53
    const mid: Point = [
      start[0] + u * r * 0.53 + v * bend,
      start[1] + h * (0.28 + rand() * 0.34),
      start[2] + v * r * 0.53 - u * bend,
    ]
    const end: Point = [start[0] + u * r, start[1] + h, start[2] + v * r]
    stem(start, mid, size, 0.69 * size, 5)
    stem(mid, end, size * 0.73, size * 0.39, 4)
    if (level > 0) {
      branch(mid, a + 0.47 + rand() * 0.81, 0.65 + rand() * 0.74, h * 0.61, size * 0.45, level - 1)
      branch(end, a - 0.62 - rand() * 0.89, 0.54 + rand() * 0.84, h * 0.62, size * 0.49, level - 1)
    }
    const arms = 2
    for (let i = 0; i < arms; i++) {
      const yaw = a + i * 1.45 + rand() * 0.73
      const x = Math.cos(yaw),
        z = Math.sin(yaw)
      const span = 1.25 * (0.96 + rand() * 0.44)
      const height = 1.98 * (0.62 + rand() * 0.56)
      const s = i ? mid : end
      const tilt = (rand() - 0.28) * 1.84
      const tip: Point = [s[0] + u * span * 0.53 + v * tilt, s[1] + height, s[2] + v * span * 0.53 - u * tilt]
      const edge = (p: Point, w: number): Point => [p[0] + w * x, p[1] - 0.099, p[2] + w * z]
      k.quad(edge(s, -span), edge(s, span), edge(tip, span), edge(tip, -span), 0xffffff, Surface.Twigs)
    }
  }
  k.cylinder(0, 0.245, 0, 0.264, 0.407, 0.54, 9, 0x675248, 0, 0, 0, Surface.Bark)
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047
    const x = Math.cos(a),
      z = Math.sin(a)
    k.triangle(
      [x * 0.21, 0.58, z * 0.21],
      [x * 0.72, 0.004, z * 0.72],
      [x * 0.26 - z * 0.19, 0.018, z * 0.26 + x * 0.19],
      0x514338,
      Surface.Bark,
    )
  }
  rootSnow(k, 0.375)
  stem([0, -0.1, 0], [0.11, 2.88, 0.08], 0.291, 0.202, 9)
  stem([0.11, 2.88, 0.08], [-0.12, 5.61, 0.02], 0.209, 0.102, 7)
  for (let j = 0; j < 8; j++) {
    const a = j * 2.401 + rand() * 0.41,
      t = j / 8
    branch(
      [0.11 - 0.23 * t, 2.7 + 2.85 * t, 0.08 - 0.06 * t],
      a,
      2.22 - t * 1.16 + rand() * 0.45,
      1.85 + rand() * 0.85,
      0.139 - 0.067 * t,
      1,
    )
  }
}

function bench(k: WorldKit) {
  for (const s of [-0.34, 0.34]) {
    k.box(s, 0.128, 0, 0.045, 0.26, 0.25, metal)
    k.box(s, 0.34, -0.107, 0.033, 0.34, 0.036, metal, -0.1)
  }
  for (let i = 0; i < 3; i++) {
    k.box(0, 0.253, (i - 1) * 0.096, 1, 0.04, 0.086, 0xbc6741)
    k.box(0, 0.36 + i * 0.081, -0.124 - i * 0.01, 1, 0.066, 0.055, 0xb3663e)
  }
  k.box(0, 0.56, -0.142, 1.025, 0.026, 0.086, snow)
  k.box(0, 0.285, -0.052, 0.99, 0.039, 0.156, snow)
}
function shape(kind: Species, close: boolean, daylight: Daylight, distant = false) {
  const k = new WorldKit(daylight.material)
  let unit = 1
  if (kind === 'fir' || kind === 'pine') {
    buildPine(k, kind === 'fir' ? 993 : 356, close, distant)
    unit = 10
  } else if (kind === 'twig') {
    bareTree(k, close)
    unit = 10
  } else if (kind === 'bush' || kind === 'rock') {
    if (kind === 'bush') {
      // A low, uneven skirt, with a smaller snow-bearing centre. The original
      // shrub still occupies the same ground point in both quality modes.
      leafyCluster(k, 0, -0.058, 0, 0.66, 1.12, 0.42, 0x507049, Surface.Clipped, close ? 3 : 2)
      for (let j = 0; j < 3; j++) {
        const a = j * 2.1
        const x = (close ? 0.37 : 0.414) * Math.cos(a),
          z = (close ? 0.37 : 0.414) * Math.sin(a)
        const y = 0.67 + 0.11 * Math.cos(a + 0.63)
        if (close) leafyCluster(k, x, -0.042, z, 0.434, y, a, 0x577845, Surface.Clipped)
        else
          k.quad(
            [x - 0.37, -0.065, z - 0.23],
            [x + 0.37, -0.065, z + 0.23],
            [x + 0.42, y, z + 0.24],
            [x - 0.4, y, z - 0.23],
            0x577845,
            Surface.Clipped,
          )
      }
    } else {
      const blob = close ? k.sphere.bind(k) : k.pebble.bind(k)
      blob(0, 0.31, 0, 0.64, 0.48, 0.56, 0x837d79)
      blob(-0.05, 0.568, 0.005, 0.58, 0.334, 0.556, snow)
    }
  } else if (kind === 'lamp') {
    if (close) buildLamp(k)
    else {
      trunkProfile(k, 3.46, 0.104, 0.049, metal)
      k.cylinder(0, 3.57, 0, 0.32, 0.22, 0.72, 4, 0xffd481, 0, 0, 0, true)
      k.cylinder(0, 4, 0, 0.06, 0.44, 0.26, 4, snowFree ? metal : snow)
    }
    unit = 4.2
  } else if (kind === 'bench') bench(k)
  else {
    specimen(k, kind, close, distant)
    unit = 10
  }
  const holder = new THREE.Group()
  const geometry = k.finish(holder)!
  geometry.scale(1 / unit, 1 / unit, 1 / unit)
  return geometry
}

// The reflection and the main view can cull different trees. Share only the
// immutable vertex buffers. Each draw keeps its own interval of covered pixels.
function batch(geometry: THREE.BufferGeometry, material: THREE.ShaderMaterial, count: number) {
  const range = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2)
  range.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('coverageRange', range)
  const mesh = new THREE.InstancedMesh(geometry, material, count)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.frustumCulled = false
  return {
    mesh,
    push(matrix: THREE.Matrix4, start: number, end: number) {
      range.setXY(mesh.count, start, end)
      mesh.setMatrixAt(mesh.count++, matrix)
    },
    upload() {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) return
      for (const attribute of [mesh.instanceMatrix, range]) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, mesh.count * attribute.itemSize)
        attribute.needsUpdate = true
      }
    },
  }
}

// Only the low-resolution, whole-campus light map sees this batch. A fixed
// light needs one masked silhouette per crown, plus a tapered trunk. Widths
// and planting levels come from the same survey as the visible meshes.
function distantTreeShadows(scene: THREE.Scene, props: Prop[], daylight: Daylight) {
  const k = new WorldKit(daylight.material)
  const yaw = Math.atan2(sunward.x, sunward.z)
  for (const p of props) {
    const kind = p.kind
    if (kind === 'bench' || kind === 'lamp' || kind === 'rock') continue
    const h = p.size, w = p.crown ?? h * habitWidth[kind]
    const clipped = kind === 'bush' || kind === 'greenBall' || kind === 'globe' || kind === 'thicket'
    const conifer = kind === 'pine' || kind === 'fir'
    const bare = ['twig', 'orchard', 'ginkgo', 'peach', 'pear', 'redbud', 'plane'].includes(kind)
    k.place(p.x, p.elevation ?? 0, p.z, yaw)
    if (!clipped) {
      const r = h * .024
      k.quad([-r,0,0], [r,0,0], [r*.4,h*.66,0], [-r*.4,h*.66,0], 0, Surface.Bark)
    }
    if (conifer) {
      for (const [y, width] of [[.1,.57],[.47,.36]]) {
        const r = w * width, top = (y + .54) * h
        k.quad([-r,y*h,0], [r,y*h,0], [r*.34,top,0], [-r*.34,top,0], 0, Surface.Needles)
      }
    } else {
      const base = clipped ? -.09 : kind === 'columnar' ? .09 : .29
      const type = clipped ? Surface.Clipped : bare ? Surface.Twigs : Surface.Leaves
      k.panel(0, h * (1 + base) / 2, 0, w * 1.14, h * (1.12 - base), 0, type)
    }
  }
  const group = new THREE.Group()
  k.finish(group)
  for (const mesh of group.children) {
    mesh.name = 'Mobile distant tree shadows'
    mesh.layers.set(3)
  }
  scene.add(group)
}

export function addProps(scene: THREE.Scene, props: Prop[], reflections: THREE.Group, daylight: Daylight) {
  const mobile = mobileAssets()
  const updateField = addFieldAssets(scene, props, daylight, mobile)
  props = props.filter(p => !fieldKey(p))
  if (mobile) distantTreeShadows(scene, props, daylight)
  const matrix = new THREE.Matrix4()
  const matrices = new Float32Array(props.length * 16)
  props.forEach((p, i) => {
    const width = p.crown
      ? p.crown / habitWidth[p.kind]
      : p.size * (p.kind === 'fir' || p.kind === 'pine' ? 0.95 + 0.107 * Math.sin(Number(p.key) * 19.83) : 1)
    matrix
      .makeRotationY(p.yaw)
      .scale(new THREE.Vector3(width, p.size, width))
      .setPosition(p.x, p.elevation ?? 0, p.z)
    matrix.toArray(matrices, 16 * i)
  })
  const batches = new Map<string, ReturnType<typeof batch>>()
  const reflected = new Map<string, ReturnType<typeof batch>>()
  for (const kind of new Set(props.map((p) => p.kind))) {
    const count = props.filter((p) => p.kind === kind).length
    // Only large, numerous canopies need a third mesh for the whole-campus view.
    const levels =
      kind === 'bench' ? [0] : ['fir', 'pine', 'orchard', 'broadleaf'].includes(kind) ? [1, 0, 2] : [1, 0]
    for (const level of levels) {
      const key = kind + level
      const geometry = shape(kind, level === 1, daylight, level === 2)
      const item = batch(geometry, daylight.material, count)
      item.mesh.layers.enable(1)
      item.mesh.name = key
      scene.add(item.mesh)
      batches.set(key, item)
      const near = props.filter((p) => p.kind === kind && nearLake(p)).length
      if (near > 0) {
        const copy = new THREE.BufferGeometry()
        for (const [name, attribute] of Object.entries(geometry.attributes))
          if (name !== 'coverageRange') copy.setAttribute(name, attribute)
        const mirrored = batch(copy, daylight.mirror, near)
        reflected.set(key, mirrored)
        reflections.add(mirrored.mesh)
      }
    }
  }
  function nearLake(p: Prop) {
    return p.x >= -107 && p.x <= 215 && p.z >= 114 && p.z <= 261
  }
  const all = [...batches.values(), ...reflected.values()]
  const prev = new THREE.Matrix4(),
    clip = new THREE.Matrix4()
  const sphere = new THREE.Sphere()
  const frustum = new THREE.Frustum()
  let prevLow = false,
    prevOver = false,
    dirty = true
  return (camera: THREE.Camera, low: boolean, over: boolean, origin?: THREE.Vector3) => {
    const { x, z } = origin ?? camera.position
    const shadow = !!origin
    camera.updateMatrixWorld()
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (!shadow && !dirty && prevLow === low && prevOver === over && prev.equals(clip)) return
    updateField(camera, low, over, origin)
    dirty = shadow
    prev.copy(clip)
    prevLow = low
    prevOver = over
    if (mobile && shadow && over && low) return
    frustum.setFromProjectionMatrix(clip)
    for (const { mesh } of all) mesh.count = 0
    const fade = THREE.MathUtils.smoothstep
    const high = over ? 1 : shadow ? 0 : fade(camera.position.y, 55, 80)
    const horizon = 360
    const detail = low ? 37 : 62
    props.forEach((p, i) => {
      if (shadow && over && (p.kind === 'bench' || p.kind === 'rock' || p.kind === 'lamp')) return
      const d = Math.sqrt((p.x - x) ** 2 + (p.z - z) ** 2)
      const ground = shadow || !mobile ? 1 : 1 - fade(d, horizon * 0.91, horizon * 1.09)
      const opacity = ground * (1 - high) + high
      if (opacity <= 0) return
      sphere.center.set(p.x, p.size * 0.5 + (p.elevation ?? 0), p.z)
      sphere.radius = Math.max(p.size * (p.kind === 'bush' ? 1.35 : 0.92), (p.crown ?? 0) * 0.84) + 0.35
      const visible = frustum.intersectsSphere(sphere)
      sphere.center.y = 2 * waterY - sphere.center.y
      const reflectedVisible =
        !shadow && !over && reflections.visible && nearLake(p) && frustum.intersectsSphere(sphere)
      if (!visible && !reflectedVisible) return
      // Cached shadows must see the same branches after every recenter.
      // Use a fixed caster per map and blend only the visible representations.
      // At 9.4 cm per texel the low-tier shadow map cannot resolve the finer
      // twigs. Cast the full-size mid mesh of every plant on that map.
      const caster = low && p.kind !== 'lamp' && p.kind !== 'rock' ? 0 : 1
      const close = batches.has(p.kind + '1')
        ? !mobile && !shadow ? 1 : (1 - high) * (shadow ? caster : 1 - fade(d, detail * 0.84, detail * 1.16))
        : 0
      // Distance to the camera includes altitude. Keep the same complementary
      // intervals in the lake reflection. Never switch on an altitude threshold.
      const far = (mobile || shadow) && batches.has(p.kind + '2')
        ? shadow
          ? high
          : fade(Math.sqrt(d * d + camera.position.y ** 2), 147, 204)
        : 0
      const split = Math.max(close, opacity * (1 - far))
      matrix.fromArray(matrices, i * 16)
      if (close > 0) {
        if (visible) batches.get(p.kind + '1')!.push(matrix, 0, close)
        // The double row beside Mingde can fill the entire reflected sky.
        // In the phone reflection only, use one continuous silhouette per
        // tree instead of repeating the fine twigs behind moving waves.
        if (reflectedVisible && !(mobile && p.kind === 'columnar'))
          reflected.get(p.kind + '1')!.push(matrix, 0, close)
      }
      if (close < split) {
        if (visible) batches.get(p.kind + '0')!.push(matrix, close, split)
      }
      const reflectedStart = mobile && p.kind === 'columnar' ? 0 : close
      if (reflectedVisible && reflectedStart < split)
        reflected.get(p.kind + '0')!.push(matrix, reflectedStart, split)
      if (split < opacity) {
        if (visible) batches.get(p.kind + '2')!.push(matrix, split, opacity)
        if (reflectedVisible) reflected.get(p.kind + '2')!.push(matrix, split, opacity)
      }
    })
    for (const item of all) item.upload()
  }
}
