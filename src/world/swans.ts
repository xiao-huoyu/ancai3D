import * as THREE from 'three'
import { snowFree } from '../data/scenery'
import { waterY } from '../data/minghu'
import { bounds } from '../data/geometry'
import { lake } from '../data/campus'
import { randomSeed } from '../engine/random'
import { createFlock, type Swan } from '../engine/swan-flock'
import type { Daylight } from './daylight'
import vertexShader from '../shaders/swan.vert.glsl?raw'
import fragmentShader from '../shaders/swan.frag.glsl?raw'

type V3 = [number, number, number]
enum Part { Body, Neck, Head, Leg }

// Plumage is nearly black with a brown cast; only the bill, its pale band
// and the folded flight feathers carry colour (photo 16).
const COAT = 0x2f2b2b, WING = 0x352f2e, PRIMARY = 0xd9d8d4, BILL = 0xb3242a, BAND = 0xe9dcd6, EYE = 0x7a1512, LEG = 0x34312f

function catmull(rows: number[][], t: number) {
  const n = rows.length - 1, f = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(f), u = f - i
  const p = [rows[Math.max(0, i - 1)], rows[i], rows[i + 1], rows[Math.min(n, i + 2)]]
  return rows[0].map((_, k) => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * u + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * u * u +
    (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * u ** 3))
}

// One buffer for the whole bird. The neck and head are bent in the vertex
// shader, so ten individuals still take a single instanced draw.
class Sculpt {
  position: number[] = []
  normal: number[] = []
  color: number[] = []
  /** Part, position along the neck, and feather coordinates. */
  trait: number[] = []
  index: number[] = []
  grid(nu: number, nv: number, part: Part, tint: (u: number, v: number) => number, at: (u: number, v: number) => V3, along: (u: number, v: number) => number, wrapV = false, facing?: (u: number, v: number) => V3) {
    const first = this.position.length / 3
    const P = (i: number, j: number) => at(i / nu, wrapV ? ((j + nv) % nv) / nv : j / nv)
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const p = P(i, j)
      const e = 1e-3, u = i / nu, v = j / nv
      const a = at(Math.min(1, u + e), v), b = at(Math.max(0, u - e), v)
      const c = at(u, wrapV ? (v + e) % 1 : Math.min(1, v + e)), d = at(u, wrapV ? (v - e + 1) % 1 : Math.max(0, v - e))
      const n = new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2])
        .cross(new THREE.Vector3(c[0] - d[0], c[1] - d[1], c[2] - d[2]))
      if (n.lengthSq() < 1e-14) n.set(0, 0, u < 0.5 ? -1 : 1)
      n.normalize()
      if (facing) n.set(...facing(u, v))
      this.position.push(...p)
      this.normal.push(n.x, n.y, n.z)
      const t = tint(u, v)
      this.color.push(t >> 16, (t >> 8) & 255, t & 255)
      this.trait.push(part, along(u, v), u, v)
    }
    const w = nv + 1
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const k = first + i * w + j
      this.index.push(k, k + 1, k + w, k + w, k + 1, k + w + 1)
    }
  }
  geometry() {
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3))
    g.setAttribute('color', new THREE.Uint8BufferAttribute(this.color, 3, true))
    g.setAttribute('trait', new THREE.Float32BufferAttribute(this.trait, 4))
    g.setIndex(this.index)
    return g
  }
}

// z, half width, top, bottom. Metres, bill towards +Z, waterline at y = 0.
const HULL = [
  [-0.545, 0.006, 0.222, 0.206],
  [-0.505, 0.066, 0.236, 0.160],
  [-0.43, 0.116, 0.246, 0.092],
  [-0.33, 0.152, 0.252, 0.012],
  [-0.20, 0.188, 0.272, -0.064],
  [-0.04, 0.207, 0.278, -0.104],
  [0.11, 0.200, 0.258, -0.114],
  [0.23, 0.172, 0.226, -0.094],
  [0.32, 0.128, 0.196, -0.052],
  [0.382, 0.074, 0.158, -0.004],
  [0.412, 0.003, 0.088, 0.064],
]

function hullPoint(u: number, v: number): V3 {
  const [z, w, top, bottom] = catmull(HULL, u)
  const a = v * Math.PI * 2, c = Math.cos(a), s = Math.sin(a)
  const middle = bottom + (top - bottom) * 0.46
  // Folded wings make two soft ridges with a shallow furrow along the back.
  const fold = s > 0 ? 0.030 * Math.sin(Math.min(1, Math.max(0, (0.30 - z) / 0.62)) * Math.PI) * (Math.abs(Math.sin(2 * a)) - 0.62 * s) * s : 0
  return [Math.sign(c) * Math.pow(Math.abs(c), 0.82) * w, middle + (s > 0 ? (top - middle) * Math.pow(s, 0.9) + fold : (middle - bottom) * s), z]
}

function sculpt(mobile: boolean, standing: boolean) {
  const m = new Sculpt()
  const rand = randomSeed(1610)
  m.grid(mobile ? 10 : 26, mobile ? 10 : 22, Part.Body, (u, v) => (u < 0.7 && v > 0.06 && v < 0.44 ? WING : COAT), hullPoint, (u) => u, true)
  // Neck: unit rings, placed on the curve by the shader.
  m.grid(mobile ? 9 : 26, mobile ? 6 : 12, Part.Neck, () => COAT, (u, v) => {
    const a = v * Math.PI * 2
    const r = 0.0295 + 0.064 * Math.pow(1 - u, 2.7) + 0.0035 * u * u
    return [Math.cos(a) * r, Math.sin(a) * r * (1 + 0.20 * (1 - u) ** 2), 0]
  }, (u) => u, true, (_, v) => [Math.cos(v * Math.PI * 2), Math.sin(v * Math.PI * 2), 0])
  // Head and bill in their own frame, joint at the origin.
  const skull = [
    [-0.052, 0.012, 0.010, -0.012],
    [-0.034, 0.030, 0.032, -0.026],
    [-0.004, 0.0345, 0.042, -0.030],
    [0.026, 0.031, 0.037, -0.026],
    [0.050, 0.0215, 0.021, -0.021],
    [0.062, 0.0165, 0.013, -0.019],
  ]
  const lathe = (rows: number[][], y: number) => (u: number, v: number): V3 => {
    const [z, w, top, bottom] = catmull(rows, u), a = v * Math.PI * 2, s = Math.sin(a)
    return [Math.cos(a) * w, y + (s > 0 ? top : -bottom) * s, z]
  }
  m.grid(mobile ? 5 : 10, mobile ? 6 : 12, Part.Head, () => COAT, lathe(skull, 0.012), () => 1, true)
  const bill = [
    [0.052, 0.0172, 0.017, -0.017],
    [0.074, 0.0158, 0.010, -0.017],
    [0.098, 0.0148, 0.002, -0.016],
    [0.116, 0.0132, -0.002, -0.015],
    [0.127, 0.0072, -0.007, -0.014],
    [0.130, 0.001, -0.010, -0.011],
  ]
  m.grid(mobile ? 5 : 10, mobile ? 5 : 8, Part.Head, (u) => (u > 0.70 && u < 0.84 ? BAND : BILL), lathe(bill, 0.010), () => 1, true)
  if (!mobile) for (const s of [-1, 1]) {
    m.grid(4, 6, Part.Head, () => EYE, (u, v) => {
      const a = v * Math.PI * 2, r = 0.0062 * Math.sin(u * Math.PI)
      return [s * (0.0295 + 0.0042 * Math.cos(u * Math.PI)), 0.028 + Math.sin(a) * r, 0.020 + Math.cos(a) * r]
    }, () => 1, true)
  }
  // Loose curled tertials along the back, the bird's ruffled outline.
  const feather = (root: V3, dir: number, length: number, width: number, lift: number, curl: number, tint: number, roll: number) => {
    const c = Math.cos(dir), s = Math.sin(dir)
    m.grid(mobile ? 2 : 5, 2, Part.Body, () => tint, (u, v) => {
      const across = (v - 0.5) * width * Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.92)) , along = u * length
      const rise = lift * Math.sin(u * 1.9) - curl * u * u
      const x = root[0] + s * along + c * across, z = root[2] - c * along + s * across
      return [x, root[1] + rise + 0.012 * (1 - (2 * v - 1) ** 2) * (1 - u) + roll * across, z]
    }, (u) => 0.32 - 0.3 * u)
  }
  const rows = mobile ? 3 : 8, each = mobile ? 2 : 4
  for (let i = 0; i < rows; i++) for (const s of [-1, 1]) for (let j = 0; j < each; j++) {
    const z = 0.075 - 0.40 * (i + rand() * 0.6) / rows, side = (j + 0.35 + rand() * 0.4) / each
    const [, w, top] = catmull(HULL, (z + 0.545) / 0.957)
    const x = s * side * w * 0.86, y = top - 0.030 * side - 0.070 * side ** 3
    feather([x, y - 0.012, z], s * (0.10 + 0.34 * side + 0.22 * (rand() - 0.5)), 0.155 + 0.06 * rand(), 0.062 + 0.02 * rand(),
      0.034 + 0.030 * rand(), 0.030 + 0.034 * rand(), rand() < 0.4 ? 0x3f3734 : WING, s * (rand() - 0.7) * 0.5)
  }
  // The edge of the white primaries shows low on the folded wing.
  for (const s of [-1, 1]) for (let j = 0; j < (mobile ? 1 : 4); j++)
    feather([s * (0.163 - 0.011 * j), 0.118 + 0.011 * j, -0.235 - 0.034 * j], s * -0.20, 0.135, 0.030, 0.006, 0.004, PRIMARY, s * -1.3)
  if (standing) for (const s of [-1, 1]) {
    // Shank and webbed foot for birds that stand on the winter ice.
    const x = s * 0.072
    m.grid(mobile ? 2 : 5, 6, Part.Leg, () => LEG, (u, v) => {
      const a = v * Math.PI * 2, r = 0.0125 + 0.012 * u * u * u
      return [x + Math.cos(a) * r, -0.292 + 0.24 * u, -0.045 + Math.sin(a) * r + 0.016 * Math.sin(u * 3)]
    }, () => 0, true)
    m.grid(4, 6, Part.Leg, () => LEG, (u, v) => {
      const a = (v - 0.5) * 1.05 + s * 0.12, r = 0.128 * u * (0.86 + 0.14 * Math.abs(Math.cos((v - 0.5) * Math.PI * 2)))
      return [x + Math.sin(a) * r, -0.293 + 0.011 * (1 - u), -0.058 + Math.cos(a) * r]
    }, () => 0)
  }
  return m.geometry()
}

// Trail of one bird: a strip of water that remembers where, when and how
// fast it was crossed. The crest pattern is evaluated in the shader.
const SAMPLES = 72, INTERVAL = 0.22
interface Mark { x: number; z: number; heading: number; born: number; speed: number }

function wakeField(flock: Swan[]) {
  const trails: Mark[][] = flock.map(() => [])
  const vertices = flock.length * SAMPLES * 2
  const place = new THREE.BufferAttribute(new Float32Array(vertices * 4), 4).setUsage(THREE.DynamicDrawUsage)
  const nature = new THREE.BufferAttribute(new Float32Array(vertices * 4), 4).setUsage(THREE.DynamicDrawUsage)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertices * 3), 3))
  geometry.setAttribute('place', place)
  geometry.setAttribute('nature', nature)
  const index: number[] = []
  for (let k = 0; k < flock.length; k++) for (let i = 0; i < SAMPLES - 1; i++) {
    const a = (k * SAMPLES + i) * 2
    index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
  }
  geometry.setIndex(index)
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneFactor,
    uniforms: { level: { value: waterY } },
    vertexShader: `
      uniform float level;
      attribute vec4 place;  // x, z, heading, signed half width
      attribute vec4 nature; // distance behind the bill, age, speed when made, 1 at the live end
      varying vec4 info;
      varying vec3 path;
      void main(){
        vec2 ahead=vec2(sin(place.z),cos(place.z));
        vec2 side=vec2(ahead.y,-ahead.x);
        info=nature;
        path=vec3(ahead,place.w);
        vec2 at=place.xy+side*place.w;
        gl_Position=projectionMatrix*viewMatrix*vec4(at.x,level,at.y,1.);
      }`,
    fragmentShader: `
      varying vec4 info;
      varying vec3 path;
      void main(){
        float behind=info.x,age=info.y,speed=info.z,d=path.z;
        // Capillary-gravity waves die within seconds. Energy goes with the
        // square of the speed, so a resting bird leaves flat water.
        float force=min(1.25,pow(speed/.34,2.))*exp(-age*.235)*info.w;
        vec2 ahead=normalize(path.xy);
        vec2 side=vec2(ahead.y,-ahead.x);
        float arm=.10+max(0.,behind-.20)*.285;
        float x=abs(d)-arm;
        float spread=.075+.046*behind;
        float pitch=6.2832/(.185+.034*min(behind,6.));
        float crest=exp(-x*x/(2.*spread*spread))*sin(pitch*x+.9);
        vec2 outward=normalize(side*sign(d)*.94-ahead*-.34);
        // Cross waves ride between the arms as evenly spaced bars.
        float inside=smoothstep(.02,-.22-.05*behind,x);
        float bars=sin(behind*6.2832/(.20+.32*speed)+d*d*1.5)*inside*exp(-behind*.13)*(1.-smoothstep(.55,1.,abs(d)/(arm+.01))*.55);
        // The bow lifts a small steep collar around the breast.
        float collar=exp(-pow((length(vec2(d*1.15,behind-.18))-.24)/.055,2.))*.55;
        vec2 slope=force*(outward*crest*.95+ahead*bars*.60/(1.+.30*behind)+normalize(vec2(1e-4)+side*d-ahead*(behind-.18))*collar);
        slope=clamp(slope,-1.,1.);
        gl_FragColor=vec4(max(slope.x,0.),max(-slope.x,0.),max(slope.y,0.),max(-slope.y,0.));
      }`,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  const scene = new THREE.Scene()
  scene.add(mesh)
  let target: THREE.WebGLRenderTarget | undefined
  const size = new THREE.Vector2(), clear = new THREE.Color()
  const map = { value: null as THREE.Texture | null }, enabled = { value: false }

  function record(now: number) {
    flock.forEach((s, k) => {
      const trail = trails[k], last = trail[0]
      if (!last || now - last.born >= INTERVAL) {
        trail.unshift({ x: s.x, z: s.z, heading: s.heading, born: now, speed: s.speed })
        if (trail.length > SAMPLES - 1) trail.length = SAMPLES - 1
      }
    })
  }
  function write(now: number) {
    flock.forEach((s, k) => {
      const trail = trails[k]
      const bow = 0.40 * s.size
      let x = s.x, z = s.z, behind = -bow
      for (let i = 0; i < SAMPLES; i++) {
        // Slot 0 runs ahead of the breast so the collar is not cut off.
        const mark = i ? trail[Math.min(i - 1, trail.length - 1)] : undefined
        const heading = mark?.heading ?? s.heading, speed = mark?.speed ?? s.speed
        const age = mark ? Math.max(0, now - mark.born) : 0
        const px = mark ? mark.x : s.x + Math.sin(s.heading) * bow, pz = mark ? mark.z : s.z + Math.cos(s.heading) * bow
        if (i) behind += Math.hypot(px - x, pz - z)
        x = px
        z = pz
        const wide = 0.42 + 0.46 * Math.max(0, behind + bow)
        const live = i >= Math.min(trail.length, SAMPLES - 1) ? 0 : Math.min(1, (SAMPLES - 1 - i) / 14)
        for (const side of [0, 1]) {
          const at = (k * SAMPLES + i) * 2 + side
          place.setXYZW(at, x, z, heading, side ? wide : -wide)
          nature.setXYZW(at, behind + bow, age, speed, live)
        }
      }
    })
    place.needsUpdate = nature.needsUpdate = true
  }
  return {
    map,
    enabled,
    record,
    render(renderer: THREE.WebGLRenderer, camera: THREE.Camera, now: number, scale: number) {
      write(now)
      renderer.getDrawingBufferSize(size).multiplyScalar(scale).ceil()
      target ??= new THREE.WebGLRenderTarget(size.x, size.y, { depthBuffer: false, generateMipmaps: false })
      if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y)
      const saved = renderer.getRenderTarget(), auto = renderer.autoClear, alpha = renderer.getClearAlpha()
      renderer.getClearColor(clear)
      try {
        renderer.setRenderTarget(target)
        renderer.setClearColor(0x000000, 0)
        renderer.autoClear = true
        renderer.render(scene, camera)
      } finally {
        renderer.setRenderTarget(saved)
        renderer.setClearColor(clear, alpha)
        renderer.autoClear = auto
      }
      map.value = target.texture
      enabled.value = true
    },
    dispose() {
      target?.dispose()
      geometry.dispose()
      material.dispose()
    },
  }
}

const area = bounds(lake)

export function addSwans(scene: THREE.Scene, reflections: THREE.Group, light: Daylight, mobile: boolean) {
  const frozen = !snowFree
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const flock = createFlock()
  const count = flock.swans.length
  const geometry = sculpt(mobile, frozen)
  geometry.instanceCount = count
  // x, y, z, heading / size, neck, look, dip / roll, pitch, standing, seed
  const site = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage)
  const pose = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage)
  const tilt = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('site', site)
  geometry.setAttribute('pose', pose)
  geometry.setAttribute('tilt', tilt)
  const make = (extra: Record<string, number>, defines = { ...extra, ...(frozen ? { ON_ICE: 1 } : {}) }) => new THREE.ShaderMaterial({
    uniforms: light.uniforms, defines, vertexShader, fragmentShader: light.shader + fragmentShader, side: THREE.DoubleSide,
  })
  const birds = new THREE.Mesh(geometry, make({}))
  birds.name = '明湖黑天鹅 × ' + count
  birds.userData = { swans: count, project: '雪落安财', projectCredit: 'ancai3D 项目' }
  const mirrored = new THREE.Mesh(geometry, make({ MIRROR: 1, WATER_Y: waterY }))
  birds.frustumCulled = mirrored.frustumCulled = false
  scene.add(birds)
  reflections.add(mirrored)
  const wakes = frozen || still ? undefined : wakeField(flock.swans)
  if (wakes) {
    // Fill the trails, so the first frame does not start with a clean lake.
    for (let i = 0; i < 300; i++) {
      flock.advance(i * 0.05)
      wakes.record(flock.clock)
    }
  }
  const contacts = Array.from({ length: count }, () => new THREE.Vector4())

  function write(time: number, ahead: number) {
    flock.swans.forEach((s, i) => {
      const breath = Math.sin(time * 1.35 + s.seed * 8)
      if (frozen) {
        // On real ice nobody swims. Every third bird stands, the others rest
        // with the keel on the surface; only necks, heads and breath move.
        const stands = i % 3 === 1
        const t = still ? 0 : time
        const height = stands ? 0.293 * s.size : 0.052 * s.size
        site.setXYZW(i, s.x, waterY + height, s.z, s.heading)
        const neck = 0.42 + 0.40 * Math.sin(t * 0.17 + s.seed * 6) * Math.sin(t * 0.071 + s.seed * 3)
        const look = 0.75 * Math.sin(t * 0.23 + s.seed * 9) * Math.sin(t * 0.113 + s.seed * 5)
        pose.setXYZW(i, s.size, stands ? 0.35 + neck : neck, look, 0)
        tilt.setXYZW(i, 0, stands ? 0.10 : -0.012 + breath * 0.002, stands ? 1 : 0, s.seed)
        contacts[i].set(s.x, s.z, s.heading, stands ? 1 : 0)
        return
      }
      const x = s.x + Math.sin(s.heading) * s.speed * ahead, z = s.z + Math.cos(s.heading) * s.speed * ahead
      // Buoyancy: slow heave on the ripples, a push at every paddle stroke.
      const heave = 0.006 * Math.sin(time * 1.1 + s.seed * 5) + 0.004 * Math.sin(time * 2.3 + s.seed * 13)
      const stroke = Math.sin(s.stroke), drive = Math.min(1, s.speed / 0.4)
      site.setXYZW(i, x, waterY + 0.004 + heave * (still ? 0 : 1), z, s.heading + 0.018 * stroke * drive)
      pose.setXYZW(i, s.size, s.neck, s.look, s.dip)
      tilt.setXYZW(i, 0.026 * Math.sin(time * 0.9 + s.seed * 4) - s.turn * 0.10 + 0.014 * stroke * drive,
        -0.02 * drive + 0.010 * Math.cos(s.stroke * 2) * drive + s.dip * 0.05, 0, s.seed)
      contacts[i].set(x, z, s.heading, 0)
    })
    site.needsUpdate = pose.needsUpdate = tilt.needsUpdate = true
  }
  const start = performance.now()
  let offset: number | undefined
  write(0, 0)

  return {
    flock,
    wakes,
    contacts,
    /** Advance and place the birds. Far from the lake they rest and cost nothing. */
    update(renderer: THREE.WebGLRenderer, camera: THREE.Camera, reflecting: boolean, elapsed?: number) {
      const { x, y, z } = camera.position
      const near = Math.hypot(Math.max(area.minX - x, 0, x - area.maxX), Math.max(area.minZ - z, 0, z - area.maxZ)) < 260 && y < 260
      birds.visible = near
      if (!near) return
      let now = elapsed ?? (performance.now() - start) * 0.001
      if (!frozen && !still) {
        // Continue from the trails prepared above, whatever the page clock says.
        offset ??= 15 - now
        now += offset
        if (flock.advance(now)) wakes!.record(flock.clock)
        write(now, flock.lag(now))
      } else if (frozen) write(now, 0)
      if (wakes) {
        if (reflecting) wakes.render(renderer, camera, flock.clock + flock.lag(now), mobile ? 0.5 : 1)
        else wakes.enabled.value = false
      }
    },
    dispose() {
      wakes?.dispose()
    },
  }
}
