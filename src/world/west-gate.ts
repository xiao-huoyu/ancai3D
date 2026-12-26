import {
  gateWorld,
  westLodge,
  westRow,
  pillars,
  porticoXs,
  porticoZs,
  westArc,
  westBeds,
  westStep,
  wingArc,
  type Gate,
} from '../data/campus'
import type { Inscriptions } from './inscriptions'
import { Surface, type Point, type WorldKit } from './kit'
import { leafyCluster } from './sprays'
import { glazing, snow, chalk } from './facade'
import { topiary } from './specimen'

const marble = 0xe2cfc5,
  shadow = 0xb69f95,
  coping = 0x61504f

// Continuous extruded stone courses. Both edges of adjacent panels share
// the same vertices so the joints remain straight as the viewer moves.
function lintel(k: WorldKit, a: number, b: number, top: number, main = false) {
  const n = main ? 32 : 10,
    step = (b - a) / n,
    bow = main ? westArc : wingArc
  const h = main ? 1.4 : 1.16
  for (let i = 0; i < n; i++) {
    const u = a + i * step,
      w = u + step
    const at = (p: number, y: number, d: number): Point => [p, top + y, bow(p) + d]
    const bands = [
      [-h - 0.144, -h, 0.666, coping],
      [-h, 0.014, 0.486, i % 3 === 1 ? 0xe6d3c9 : marble],
      [0.014, 0.145, 0.718, coping],
      [0.145, 0.22, 0.729, snow],
    ]
    for (const [j, [low, high, half, color]] of bands.entries()) {
      k.quad(at(u, low, half), at(w, low, half), at(w, high, half), at(u, high, half), color)
      k.quad(at(w, low, -half), at(u, low, -half), at(u, high, -half), at(w, high, -half), color)
      // Only the exposed ledges need faces where two courses meet.
      const cap = (y: number, inner: number, up: boolean) => {
        if (inner >= half) return
        const strips = inner
          ? [
              [-half, -inner],
              [inner, half],
            ]
          : [[-half, half]]
        for (const [left, right] of strips) {
          const [a, b] = up ? [right, left] : [left, right]
          k.quad(at(u, y, a), at(w, y, a), at(w, y, b), at(u, y, b), color)
        }
      }
      cap(high, bands[j + 1]?.[2] ?? 0, true)
      cap(low, bands[j - 1]?.[2] ?? 0, false)
      if (!i) k.quad(at(u, low, -half), at(u, low, half), at(u, high, half), at(u, high, -half), color)
      if (i === n - 1)
        k.quad(at(w, low, half), at(w, low, -half), at(w, high, -half), at(w, high, half), color)
    }
    if (i === 0) continue
    for (const s of [-1, 1]) {
      k.quad(
        at(u, -h, s * 0.498),
        at(u + 0.015, -h, s * 0.498),
        at(u + 0.015, 0.014, s * 0.498),
        at(u, 0.014, s * 0.498),
        shadow,
      )
    }
  }
}

function colonnade(k: WorldKit, signs: Inscriptions, g: Gate) {
  const top = g.height
  lintel(k, -12.12, 12.12, top, true)
  for (const s of [-1, 1]) lintel(k, 10.97 * s - 3.84, 10.97 * s + 3.84, top - 2.12)
  for (let i = 0; i < 6; i++) {
    const u = (i - 2.5) * westStep,
      v = westArc(u)
    const angle = -Math.atan((3.06 * u) / 144)
    const [x, z] = gateWorld(g, u + Math.sin(angle) * 0.532, v + Math.cos(angle) * 0.532)
    // The six brush characters have different widths and sit above the inner columns.
    const width = [1.42, 1.59, 1.32, 1.29, 1.18, 1.34][i]
    const height = [1.28, 1.13, 1.23, 1.19, 1.02, 1.32][i]
    signs.panel(x, top - (i === 4 ? 0.75 : 0.709), z, width, height, g.angle + angle, [
      'gate',
      '安徽财经大学'[i],
    ])
  }
  for (const p of pillars) {
    if (p.g !== g || p.part === 'booth') continue
    const { u, v, part } = p
    if (part === 'frame') {
      k.box(u, 1.78, v, 0.538, 3.56, 0.538, marble, 0, 0, 0, Surface.Granite)
      k.box(u, 0.113, v, 0.57, 0.226, 0.57, 0xb6a492)
      continue
    }
    const main = part === 'arc',
      h = main ? top - 1.54 : top - 3.42,
      r = main ? 0.341 : 0.309
    // The field views show slim unfluted shafts with a narrow ring at
    // the head. Keep the visible shoulders, skip internal cylinder caps.
    const rings = [
      [0, r + 0.092, shadow],
      [0.207, r + 0.092, shadow],
      [0.239, r, snow],
      [h - 0.311, r - 0.012, marble],
      [h - 0.289, r + 0.048, coping],
      [h - 0.241, r + 0.048, shadow],
      [h - 0.22, r + 0.032, marble],
      [h, r + 0.032, marble],
    ]
    const corner = (j: number, [y, radius]: number[]): Point => [
      u + radius * Math.cos(j * Math.PI / 7), y, v + radius * Math.sin(j * Math.PI / 7),
    ]
    for (let i = 1; i < rings.length; i++) {
      const below = rings[i - 1], above = rings[i]
      for (let j = 0; j < 14; j++) {
        k.quad(corner(j, below), corner(j + 1, below), corner(j + 1, above), corner(j, above), above[2],
          i === 3 ? Surface.Granite : Surface.Matte)
      }
    }
  }
  for (const s of [-1, 1]) {
    for (const u of porticoXs) {
      k.box(s * u, 3.769, 0.245, 0.531, 0.544, 10.18, marble)
      k.box(s * u, 4.083, 0.245, 0.553, 0.106, 10.19, snow)
    }
    for (const v of porticoZs) {
      k.box(s * 14.09, 3.769, v, 5.944, 0.56, 0.545, marble)
      k.box(s * 14.09, 4.095, v, 5.961, 0.11, 0.553, snow)
    }
  }
}

/** Six scalloped planting bays and the five squares on the library axis. */
function parterre(k: WorldKit) {
  k.box(0, 0.078, 6.27, 33.38, 0.15, 3.31, 0xc7d2d3)
  k.box(0, 0.167, 7.96, 33.41, 0.26, 0.138, 0xbbafa3)
  k.box(0, 0.336, 4.98, 33.36, 0.57, 0.87, 0x385333)
  k.box(0, 0.651, 4.98, 33.35, 0.074, 0.87, snow)
  for (let i = 0; i < 6; i++) {
    const u = (i - 2.5) * 5.54,
      v = 7.08
    const edge = (j: number): Point => {
      const a = (j * Math.PI) / 14
      return [u - 2.655 * Math.cos(a), 0.65, v + 0.586 - 2.04 * Math.sin(a)]
    }
    for (let j = 0; j < 14; j++) {
      const p = edge(j),
        q = edge(j + 1)
      const color = j % 3 ? 0x395b35 : 0x3f6238
      k.quad([p[0], 0.12, p[2]], [q[0], 0.12, q[2]], q, p, 0x294531)
      k.quad(p, q, [q[0], 0.65, 4.81], [p[0], 0.65, 4.81], color)
      const lip = (point: Point, off: number): Point => [
        point[0],
        0.722 + 0.018 * Math.sin(3 * point[0]),
        point[2] - off,
      ]
      k.quad(lip(p, 0.06), lip(q, 0.06), lip(q, 0.55), lip(p, 0.55), snow)
      if (j % 2 === 0) leafyCluster(k, p[0], 0.24, p[2] - 0.27, 0.46, 0.64, j, 0x4c7139, Surface.Clipped)
    }
    k.box(u + 2.759, 0.427, 6.12, 0.234, 0.46, 3.08, 0x425b31)
    const ochre = i % 2 !== 0
    topiary(
      k,
      u,
      0.14,
      v - 0.08,
      ochre ? 1.32 : 1.57,
      ochre ? 0.96 : 1.39,
      1.01,
      ochre ? 0xb79743 : 0x466039,
      i * 1.46,
    )
  }
  k.box(-16.609, 0.427, 6.12, 0.276, 0.46, 3.08, 0x425b31)
  for (const p of westRow) {
    k.cylinder(p.u, 0.38, p.v, 0.08, 0.14, 0.76, 7, 0x664f38)
    topiary(k, p.u, 0.19, p.v, p.radius, 1.87 * p.radius, p.radius, 0x395537, p.u)
  }
  k.box(0, 0.453, -2.56, 26, 0.906, 0.26, 0x8b5146)
  k.box(0, 0.953, -2.56, 26.09, 0.11, 0.34, snow)
  for (let i = -10; i <= 10; i++) {
    k.box(i * 1.23, 0.68, -2.394, 0.98, 0.065, 0.048, 0x6a4036)
    if (i % 2 === 0) k.box(i * 1.23, 0.923, -2.34, 0.22, 0.143, 0.146, 0xd9e2dd)
    k.box(i * 1.24, 0.25, 4.32, 0.199, 0.49, 0.18, 0x616778)
    k.box(i * 1.24, 0.462, 4.32, 0.21, 0.089, 0.19, 0xffd08a, 0, 0, 0, true)
  }
  for (const [i, v] of westBeds.entries()) {
    const color = [0x526943, 0xb39048, 0x803a36, 0xb39048, 0x526943][i]
    k.box(0, 0.146, v, 6.09, 0.29, 4.48, 0x9a8d7d)
    k.box(0, 0.32, v, 6.11, 0.085, 4.5, snow)
    k.box(0, 0.643, v, 5.84, 0.61, 4.21, color)
    k.box(0, 0.966, v, 5.76, 0.074, 4.13, snow)
    for (let j = 0; j < 8; j++)
      for (let n = 0; n < 6; n++)
        leafyCluster(
          k,
          (j - 3.5) * 0.738,
          0.39,
          v + (n - 2.5) * 0.72,
          0.55,
          0.78 + 0.076 * Math.sin(n * 6.7 + j),
          j + n * 3,
          color,
          Surface.Clipped,
        )
  }
}

export function buildWestGate(k: WorldKit, signs: Inscriptions, g: Gate) {
  colonnade(k, signs, g)
  parterre(k)
  // Each glazed sentry box has a light canopy extending over the side lane.
  for (const s of [-1, 1]) {
    const u = s * 21.75,
      post = s * 20.67
    k.box(u, 1.51, 0.7, 1.41, 3.02, 2.46, 0x364c58)
    k.box(u, 0.447, 0.7, 1.47, 0.894, 2.51, 0x867161)
    k.box(u, 0.933, 0.7, 1.51, 0.105, 2.57, 0xb5a99b)
    glazing(k, u, 1.956, 1.939, 1.38, 1.951, 2, 1, 80, 0.22)
    for (const face of [-1, 1]) {
      k.box(u + face * 0.687, 1.904, 0.7, 0.109, 2.03, 2.49, 0x2c404c)
      for (let j = 0; j < 3; j++) {
        const v = 0.7 + (j - 1) * 0.787
        k.box(
          u + face * 0.747,
          1.827,
          v,
          0.057,
          1.586,
          0.728,
          j === 1 ? 0x4e6d7d : 0x4c636d,
          0,
          0,
          0,
          Surface.Glass,
        )
        k.box(u + face * 0.747, 2.773, v, 0.057, 0.219, 0.727, 0x7b9096)
      }
      const v = 0.7 + face * 1.94
      k.cylinder(post, 1.58, v, 0.226, 0.236, 3.16, 10, marble)
      k.cylinder(post, 0.155, v, 0.3, 0.328, 0.31, 10, shadow)
    }
    // The side lane and the glass lodge share one continuous cantilever.
    const start = 17.92, end = westLodge.u + westLodge.w / 2 + 0.49
    const mid = s * (start + end) / 2, span = end - start
    k.box(mid, 3.078, 0, span - 0.11, 0.146, 6.43, 0x766e70)
    k.box(mid, 3.398, 0, span, 0.512, 6.56, marble, 0, 0, 0, Surface.Granite)
    k.box(mid, 3.706, 0, span + 0.062, 0.119, 6.61, snow)
    for (const dv of [-1.65, 0, 1.65])
      k.box(s * 19.185, 2.986, 0.7 + dv, 0.882, 0.053, 0.237, 0xffda90, 0, 0, 0, true)
    lodge(k, s)
  }
}

function lodge(k: WorldKit, s: number) {
  // The south lodge has a bronze glass cube above a darker ground storey.
  // Wrap both corners with three horizontal rows of reflecting panes.
  const { v, w, d } = westLodge, u = s * westLodge.u
  const bronze = 0x51464a
  k.box(u, 1.522, v, w, 3.044, d, bronze)
  k.box(u, 0.163, v, w + 0.13, 0.326, d + 0.12, 0x8d817e)
  k.box(u, 3.34, v - 3.031, w + 0.138, 0.639, 0.982, marble)
  k.box(u, 3.722, v - 3.031, w + 0.156, 0.104, 1.056, snow)
  const upper = u - s * 0.474
  k.box(upper, 5.223, v, 5.73, 3.05, 5.812, bronze)
  k.box(upper, 6.774, v, 5.83, 0.091, 5.912, coping)
  k.box(upper, 6.86, v, 5.87, 0.095, 5.952, snow)
  for (const t of [-1, 1]) {
    const front = v + t * (d / 2 + 0.056)
    for (let i = 0; i < 8; i++) {
      const center = u + s * (i - 3.5) * w / 8
      const door = i === 1 || i === 2
      k.panel(center, door ? 1.169 : 1.326, front, w / 8 - 0.067, door ? 2.25 : 1.93,
        door ? 0x323642 : i === 3 ? 0xdca462 : 0x655358, i === 3 ? Surface.WarmGlass : Surface.Glass)
      k.panel(center, 2.652, front, w / 8 - 0.067, 0.645, 0x514952, Surface.Glass)
      if (door) k.box(center + s * (i === 1 ? 0.326 : -0.326), 1.09, front + t * 0.054, 0.031, 0.45, 0.061, chalk)
    }
    const pane = (x: number, y: number, z: number, width: number, height: number, tint: number) => {
      const lo = y - height / 2, hi = y + height / 2
      const a = z - width / 2, b = z + width / 2
      k.quad([x, lo, a], [x, lo, b], [x, hi, b], [x, hi, a], tint, Surface.Glass)
    }
    for (let j = 0; j < 6; j++)
      pane(u + t * (w / 2 + 0.052), 1.675, v + (j - 2.5) * d / 6, d / 6 - 0.067, 2.618, 0x46515d)
    for (let i = -1; i <= 1; i++) {
      for (let row = 0; row < 3; row++) {
        const y = 4.27 + row * 0.973
        k.panel(upper + i * 1.912, y, v + t * 2.95, 1.868, 0.927,
          [0x665856, 0x877366, 0x9a836f][row], Surface.Glass)
        pane(upper + t * 2.904, y, v + i * 1.932, 1.888, 0.927, 0x526374)
      }
    }
    k.glow(u + t * 1.69, 2.93, v + d / 2 + 0.06, 1.84, 0xffca8f, 0.38)
  }
  k.box(s * 21.628, 0.078, 0.72, 1.983, 0.146, 9.43, 0xe4ac49)
  for (const side of [-1, 1]) {
    k.box(s * 21.625, 0.598, side * 3.88 + 0.71, 0.28, 0.99, 0.34, 0x595b60)
    k.box(s * 21.625, 1.082, side * 3.88 + 0.71, 0.29, 0.45, 0.351, 0xf6b64b)
    const u = s * 23.96,
      z = side * 7.66
    if (side > 0) {
      k.box(u, 0.034, z, 0.152, 0.068, 4.428, shadow)
      for (let i = -1; i <= 1; i++) {
        const at = z + i * 2.13
        k.cylinder(u, 0.076, at, 0.144, 0.229, 0.151, 8, shadow)
        k.sphere(u, 0.329, at, 0.219, 0.225, 0.219, 0xc7bfb7, Surface.Granite)
        k.pebble(u, 0.508, at, 0.17, 0.066, 0.169, snow)
      }
      continue
    }
    for (let i = -1; i <= 1; i++) k.box(u, 0.427, z + i * 2.15, 0.093, 0.854, 0.093, chalk)
    for (const y of [0.21, 0.796]) k.box(u, y, z, 0.103, 0.091, 4.37, chalk)
    for (let i = -6; i <= 6; i++) k.box(u, 0.527, z + i * 0.304, 0.055, 0.57, 0.049, stoneLight)
  }
  // Low curved awning visible underneath the much longer stone canopy.
  const rib = (i: number, z: number): Point => {
    const t = i / 3 - 1
    return [s * (23.61 + 1.229 * t), 2.617 - t * t * 0.37, z]
  }
  for (let i = 0; i < 6; i++) {
    k.quad(rib(i, -1), rib(i + 1, -1), rib(i + 1, 2.756), rib(i, 2.756), 0x304f54)
    k.beam(rib(i, 2.756), rib(i + 1, 2.756), 0.091, 0x385963)
  }
}
const stoneLight = 0xd5e2e1
