import { branchSnow as frost, snowFree } from '../data/scenery'
import { Vector3 } from 'three'
import type { Species } from './layout'
import { Surface, type WorldKit, type Point } from './kit'
import { leafyCluster } from './sprays'
import { trunkProfile, rootSnow } from './pine'

// Visible diameters of the templates (divided by height), sampled after
// alpha testing from six azimuths. The bounding box includes transparent
// corners of sprays, which would understate the width of narrow bare crowns.
export const habitWidth: Record<Species, number> = {
  fir: 0.55,
  pine: 0.47,
  broadleaf: 0.81,
  twig: 0.725,
  bush: 1.42,
  lamp: 1,
  bench: 1,
  rock: 1,
  osmanthus: 0.896,
  ginkgo: 0.615,
  columnar: 0.269,
  orchard: 0.823,
  globe: 1,
  greenBall: 1,
  fanPalm: 0.535,
  magnolia: 0.71,
  peach: 0.9,
  pear: 0.71,
  redbud: 0.645,
  thicket: 0.902,
  plane: 0.769,
}

const polar = (a: number, d: number, h: number): Point => [Math.cos(a) * d, h, Math.sin(a) * d]

// A tapered limb with a ridge of snow resting along its upward-facing edge.
// Only the upper sector carries snow. Vertical trunks stay exposed.
function limb(k: WorldKit, a: Point, b: Point, r: number, t: number, color: number, close: boolean) {
  const dx = b[0] - a[0],
    dz = b[2] - a[2],
    dy = b[1] - a[1]
  const reach = Math.hypot(dx, dz),
    length = Math.hypot(reach, dy)
  const ux = dx / (reach || 1),
    uz = dz / (reach || 1)
  const edge = (p: Point, w: number, theta: number): Point => {
    const f = Math.cos(theta) * w,
      g = Math.sin(theta) * w
    return [
      p[0] - (f * ux * dy) / length - g * uz,
      p[1] + (f * reach) / length,
      p[2] - (f * uz * dy) / length + g * ux,
    ]
  }
  if (!close) {
    // Keep the taper and the sunlit ridge when the limb is only a few
    // pixels wide. Two intersecting profiles share the same endpoints.
    const top = reach > Math.abs(dy) * 0.47
    k.quad(edge(a, r, 0), edge(a, r, Math.PI), edge(b, t, Math.PI), edge(b, t, 0), color, Surface.Bark)
    const across = (p: Point, s: number, angle: number) => edge(p, s, angle * Math.PI * 0.5)
    k.quad(
      across(a, r, -1),
      across(a, r, 1),
      across(b, t, 1),
      across(b, t, -1),
      top && !snowFree ? frost : color,
      top ? Surface.Matte : Surface.Bark,
    )
    return
  }
  const faces = 5
  for (let j = 0; j < faces; j++) {
    const q = ((j - 0.5) * Math.PI * 2) / faces,
      s = q + (Math.PI * 2) / faces
    const snowy = !snowFree && j === 0 && reach > Math.abs(dy) * 0.47
    if (snowy) {
      // An uneven, raised cap attached to both bark edges. Ends retain the
      // original taper. No duplicate polygons directly above the bark.
      const crest0 = edge(a, r * 1.24, 0),
        crest1 = edge(b, t * 1.35, 0)
      k.quad(edge(a, r, q), crest0, crest1, edge(b, t, q), frost)
      k.quad(crest0, edge(a, r, s), edge(b, t, s), crest1, 0xf2f7fd)
    } else k.quad(edge(a, r, q), edge(a, r, s), edge(b, t, s), edge(b, t, q), color, Surface.Bark)
  }
}
// Sweep one shared cross-section around each bend. A separate tube per
// segment otherwise leaves open seams where a low fruit-tree scaffold turns up.
// Transport a side vector along the curve so a steep tip cannot flip its ridge.
export function bough(k: WorldKit, path: [Point, number][], color: number) {
  const points = path.map(([p]) => new Vector3(...p))
  const side = new Vector3(),
    up = new Vector3(),
    tangent = new Vector3()
  const rings = path.map(([, radius], i) => {
    tangent.subVectors(points[Math.min(i + 1, path.length - 1)], points[Math.max(0, i - 1)]).normalize()
    if (i === 0) side.set(-tangent.z, 0, tangent.x).normalize()
    else side.addScaledVector(tangent, -side.dot(tangent)).normalize()
    up.crossVectors(side, tangent)
    const transverse = side.clone(),
      ridge = up.clone()
    const emit = (a: number, r = 1): Point => {
      const t = points[i]
        .clone()
        .addScaledVector(transverse, radius * Math.sin(a) * r)
        .addScaledVector(ridge, radius * Math.cos(a) * r)
      return [t.x, t.y, t.z]
    }
    return { emit, ny: up.y, nx: side.y }
  })
  for (let i = 1; i < rings.length; i++) {
    const p = rings[i - 1],
      q = rings[i]
    for (let j = 0; j < 5; j++) {
      const m = j * Math.PI * 0.4,
        a = m - Math.PI * 0.2,
        b = m + Math.PI * 0.2
      const exposure = (p.ny + q.ny) * 0.5 * Math.cos(m) + (p.nx + q.nx) * 0.5 * Math.sin(m)
      if (!snowFree && exposure > 0.36 && path[i - 1][1] > 0.036) {
        const w = p.emit(m, 1.21),
          v = q.emit(m, 1.26)
        k.quad(p.emit(a), w, v, q.emit(a), frost)
        k.quad(w, p.emit(b), q.emit(b), v, 0xf4f8fe)
      } else k.quad(p.emit(a), p.emit(b), q.emit(b), q.emit(a), color, Surface.Bark)
    }
  }
}
function trunk(
  k: WorldKit,
  h: number,
  r: number,
  tip: number,
  close: boolean,
  white: number,
  color = 0x655143,
  surface = Surface.Bark,
) {
  if (close) {
    k.cylinder(0, h / 2 - 0.016, 0, tip, r, h + 0.06, 9, color, 0, 0, 0, surface)
    if (white)
      k.cylinder(
        0,
        white / 2,
        0,
        r + ((tip - r) * white) / h + 0.012,
        r + 0.014,
        white,
        9,
        0xd0d3cc,
        0,
        0,
        0,
        Surface.Bark,
      )
    rootSnow(k, r)
  } else {
    const shoulder = r + ((tip - r) * white) / h
    trunkProfile(k, h, shoulder, tip, color, white)
    if (white) trunkProfile(k, white, r, shoulder, 0xd0d3cc)
  }
}

// High clear stem and radiating scaffold with staggered lateral lobes.
// Keep every lobe when viewed from the library, even beyond the detail band.
function avenueTree(k: WorldKit, close: boolean, distant: boolean) {
  trunk(k, 5.32, 0.283, 0.109, close, 0, 0x625144)
  for (let i = 0; i < 9; i++) {
    const t = i / 8,
      a = i * 2.398 + 0.13 * Math.cos(i * 3)
    const d = (2.56 - 1.26 * t * t) * (1 + 0.085 * Math.sin(4.3 * i))
    const y = 2.71 + 3.07 * t + 0.18 * Math.sin(5.1 * i)
    const joint: Point = [0, 2.59 + 1.49 * t, 0]
    const bend = polar(a + 0.17, d * 0.57, y + 0.57)
    const head = polar(a, d, y + 1.79)
    const thick = 0.158 - 0.072 * t
    if (close) {
      limb(k, joint, bend, thick, thick * 0.71, 0x635044, true)
      limb(k, bend, head, thick * 0.73, 0.039, 0x5a4838, true)
      limb(k, bend, polar(a + 0.8, d * 0.84, y + 1.47), thick * 0.6, 0.023, 0x665241, true)
    } else if (distant)
      k.triangle([0, joint[1] - 0.13, 0], [0, joint[1] + 0.13, 0], head, 0x5a473d, Surface.Bark)
    else limb(k, joint, head, thick, 0.047, 0x5a473d, false)
    leafyCluster(
      k,
      head[0],
      y,
      head[2],
      (1.96 + 0.17 * Math.sin(i)) * (distant ? 1.1 : 1),
      4.19,
      a,
      i % 2 ? 0xf3eddc : 0xf2fcf0,
      Surface.Leaves,
      close ? 3 : distant ? 1 : 2,
    )
    const [px, , pz] = polar(a + 0.91, d * 0.77, 0)
    if (!distant && (close || i % 3 !== 0))
      leafyCluster(k, px, y + 0.39, pz, 1.93, 3.94, a + 0.63, 0xe4f1ec, Surface.Leaves, close ? 3 : 1)
  }
  leafyCluster(k, 0, 5.98, 0, 2.49, 4.14, 0.38, 0xffffff)
}

// Pin the first and last twigs to the same limbs in both meshes.
function twigs(k: WorldKit, p: Point, tip: Point, angle: number, width: number) {
  const x = Math.cos(angle) * width,
    z = Math.sin(angle) * width
  const edge = (q: Point, s: number): Point => [q[0] + x * s, q[1] - 0.047, q[2] + z * s]
  k.quad(edge(p, -0.82), edge(p, 0.82), edge(tip, 1.14), edge(tip, -1.14), 0xffffff, Surface.Twigs)
}

// Winter forms are determined by their scaffold, not by leaf colour.
// All heights are in a ten-unit tree. The same first-order limbs appear in
// both distance levels. Only fine spurs and the roundness of wood change.
type WinterHabit = 'plane' | 'columnar' | 'ginkgo' | 'orchard' | 'magnolia' | 'peach' | 'pear' | 'redbud'
type Branching = {
  wood: number
  trunk: number
  base: number
  tip: number
  painted: number
  count: number
  // [first fork, last fork, lower reach, upper reach, elbow spread,
  //  elbow rise, lowest tip, highest tip, limb radius, fine spray half-width]
  limbs: [number, number, number, number, number, number, number, number, number, number]
}
const branches: Record<WinterHabit, Branching> = {
  plane: {
    wood: 0x88785f,
    trunk: 5.12,
    base: 0.352,
    tip: 0.11,
    painted: 0,
    count: 7,
    limbs: [3.04, 5.08, 3.57, 1.76, 0.46, 0.38, 6.07, 8.91, 0.192, 1.61],
  },
  columnar: {
    wood: 0x69615a,
    trunk: 9.67,
    base: 0.194,
    tip: 0.032,
    painted: 0.89,
    count: 12,
    limbs: [2.21, 8.51, 1.16, 0.62, 0.33, 0.26, 5.88, 9.64, 0.092, 0.66],
  },
  ginkgo: {
    wood: 0x806955,
    trunk: 9.24,
    base: 0.232,
    tip: 0.052,
    painted: 1.38,
    count: 8,
    limbs: [2.38, 7.51, 2.88, 0.94, 0.74, 0.36, 5.05, 9.06, 0.132, 1.13],
  },
  orchard: {
    wood: 0x665145,
    trunk: 2.59,
    base: 0.297,
    tip: 0.201,
    painted: 1.42,
    count: 6,
    limbs: [1.72, 2.48, 3.68, 2.37, 0.53, 0.29, 6.68, 8.61, 0.185, 1.66],
  },
  magnolia: {
    wood: 0x806f61,
    trunk: 4.48,
    base: 0.273,
    tip: 0.152,
    painted: 1.59,
    count: 7,
    limbs: [2.16, 4.35, 3.27, 2.21, 0.44, 0.32, 6.54, 8.89, 0.161, 1.36],
  },
  peach: {
    wood: 0x744c40,
    trunk: 1.78,
    base: 0.304,
    tip: 0.215,
    painted: 1.13,
    count: 4,
    limbs: [0.99, 1.71, 4.12, 2.46, 0.71, 0.18, 6.18, 8.99, 0.202, 1.75],
  },
  pear: {
    wood: 0x5b493a,
    trunk: 5.25,
    base: 0.278,
    tip: 0.111,
    painted: 2.11,
    count: 7,
    limbs: [2.06, 5.12, 3.34, 1.96, 0.61, 0.37, 6.83, 8.82, 0.16, 1.15],
  },
  redbud: {
    wood: 0x66433c,
    trunk: 0.75,
    base: 0.199,
    tip: 0.157,
    painted: 0,
    count: 10,
    limbs: [0.13, 0.61, 3.21, 1.19, 0.32, 0.43, 6.23, 8.91, 0.101, 1.04],
  },
}
function winter(k: WorldKit, kind: WinterHabit, close: boolean, distant: boolean) {
  const { wood, trunk: h, base, tip, painted, count, limbs } = branches[kind]
  const [y0, y1, d0, d1, spread, rise, h0, h1, thick, width] = limbs
  const tall = kind === 'columnar' || kind === 'ginkgo'
  const shrub = kind === 'redbud'
  const pear = kind === 'pear'
  const peach = kind === 'peach'
  trunk(k, h, base, tip, close, painted, wood, kind === 'plane' ? Surface.PatchBark : Surface.Bark)
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1),
      a = i * 2.396 + 0.21 * Math.sin(i * 4.63)
    const y = lerp(y0, y1, u)
    const d = lerp(d0, d1, u) * (1 + 0.099 * Math.sin(i * 7.49))
    const z = lerp(h0, h1, u) + 0.24 * Math.cos(i * 2.89)
    const root: Point = [0, y, 0]
    const bend = (peach ? 0.24 : shrub ? 0.14 : 0.2) * Math.cos(4 * i)
    const elbow = polar(
      a + bend,
      d * (spread + 0.063 * Math.cos(i * 7)),
      lerp(y, z, rise + 0.061 * Math.sin(i * 3.71)),
    )
    const end = polar(a, d, z)
    const gauge = thick * (1 - 0.5 * u)
    const along = (p: Point, q: Point, s: number): Point => [
      lerp(p[0], q[0], s),
      lerp(p[1], q[1], s),
      lerp(p[2], q[2], s),
    ]
    const knuckle = polar(a + bend * 0.84, d * (spread - 0.15), lerp(y, elbow[1], 0.61))
    const wrist = polar(a - bend * 0.31, d * (0.84 + 0.05 * Math.sin(i * 3.4)), lerp(elbow[1], z, 0.55))
    const turn = along(elbow, wrist, 0.32)
    // Round the bend into the rising leader, preserving its pruning height.
    const arc = along(along(knuckle, elbow, 0.7), turn, 0.3)
    if (close) {
      if (tall || shrub)
        bough(
          k,
          [
            [root, gauge],
            [elbow, gauge * 0.71],
            [wrist, gauge * 0.47],
            [end, gauge * 0.19],
          ],
          wood,
        )
      else
        bough(
          k,
          [
            [root, gauge],
            [knuckle, gauge * 0.84],
            [arc, gauge * 0.71],
            [turn, gauge * 0.59],
            [wrist, gauge * 0.43],
            [end, gauge * 0.19],
          ],
          wood,
        )
    } else if (!tall && !distant) {
      limb(k, root, elbow, gauge, gauge * 0.71, wood, false)
      limb(k, elbow, end, gauge * 0.7, gauge * 0.19, wood, false)
    } else {
      k.triangle([0, y - 0.11, 0], [0, y + 0.157, 0], elbow, wood, Surface.Bark)
      k.triangle(
        [elbow[0], elbow[1] - 0.076, elbow[2]],
        [elbow[0], elbow[1] + 0.12, elbow[2]],
        end,
        wood,
        Surface.Bark,
      )
    }
    const twigTip = polar(a, d * 1.12, Math.min(10.24, z + (tall ? 1.58 : 1.9)))
    twigs(k, tall || shrub || !close ? elbow : arc, twigTip, a + 0.17, width)
    const junction = tall || shrub || !close ? elbow : arc
    const split = a + (tall ? 0.48 : peach ? 0.93 : 0.72)
    const fork = polar(split, d * 0.96, z - 0.56 + 0.32 * Math.sin(i * 2.81))
    if (close) {
      const mid = polar(a + (split - a) * 0.61, d * (peach ? 0.87 : 0.81), lerp(elbow[1], fork[1], 0.38))
      if (tall || shrub) limb(k, elbow, fork, gauge * 0.52, 0.018, wood, true)
      else
        bough(
          k,
          [
            [junction, gauge * 0.54],
            [mid, gauge * 0.38],
            [fork, 0.018],
          ],
          wood,
        )
      if (!tall && (!shrub || i % 2 === 0)) {
        // Short shoots grow off the lower fork. Peaches carry long, splayed
        // new growth and redbud stems keep a tighter, ascending habit.
        const tip = polar(a + 0.25, d * (peach ? 1.14 : 0.94), lerp(elbow[1], z, 0.74))
        limb(k, mid, tip, gauge * 0.23, 0.012, wood, true)
        twigs(k, mid, tip, a + 1.68, width * 0.65)
        twigs(k, wrist, polar(a + 0.61, d * 1.08, z + 0.43), a + 1.12, width * 0.68)
      }
    }
    twigs(
      k,
      tall || shrub || !close ? elbow : arc,
      polar(split, d * 1.13, Math.min(10.15, z + 0.87)),
      split + 0.51,
      width * 0.94,
    )
    if (!shrub && !tall && !distant) {
      const spur = polar(a - 0.85, d * 0.84, z - 0.87)
      if (close) {
        const base = polar(a - 0.35, d * 0.75, lerp(elbow[1], spur[1], 0.44))
        bough(
          k,
          [
            [junction, gauge * 0.42],
            [base, gauge * 0.29],
            [spur, 0.016],
          ],
          wood,
        )
        if (peach || kind === 'magnolia') {
          twigs(k, base, polar(a - 1.05, d * 0.8, z + 0.45), a - 0.89, width * 0.74)
          const low = polar(a - 0.84, d * 0.62, elbow[1] + 1.22)
          limb(k, knuckle, low, 0.056, 0.018, wood, true)
          twigs(k, knuckle, polar(a - 0.88, d * 0.81, low[1] + 1.61), a - 0.48, width * 0.68)
        }
      }
      twigs(k, tall || shrub || !close ? elbow : arc, polar(a - 0.85, d, z + 0.73), a + 1.39, width * 0.82)
    }
    if (pear) {
      // Short spurs along an upright, whitewashed central leader, as distinct
      // from the low spreading arms of the flowering peaches on the lake.
      const lateral = polar(a + 0.47, d * 1.1, z + 0.18)
      limb(k, end, lateral, 0.049, 0.025, wood, close)
      for (let j = 1; j <= 3; j++) {
        const start: Point = [
          lerp(end[0], lateral[0], j / 3),
          lerp(z, lateral[1], j / 3),
          lerp(end[2], lateral[2], j / 3),
        ]
        const shoot: Point = [
          start[0] + 0.13 * Math.cos(i + j),
          start[1] + 0.48 + 0.1 * j,
          start[2] + 0.16 * Math.sin(i + j),
        ]
        if (close) limb(k, start, shoot, 0.032, 0.009, wood, true)
        twigs(k, start, shoot, a + 0.89 * j, 0.39)
      }
    }
    if (close) {
      const shoot = polar(a - 0.126, d * 1.06, Math.min(9.72, z + 0.87))
      limb(k, end, shoot, 0.043, 0.012, wood, true)
      twigs(k, end, polar(a - 0.56, d * 1.11, Math.min(10.17, z + 1.47)), a - 0.53, width * 0.61)
      if (!tall) {
        const highTip = polar(a + 0.18, d * 1.09, Math.min(10.23, z + 1.53))
        twigs(k, end, highTip, a + 1.06, width * 0.68)
        twigs(k, fork, polar(split - 0.09, d, Math.min(z + 1.17, 10.12)), split - 1.28, width * 0.62)
        if (peach) {
          const tip = polar(a - 0.25, d * 1.12, Math.min(z + 1.5, 10.11))
          twigs(k, shoot, tip, a + 1.39, width * 0.51)
          twigs(k, end, tip, a - 0.23, width * 0.51)
        }
      }
      if (kind === 'magnolia') {
        for (const p of [shoot, fork, end]) {
          const bud: Point = [p[0] + 0.17 * Math.cos(a), p[1] + 0.32, p[2] + 0.17 * Math.sin(a)]
          limb(k, p, bud, 0.028, 0.019, wood, true)
          k.pebble(bud[0], bud[1], bud[2], 0.061, 0.121, 0.067, 0x9c8769)
        }
      }
    }
  }
}

// An evergreen tea olive branches very low. Several stems support separate
// rounded lobes around a dense core. No autumn flowers in this winter scene.
function teaOlive(k: WorldKit, close: boolean) {
  trunk(k, 1.36, 0.36, 0.24, close, 0, 0x685644)
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4
    const bend = polar(a, 1.05, 2.7 + 0.36 * Math.sin(5 * a))
    const head = polar(a + 0.18, 2.66, 4.87 + 0.81 * Math.sin(a))
    const foot: Point = [0, 0.75 + 0.117 * i, 0]
    if (close) {
      bough(
        k,
        [
          [foot, 0.22],
          [polar(a - 0.26, 0.48, 1.8 + 0.1 * Math.sin(a)), 0.186],
          [bend, 0.145],
          [head, 0.063],
        ],
        0x705b46,
      )
      limb(k, bend, polar(a + 0.23, 2.87, 3.33 + 0.33 * Math.sin(a)), 0.082, 0.032, 0x685742, true)
      limb(k, bend, polar(a - 0.55, 1.7, 5.84), 0.094, 0.049, 0x6a5845, true)
    } else limb(k, foot, bend, 0.203, 0.146, 0x73604c, false)
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 2.43
    const [x, , z] = polar(a, 1.32, 0)
    leafyCluster(k, x, 2.45, z, 1.96, 4.76, a, 0xb6c8bd, Surface.Osmanthus, close ? 3 : 1)
  }
  // Offset crown centres vertically as well as radially. The lower branches
  // remain legible under the outer curtain of evergreen foliage.
  for (let j = 0; j < 16; j++) {
    const a = j * 2.397
    const lift = ((j * 7) % 16) / 15
    const d = (2.74 - 0.92 * lift * lift) * (1 + 0.12 * Math.sin(3.21 * j))
    const [x, y, z] = polar(a, d, 2.12 + 3.12 * lift + 0.52 * Math.cos(2.06 * j))
    leafyCluster(
      k,
      x,
      y,
      z,
      2.04 + 0.22 * Math.cos(a),
      4.37 + 0.4 * lift,
      a,
      j % 3 === 1 ? 0xe2efdd : 0xffffff,
      Surface.Osmanthus,
      close ? 3 : 2,
    )
    if (close && lift < 0.75) {
      const [px, py, pz] = polar(a + 0.27, d + 0.77, y + 0.57)
      leafyCluster(k, px, py, pz, 1.09, 2.55, a + 0.55, 0xf5f9e9, Surface.Osmanthus)
    }
  }
  leafyCluster(k, 0, 5.87, 0, 2.67, 4.24, 0.69, 0xffffff, Surface.Osmanthus)
}

// A clipped shrub has a continuous coloured core under the fine leaf fringe.
// The irregular snow shelf is inside the crown contour, not a white second ball.
export function topiary(
  k: WorldKit,
  x: number,
  y: number,
  z: number,
  rx: number,
  h: number,
  rz: number,
  tint: number,
  phase: number,
  close = true,
) {
  const count = close ? 14 : 7
  const point = (j: number, r: number, t: number): Point => {
    const a = phase + (j * Math.PI * 2) / count
    const w = r * (1 + 0.032 * Math.cos(5 * a) + 0.021 * Math.sin(3 * a))
    const bulge = 0.029 * Math.sin(3 * a + 0.44) + 0.017 * Math.cos(5 * a + 1.28)
    return [x + rx * w * Math.sin(a), y + (t + bulge * r) * h, z + rz * w * Math.cos(a)]
  }
  for (let j = 0; j < count; j++) {
    const at = (r: number, t: number) => point(j, r, t)
    const next = (r: number, t: number) => point(j + 1, r, t)
    // The irregular boundary separates the green sides and snow-loaded cap.
    const rise = 0.77 + 0.071 * Math.sin(phase + 2.23 * j)
    const end = 0.77 + 0.071 * Math.sin(phase + 2.23 * ((j + 1) % count))
    k.quad(at(0.35, 0.026), next(0.35, 0.026), next(0.83, 0.18), at(0.83, 0.18), tint)
    k.quad(at(0.83, 0.18), next(0.83, 0.18), next(0.96, 0.47), at(0.96, 0.47), tint)
    k.quad(at(0.96, 0.47), next(0.96, 0.47), next(0.84, end), at(0.84, rise), tint)
    k.quad(at(0.84, rise), next(0.84, end), next(0.51, 0.923), at(0.51, 0.923), snowFree ? 0x596f3e : frost)
    k.triangle(at(0.51, 0.923), next(0.51, 0.923), [x, y + h, z], snowFree ? 0x607846 : 0xf5f8fc)
    const q = (t: number, r: number, v: number) => point(j + t, r, v)
    const stagger = 0.084 * Math.cos(j * 4.59 + phase)
    k.quad(
      q(-1, 0.93, 0.115),
      q(1, 0.93, 0.135),
      q(0.83, 1.06, 0.73 + stagger),
      q(-0.83, 1.06, 0.74 + stagger),
      tint,
      Surface.Sheltered,
    )
    k.quad(
      q(-0.97, 1.1, 0.41 + stagger),
      q(0.97, 1.1, 0.45 + stagger),
      q(0.91, 0.69, 0.947),
      q(-0.91, 0.69, 0.96),
      tint,
      Surface.Clipped,
    )
    if (close) {
      k.quad(
        q(-0.77, 0.71, 0.039),
        q(0.83, 0.71, 0.056),
        q(1.13, 1.02, 0.45),
        q(-1.13, 1.02, 0.48),
        tint,
        Surface.Sheltered,
      )
      k.quad(
        q(-1.35, 0.88, rise),
        q(1.35, 0.9, end),
        q(1.33, 0.27, 1.03),
        q(-1.33, 0.24, 1.02),
        tint,
        Surface.Clipped,
      )
    }
  }
}
// Short fans with pleated snow-bearing upper ribs, grouped behind the west
// gate. The fan shape is visible in the flight, the species remains open.
function fanPalm(k: WorldKit, close: boolean) {
  trunk(k, 6.38, 0.26, 0.32, close, 0, 0x584333)
  if (close) {
    // Old petiole bases spiral up the fibrous trunk.
    for (let i = 0; i < 34; i++) {
      const a = i * 2.397,
        h = 1.94 + i * 0.122,
        r = 0.29 + 0.012 * h
      k.triangle(
        polar(a - 0.61, r, h + 0.03),
        polar(a + 0.61, r, h + 0.03),
        polar(a + 0.14, r + 0.105 + 0.045 * Math.sin(i), h + 0.29),
        i % 2 ? 0x77573b : 0x937355,
        Surface.Bark,
      )
    }
  }
  const blades = close ? 15 : 7
  for (let j = 0; j < 15; j++) {
    const a = j * 2.399,
      dx = Math.cos(a),
      dz = Math.sin(a)
    const t = j / 14,
      reach = 1.01 - t * 0.57
    const y = 5.94 + t * 1.65 + 0.15 * Math.sin(a * 3.1),
      base = polar(a, reach, y)
    limb(k, [0, 5.09 + t * 0.85, 0], base, 0.084, 0.054, 0x776c40, close)
    const point = (u: number, l: number, fold: number): Point => {
      const v = Math.cos(u)
      const span = Math.sin(u) * l * 1.8
      const r = reach + v * l * (1.98 - t * 1.07)
      const droop = Math.max(0, l - 0.65) ** 2 * 4
      return [r * dx - dz * span, y + v * l * (3.3 * t - 0.64) + fold - droop * 0.37, r * dz + dx * span]
    }
    for (let b = 0; b < blades; b++) {
      const u = (b / blades) * 2.22 - 1.11,
        v = ((b + 1) / blades) * 2.22 - 1.11,
        m = (u + v) * 0.5
      const color = (b + j) % 3 ? 0x385f40 : 0x617643
      const shoulder = point(m, 0.67, 0.045)
      const heavy = j > 3 && j < 12 && Math.sin(5.12 * j + 1.51 * b) > 0.29
      const p = point(u, 0.63, -0.038),
        q = point(v, 0.63, -0.038)
      if (!close) {
        k.triangle(base, p, q, heavy && !snowFree ? frost : color)
        k.triangle(p, point(m, 1.04, -0.075), q, color)
        continue
      }
      k.triangle(base, p, shoulder, heavy && !snowFree ? frost : color)
      k.triangle(base, shoulder, q, heavy ? 0xdbe8ef : 0x456849)
      const end = point(m, 0.995 + 0.087 * Math.cos(13.86 * j + b * 4.14), -0.075)
      k.triangle(p, end, shoulder, color)
      k.triangle(shoulder, end, q, b % 5 === 1 ? 0x4d6f40 : 0x3b5831)
    }
  }
}
// Dense, fine drooping foliage visible behind the south forecourt. A clump
// is a measured patch of canopy, not a botanical identification or stem count.
function thicket(k: WorldKit, close: boolean) {
  if (close) rootSnow(k, 0.32)
  for (let j = 0; j < 9; j++) {
    const a = j * 2.396,
      d = 2.57 + 0.36 * Math.sin(5.18 * j),
      y = 2.92 + 1.36 * Math.sin(j * 1.53)
    const foot = polar(a, 0.18, -0.06),
      shoulder = polar(a + 0.14, d * 0.39, y + 0.11),
      head = polar(a, d, y + 1.9)
    if (close) {
      bough(
        k,
        [
          [foot, 0.083],
          [shoulder, 0.059],
          [head, 0.023],
        ],
        0x495236,
      )
      limb(k, shoulder, polar(a + 0.41, d * 0.9, y + 1.32), 0.044, 0.018, 0x586039, true)
    } else k.triangle(foot, polar(a, 0.32, 0.04), head, 0x495236, Surface.Bark)
    const [u, , v] = polar(a, d, 0)
    leafyCluster(
      k,
      u,
      y - 1.19,
      v,
      2.57,
      5.94,
      a,
      j % 2 ? 0xd1dcce : 0xf4f4e2,
      Surface.Thicket,
      close ? 3 : 1,
    )
    const [lx, , lz] = polar(a + 0.31, d * 0.88, 0)
    if (close || j % 2)
      leafyCluster(k, lx, y - 1.06, lz, 2.37, 4.79, a + 0.59, 0xe1e6d9, Surface.Thicket, close ? 2 : 1)
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 2.47,
      [x, , z] = polar(a, 1.5, 0)
    leafyCluster(k, x, 3.33 + i * 0.35, z, 2.93, 6.35, a, 0xffffff, Surface.Thicket, close ? 3 : 2)
  }
}
export function specimen(
  k: WorldKit,
  kind: WinterHabit | 'thicket' | 'broadleaf' | 'osmanthus' | 'globe' | 'fanPalm' | 'greenBall',
  close: boolean,
  distant = false,
) {
  if (kind === 'broadleaf') avenueTree(k, close, distant)
  else if (kind === 'osmanthus') teaOlive(k, close)
  else if (kind === 'thicket') thicket(k, close)
  else if (kind === 'fanPalm') fanPalm(k, close)
  else if (kind === 'greenBall') topiary(k, 0, 0, 0, 5, 10, 5, 0x496238, 0.17, close)
  else if (kind === 'globe') topiary(k, 0, 0, 0, 5, 10, 5, 0x7e4134, 0.83, close)
  else winter(k, kind, close, distant)
}
