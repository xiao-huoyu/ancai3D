import {
  courtBeds,
  gardenBeds,
  gardenHalf,
  gardenWalk,
  gardenY,
  waterY,
  island,
  islandRim,
  jetty,
  sideOfJetty,
  timberHalf,
  willows,
} from '../data/minghu'
import type { XZ } from '../data/geometry'
import { islandWell } from '../data/planting'
import { randomSeed } from '../engine/random'
import { Surface, type Point, type WorldKit } from './kit'
import { lake } from '../data/campus'
import { littoral, easternPath } from './lake-banks'
import { banks } from './lake-quay'
import { centreBridge } from './lake-crossing'
import { leafyCluster } from './sprays'
import { bough } from './specimen'
import { rootSnow } from './pine'
import { snow } from './facade'
import { snowFree } from '../data/scenery'

function plantedCourt(k: WorldKit) {
  const rand = randomSeed(543)
  k.place()
  for (const { x, z, w, d, outer } of courtBeds) {
    k.box(x, 0.16, z, w, 0.32, d, 0x988978)
    k.box(x, 0.34, z, w + 0.04, 0.082, d + 0.04, snow)
    k.box(x, 0.424, z, w - 0.31, 0.15, d - 0.31, 0x55463b)
    k.box(x, 0.515, z, w - 0.38, 0.046, d - 0.38, snowFree ? 0x645743 : 0xe4edf1)
    const n = Math.ceil(d / 0.61)
    for (let i = 0; i < n; i++) {
      const v = z + ((i + 0.5 - n / 2) * (d - 0.39)) / n
      for (const s of [-1, 1]) {
        leafyCluster(
          k,
          x + w * 0.203 * s,
          0.374,
          v,
          w * 0.39,
          0.598 + 0.19 * rand(),
          i * 2.51,
          outer ? 0xd6ca98 : 0xa29571,
        )
      }
    }
  }
}

function timberPath(k: WorldKit) {
  k.place()
  const rail = (d: number) => sideOfJetty(d)
  const left = rail(timberHalf),
    right = rail(-timberHalf)
  const point = (a: XZ, b: XZ, t: number, h = 0): Point => {
    const x = a[0] + t * (b[0] - a[0]),
      z = a[1] + t * (b[1] - a[1])
    return [x, h + island.h * Math.min(1, Math.max(0, (x + z - 116) / 6)), z]
  }
  for (let i = 1; i < jetty.length; i++) {
    const a = left[i - 1],
      b = left[i],
      c = right[i - 1],
      d = right[i]
    const n = [0, 48, 24, 35][i]
    for (let j = 0; j < n; j++) {
      const u = j / n,
        v = (j + 1) / n
      k.quad(
        point(a, b, u, 0.008),
        point(a, b, v, 0.008),
        point(c, d, v, 0.008),
        point(c, d, u, 0.008),
        [0xa47558, 0xc68b62, 0xbb815b, 0xc09171, 0xbb875f][j % 5],
      )
    }
    for (const [a, b] of [
      [left[i - 1], left[i]],
      [right[i - 1], right[i]],
    ]) {
      const dx = b[0] - a[0],
        dz = b[1] - a[1]
      const len = Math.hypot(dx, dz),
        count = Math.ceil(len / 2)
      for (let j = 0; j <= count; j++) {
        const [u, h, v] = point(a, b, j / count)
        if (j % 2 === 0) k.box(u, (h + waterY) / 2 - .061, v, .197, h - waterY + .12, .197, 0x503d30)
        k.box(u, h + 0.416, v, 0.156, 0.85, 0.156, 0x79513e)
        k.box(u, h + 0.889, v, 0.195, 0.096, 0.195, snow)
      }
      // The first span rises gently from the bank. Its rails follow the same grade.
      const split = i === 1 ? (3 / (dx + dz)) * 2 : 1
      for (const [from, to] of split === 1
        ? [[0, 1]]
        : [
          [0, split],
          [split, 1],
        ]) {
        const [x, , z] = point(a, b, (from + to) / 2)
        const start = point(a, b, from)[1],
          end = point(a, b, to)[1],
          d = len * (to - from)
        k.place(x, (start + end) / 2, z, -Math.atan2(dz, dx))
        k.box(0, -.106, 0, Math.hypot(d, end - start) + .083, .217, .202, 0x5c4537, 0, 0, Math.atan2(end - start, d))
        for (const h of [0.113, 0.37, 0.78, 0.86])
          k.box(
            0,
            h,
            0,
            Math.hypot(d, end - start) + (h === 0.86 ? 0.053 : 0.02),
            h === 0.86 ? 0.055 : 0.114,
            h === 0.86 ? 0.174 : 0.144,
            h === 0.86 ? snow : 0x93583a,
            0,
            0,
            Math.atan2(end - start, d),
          )
        k.place()
      }
    }
  }
}

function winterIsland(k: WorldKit, mobile: boolean) {
  k.place()
  littoral(k, islandRim, mobile, true)
  const { x, z, h } = island
  const rand = randomSeed(2408)
  for (const [i, [a, b]] of islandRim.entries()) {
    const [c, d] = islandRim[(i + 1) % islandRim.length]
    k.triangle([x, h, z], [c, h, d], [a, h, b], snowFree ? 0x868759 : i % 4 ? 0xeff4f8 : 0xebf1fa)
    k.quad([a, waterY - .08, b], [c, waterY - .08, d], [c, h, d], [a, h, b], 0x81796d, Surface.QuayStone)
    if (a < -34 && b < 202) continue
    const s = .51 + .31 * Math.sin(i * 4.3)
    k.pebble(a, .04, b, .62 + s * .54, .29 + s * .24, .58 + s * .29, i % 3 ? 0x8e877e : 0x777466)
    const f = (a - x) * .041, g = (b - z) * .032
    k.pebble(a + f, -.37, b + g, .72 + s * .41, .45 + s * .42, .83, 0x786e64)
  }
  // Low snow-covered edging around the visibly open crown. This is part
  // of the paving and remains traversable. Keep the old willow pins.
  const circle = islandWell
  const edge = (i: number, r: number, y: number): Point => [
    circle.x + r * Math.cos((i * Math.PI) / 18),
    h + y,
    circle.z + r * Math.sin((i * Math.PI) / 18),
  ]
  for (let i = 0; i < 36; i++) {
    const r = circle.r
    k.triangle([circle.x, h + 0.019, circle.z], edge(i + 1, r, 0.018), edge(i, r, 0.018), snowFree ? 0xb0a89a : 0xc5d1db)
    k.quad(
      edge(i, r - 0.61, 0.045),
      edge(i + 1, r - 0.61, 0.045),
      edge(i + 1, r, 0.048),
      edge(i, r, 0.048),
      i > 29 || i < 6 ? 0x994d4b : snowFree ? 0xaea79a : 0xe3e8ef,
    )
    k.quad(
      edge(i, r - 0.62, 0.044),
      edge(i + 1, r - 0.62, 0.044),
      edge(i + 1, r - 0.47, 0.063),
      edge(i, r - 0.47, 0.063),
      snow,
    )
  }
  for (const [i, [u, v]] of [
    [-33.1, 198.7],
    [-31.8, 199.1],
    [-30.5, 199.4],
    [-29.3, 200.1],
    [-28, 201.1],
    [-29.8, 198.33],
    [-28.4, 199.12],
    [-27.4, 199.93],
  ].entries()) {
    k.box(u, h + 0.018, v, 1.09, 0.052, 0.69, 0xc7d0dc, 0, -0.277 - i * 0.038)
  }
  for (const [i, [x, z]] of willows.entries()) {
    const scale = 0.75 + rand() * 0.51
    k.place(x, h, z, 0, scale)
    const mound = (r: number, f: number, y: number): Point => [r * Math.cos(f), y, r * Math.sin(f) * 0.78]
    for (let n = 0; n < 12; n++) {
      const a = (n * Math.PI) / 6,
        b = a + Math.PI / 6
      k.triangle([0, 0.024, 0], mound(2.3, b, 0.014), mound(2.3, a, 0.014), snowFree ? 0x7d8057 : n % 3 ? 0xcdd9e5 : 0xc9d7e3)
      k.triangle([0, 0.04, 0], mound(0.93, b, 0.031), mound(0.93, a, 0.031), snowFree ? 0x72624b : 0xaebfcf)
      if (n % 3 === 0) k.pebble(0.29 * Math.cos(a), 0.11, 0.29 * Math.sin(a), 0.35, 0.205, 0.33, 0x776254)
    }
    rootSnow(k, 0.37)
    k.cylinder(0, 1.6, 0, 0.19, 0.37, 3.2, 8, 0x665045)
    for (let j = 0; j < 12; j++) {
      k.place(x, h, z, (j / 12) * 2 * Math.PI + i * 2, scale)
      const top = 4.4 + rand() * 2.74,
        r = 1.42 + rand() * 1.27
      // Preserve the original reach and the drooping tips for each willow.
      // A taper around the arch keeps the snow on top as the branch turns.
      const turn = 0.31 * Math.sin(2 * i + 3.51 * j)
      const root: Point = [0, 2.14 + 0.29 * Math.cos(j * 1.47), 0]
      const lift: Point = [r * 0.39, 2.4 + (top - 2.4) * 0.55, -turn * 0.58]
      const shoulder: Point = [r * 0.77, top - 0.45, -turn * 0.21]
      const crest: Point = [r + 0.27, top + 0.065, turn * 0.3]
      const twig: Point = [r + 1.06, top - 0.11 + turn * 0.46, turn]
      bough(
        k,
        [
          [root, 0.157],
          [lift, 0.127],
          [shoulder, 0.085],
          [[r, top, 0], 0.073],
          [crest, 0.064],
          [twig, 0.038],
          [[r + 1.41, top - 0.59 + turn * 0.57, turn * 1.24], 0.017],
        ],
        0x765845,
      )
      const support: Point = [r + 0.19, top - 0.43, -turn * 1.37]
      bough(
        k,
        [
          [lift, 0.063],
          [support, 0.044],
          [[r + 0.72, top - 0.56, -turn * 1.86], 0.023],
        ],
        0x78604a,
      )
      // Curved switches share the wood above. Keep the seed consumption
      // identical, so changing a tip cannot displace any later tree or rock.
      for (let t = 0; t < 5; t++) {
        const u = r + 0.56 + rand(),
          v = (rand() - 0.5) * 1.31,
          drop = 1.3 + rand() * (top - 2.6)
        const origin = t === 0 ? support : t % 2 === 0 ? crest : twig
        const branch = (start: Point, end: Point, bend: number, size: number, tint: number) => {
          const a = Math.sin(j + 2.1 * t),
            b = Math.cos(j + 2.1 * t)
          const point = (s: number, side: number): Point => {
            const curve = 4 * s * (1 - s)
            const w = size * (1 - 0.83 * s) * side
            return [
              start[0] + s * (end[0] - start[0]) + curve * bend * 0.74 + a * w,
              start[1] + s * (end[1] - start[1]) + 0.126 * curve,
              start[2] + s * (end[2] - start[2]) + curve * bend * 0.35 + b * w,
            ]
          }
          const segments = mobile ? 2 : 3
          for (let n = 0; n < segments; n++) {
            k.quad(point(n / segments, -1), point(n / segments, 1), point((n + 1) / segments, 1), point((n + 1) / segments, -1), tint)
          }
          return point(1 / 3, 0)
        }
        const tint = t % 2 ? 0x947d4e : 0x806742
        const split = branch(origin, [u, top - drop, v], 0.17 + 0.12 * Math.sin(j + t), 0.033, tint)
        if (!mobile || t % 2 === 1) branch(split, [u + 0.19, top - drop * 0.93, v + 0.21], 0.084, 0.018, 0xae935c)
        if ((!mobile && t % 2 === 0) || t === 2) branch(split, [u - 0.24, top - drop * 0.81, v - 0.25], 0.061, 0.016, 0x937646)
      }
    }
  }
}

function stoneGarden(k: WorldKit) {
  k.place()
  const rand = randomSeed(9304)
  // Offset both sides to the intersections of successive right-angle sections.
  // Adjacent strips thus share a seam instead of drawing through one another.
  function border(i: number, side: number): Point {
    const [x, z] = gardenWalk[i]
    const [u, v] = gardenWalk[i - 1] ?? [x, z],
      [a, b] = gardenWalk[i + 1] ?? [x, z]
    const px = x - side * (Math.sign(z - v) + Math.sign(b - z))
    const pz = z + side * (Math.sign(x - u) + Math.sign(a - x))
    return [px, 0.009 + gardenY(x, z), pz]
  }
  for (let i = 1; i < gardenWalk.length; i++) {
    const [u, v] = gardenWalk[i - 1],
      [a, b] = gardenWalk[i]
    const length = Math.hypot(a - u, b - v)
    const intervals = Math.max(4, Math.round(length / 1.09))
    const at = (side: number, t: number): Point => {
      const cx = u + t * (a - u),
        cz = v + t * (b - v)
      // Carry the bevel across the two end stones only. All other joints
      // are perpendicular to the walkway, even between a pair of turns.
      const dx = (a - u) / length,
        dz = (b - v) / length
      const [x, , z] = border(i - 1, side),
        [endX, , endZ] = border(i, side)
      const start = Math.max(0, 1 - (t * intervals) / 2),
        end = Math.max(0, 1 - ((1 - t) * intervals) / 2)
      const shift = ((x - u) * dx + (z - v) * dz) * start + ((endX - a) * dx + (endZ - b) * dz) * end
      return [cx - side * dz + shift * dx, 0.01 + gardenY(cx, cz), cz + side * dx + shift * dz]
    }
    const r = gardenHalf
    for (let j = 0; j < intervals; j++) {
      const t = j / intervals,
        q = (j + 1) / intervals
      const tint = [0xd0d0cb, 0xc7caca, 0xcdd1d2, 0xcdccc7, 0xd1d2ce][j % 5]
      const cut = (j + 0.975) / intervals
      const strip = (l: number, h: number, start: number, end: number, color: number) =>
        k.quad(at(l, start), at(h, start), at(h, end), at(l, end), color)
      strip(-r + 0.18, r - 0.18, t, cut, tint)
      strip(-r, -r + 0.18, t, cut, 0xe2e5e4)
      strip(r - 0.18, r, t, cut, 0xe2e5e4)
      strip(-r, r, cut, q, 0x959d9f)
      for (const s of [-r, r]) {
        const p = at(s, t),
          n = at(s, q)
        k.quad(p, n, [n[0], waterY - .02, n[2]], [p[0], waterY - .02, p[2]], 0x746f62, Surface.QuayStone)
      }
    }
  }
  for (const { x, z, w, d } of gardenBeds) {
    k.box(x, (.28 + waterY) * .5, z, w - 0.042, .41 - waterY, d - 0.042, 0x706759, 0, 0, 0, Surface.QuayStone)
    k.box(x, 0.32, z, w + 0.02, 0.075, d + 0.02, 0xe4dbcf)
    k.box(x, 0.35, z, w - 0.49, 0.066, d - 0.49, 0x7a8e69)
    k.box(x, 0.398, z, w - 0.53, 0.044, d - 0.53, snowFree ? 0x918865 : 0xdee8ef)
    for (let i = 0; i < Math.floor(w * d * 0.47); i++) {
      const a = x + (rand() - 0.5) * (w - 1.34),
        b = z + (rand() - 0.5) * (d - 1.34),
        size = 0.33 + 0.29 * rand()
      leafyCluster(k, a, 0.313, b, size * 1.24, size * 1.09, i, i % 4 ? 0xd7ce9b : 0xc7a377)
    }
  }
  // Isolated stone boxes are visible from shore but have no walkable connection.
  for (const [x, z] of [
    [81, 211.56],
    [84, 209.38],
    [81.7, 206.7],
    [97.1, 193.2],
    [114.2, 180.7],
  ]) {
    k.box(x, (.443 + waterY) * .5, z, 2.38, .48 - waterY, 2.38, 0x7e766f, 0, 0, 0, Surface.QuayStone)
    k.box(x, 0.494, z, 2.43, 0.113, 2.43, snow)
    k.box(x, 0.54, z, 1.82, 0.103, 1.82, 0x646551)
    k.box(x, 0.608, z, 1.79, 0.045, 1.79, snowFree ? 0x685d47 : 0xeaf1f7)
    leafyCluster(k, x, 0.518, z, 1.13, 0.89, x)
  }
}
export function buildMinghu(k: WorldKit, mobile: boolean, flush: (section: string) => void) {
  centreBridge(k, mobile)
  plantedCourt(k)
  flush('bridge')
  winterIsland(k, mobile)
  timberPath(k)
  flush('island')
  banks(k, lake, mobile)
  flush('shore')
  stoneGarden(k)
  easternPath(k)
  flush('garden')
  k.place()
}
