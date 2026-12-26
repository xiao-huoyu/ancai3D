import { snowFree } from '../data/scenery'
import { libraryPorch, libraryApron, type Building } from '../data/campus'
import type { Inscriptions } from './inscriptions'
import { leafyCluster } from './sprays'
import { chalk, doorBank, glazing, graphite, snow, staircase, trellis } from './facade'
import { Surface, type Point, type WorldKit } from './kit'

// View from the Minghu crossing: six rows of glass above an open colonnade,
// 19 intervals of pale vertical blades and a short cut-out over the stairs.
function readingWing(k: WorldKit, front: boolean) {
  // Across the lake the panes need room in front of their dark backing,
  // but must stay behind the mullions and the stone trim.
  const paneOffset = 0.05
  const base = 7.2,
    floor = 3.8,
    span = 54.15,
    step = span / 19
  k.box(0, 16.64, 17.85, 54, 26.28, 10.3, 0x8395a1)
  for (const s of [-1, 1]) k.box(s * 28.95, 16.62, 19.25, 3.81, 26.22, 7.62, 0x557389, 0, 0, 0, Surface.Glass)
  k.box(0, 5.33, 21.25, 57, 3.74, 5.3, 0x435966)
  for (const s of [-1, 1]) {
    k.box(s * 17.05, 18.6, 24.54, 20.5, 22.8, 3.1, 0xd5dcdd)
    k.box(s * 29.1, 18.55, 24.24, 3.6, 22.9, 2.48, graphite)
    k.box(s * 30.99, 18.5, 23.72, 0.46, 23.12, 7.88, chalk)
    for (const u of [8.55, 14.25, 20, 25.64, 30.98]) {
      if (front) {
        k.box(s * u, 3.64, 25.86, 0.59, 7.28, 0.89, 0xcbd0d3)
        k.box(s * u, 0.6, 25.86, 0.82, 1.2, 1.17, 0x9d948a)
      } else {
        k.cylinder(s * u, 3.64, 26.57, 0.45, 0.45, 7.28, 10, 0x99aebf)
        k.cylinder(s * u, 0.39, 26.57, 0.49, 0.51, 0.78, 10, 0x817c7e)
      }
    }
    glazing(k, s * 17.1, 5.42, 23.97, 20.2, 3.48, 14, 1, 6, 0.12, false, paneOffset)
    glazing(k, s * 17, 1.75, 26.76, 20.4, 1.95, 14, 1, 12, 0.12, false, paneOffset)
    for (let i = 0; i <= 14; i++) k.panel(s * (6.8 + (i * 20.4) / 14), 1.76, 26.88, 0.64, 2.21, 0xb8aea5)
  }
  k.box(0, 19.8, 24.54, 13.56, 20.4, 3.1, 0xd5dcdd)
  for (let j = 0; j < 6; j++) {
    const y = base + j * floor
    for (const s of [-1, 1]) {
      k.box(s * 29.06, y, 26.3, 3.98, 0.25, 2.22, 0xdde2e5)
      k.box(s * 29.06, y + 0.15, 26.3, 4.02, 0.078, 2.25, snow)
      k.box(s * 29.06, y + 0.72, 27.18, 3.98, 0.074, 0.079, 0x788d9b)
    }
    const band = (u: number, width: number, n: number) => {
      glazing(k, u, y + floor * 0.5, 26.13, width, floor - 0.1, n * 3, 1, j * 7, 0.08, false, paneOffset)
      k.box(u, y, front ? 26.64 : 26.51, width + 0.13, 0.315, front ? 1.67 : 1.21, chalk)
      k.box(u, y + 0.197, front ? 26.67 : 26.54, width + 0.19, 0.09, front ? 1.68 : 1.22, snow)
      if (j !== 5 && front)
        for (const dy of [0.53, 0.78, 1.03, 3.1, 3.36]) k.box(u, y + dy, 26.86, width, 0.098, 0.43, 0xbecbd1)
      if (!front) {
        k.box(u, y + 0.53, 26.48, width, 0.86, 0.62, 0xc3cdd4)
        k.box(u, y + 1.01, 26.56, width, 0.16, 0.84, chalk)
      }
    }
    if (j === 0) {
      for (const s of [-1, 1]) band(s * 6 * step, 7 * step, 7)
      glazing(k, 0, 10.29, 26.14, step * 5, 1.22, 15, 1, 11, 0, false, paneOffset)
    } else band(0, span, 19)
  }
  for (let i = 0; i <= 19; i++) {
    const u = (i - 9.5) * step,
      lower = Math.abs(u) < 6 ? 9.7 : 6.9
    k.box(u, (lower + 30.45) / 2, front ? 26.99 : 26.64, 0.285, 30.45 - lower, front ? 1.68 : 1.1, chalk)
    k.box(u, 30.52, front ? 26.98 : 26.63, 0.325, 0.15, front ? 1.73 : 1.15, snow)
    if (i < 19) {
      for (const offset of [0.33, 0.67])
        k.panel(u + offset * step, (30 + lower) / 2, 26.26, 0.086, 30 - lower, 0xa6afb6)
    }
  }
  k.box(0, 30, 25.43, 55, 0.46, 4.27, chalk)
  k.box(0, 30.32, 20.25, 55.34, 0.21, 14.68, snow)
  k.box(0, 30, 18.89, 61.1, 0.38, 12.25, snow)
  trellis(k, 0, 30.45, 23.41, 54.21, 8.25, 2.36, 26)
  k.box(0, 30.45, 12.95, 56.08, 0.42, 0.46, 0xc38875)
  k.box(0, 30.66, 12.95, 56.11, 0.053, 0.47, snow)
  k.box(0, 30.54, 27.38, 54.4, 0.31, 0.31, 0xc38978)
  const coreX = front ? -21.25 : 21.25
  k.box(coreX, 31.49, 16.26, 7.43, 2.13, 4.93, 0xd1d6d5)
  k.box(coreX, 32.61, 16.26, 7.82, 0.18, 5.22, snow)
  k.panel(coreX, 31.5, 13.76, 5.39, 0.87, 0x425369, Surface.Flat)
  for (let j = -3; j <= 3; j++) k.panel(coreX + j * 0.69, 31.5, 13.71, 0.069, 0.89, 0xa3adb2, Surface.Flat)
  // The courtyard is open to the sky. Recess the rear glazing under each slab.
  k.box(0, 16.67, 12.6, 53.92, 24.6, 0.45, 0x3f6177)
  for (let j = 0; j <= 6; j++) {
    k.box(0, 6.8 + j * 3.8, 11.87, 55, 0.37, 1.8, chalk)
    k.box(0, 7.57 + j * 3.8, 11.11, 55, 0.093, 0.083, graphite)
    if (j < 6) {
      const y = 8.74 + j * 3.8
      for (let n = -13; n <= 13; n++) {
        const u = n * 1.96
        k.panel(u, y, 12.296, 1.87, 3.29, j % 3 === 0 ? 0x3e6377 : 0x4c6c83, Surface.Glass)
        k.panel(u, y + 1.22, 12.226, 1.88, 0.77, 0x7494a6, Surface.Glass)
      }
      for (let n = -9; n <= 9; n++) k.panel(n * 2.81, y - 1.26, 11.11, 0.048, 0.82, 0x8899a6)
    }
  }
  for (let j = -9; j <= 9; j++) k.box(j * 2.82, 18.18, 12.16, 0.18, 22.65, 0.45, stoneTrim)
  // Stone podium, stair flight and canopy are clearly differentiated at eye level.
  doorBank(k, 0, 3.64, 24.04, 10.86, 3.59, 5)
  glazing(k, 0, 8.28, 24.03, 13.82, 2.03, 12, 1, 19, 0.15, false, paneOffset)
  if (front) {
    k.box(0, 9.35, 25.85, 14.46, 0.95, 5.95, chalk)
    k.box(0, 9.92, 25.85, 14.64, 0.17, 6.08, snow)
  } else {
    // The north entrance has a thin projecting glass canopy and a frame
    // visible from below in the oblique photograph.
    k.box(0, 9.35, 26.96, 14.46, 0.88, 0.36, chalk)
    for (let i = -6; i <= 6; i++) {
      const u = i * 1.22
      k.box(u, 8.87, 28.64, 0.125, 0.18, 8.76, graphite)
      if (i === 6) continue
      k.quad([u, 8.98, 24.29], [u, 8.98, 32.91], [u + 1.22, 8.98, 32.91], [u + 1.22, 8.98, 24.29], 0x7c9cad, Surface.Glass)
    }
    for (let i = 0; i < 6; i++) k.box(0, 8.84, 27.05 + 1.18 * i, 14.82, 0.14, 0.1, graphite)
    for (const u of [-6.23, 0, 6.23]) k.beam([u, 10.91, 26.74], [u, 9, 32.64], 0.085, stoneTrim)
  }
  for (const s of [-1, 1]) {
    k.box(s * 6.23, 6.57, 27.04, 0.62, 5.9, 0.79, chalk)
    k.box(s * 6.23, 1.83, 27.04, 1.16, 3.66, 1.25, 0x998f88)
    k.glow(s * 3.8, 6.64, 24.42, 3.3, 0xffbc7c, 0.33)
  }
  if (front) {
    const { bridgeEnd: end, run } = libraryApron
    const mid = (26.64 + end) / 2,
      length = end - 26.64
    k.box(0, 1.784, mid, 10.99, 3.568, length + 0.03, 0x9e948b)
    k.box(0, 3.61, mid, 11.68, 0.097, length + 0.044, snow)
    for (const s of [-1, 1]) {
      k.box(s * 5.62, 3.27, mid, 0.39, 0.54, length, 0xbcafa2)
      for (let j = 0; j <= 5; j++) k.box(s * 5.57, 4.151, 26.71 + j * 1.31, 0.078, 0.962, 0.078, graphite)
      for (const y of [4.01, 4.59]) k.box(s * 5.57, y, mid, 0.09, 0.079, length, 0x516675)
    }
    staircase(k, 0, end, 11.6, 3.62, run)
    terrace(k)
  } else {
    k.box(0, 1.803, 27.53, 11.68, 3.606, 1.6, 0xbaafa6)
    staircase(k, 0, 28.32, 11.6, 3.62, 6.4)
  }
}

// Two grass banks slope down to the curved promenade. Leave the straight
// approach open down the centre, aligned with the stone bridge at Minghu.
function terrace(k: WorldKit) {
  const { start, angle, innerZ, outerR } = libraryApron
  for (const s of [-1, 1]) {
    const at = (i: number, t: number, h: number): Point => {
      const a = start + ((angle - start) * i) / 18
      const r = (innerZ / Math.cos(a)) * (1 - t) + outerR * t
      return [s * r * Math.sin(a), 1.39 - 1.22 * t + h, r * Math.cos(a)]
    }
    const ground = (p: Point): Point => [p[0], 0.017, p[2]]
    for (let i = 0; i < 18; i++) {
      const u = at(i, 0, 0),
        v = at(i + 1, 0, 0),
        p = at(i, 1, 0),
        q = at(i + 1, 1, 0)
      const h = 0.12 + 0.09 * Math.sin(i * 2.6)
      // Light snow above a narrow exposed band of grass.
      k.quad(u, v, q, p, 0x899b77)
      if (!snowFree) k.quad(
        at(i, h, 0.035),
        at(i + 1, 0.12 + 0.09 * Math.sin((i + 1) * 2.6), 0.035),
        at(i + 1, 0.94, 0.035),
        at(i, 0.94, 0.035),
        0xe4edf4,
      )
      k.quad(u, ground(u), ground(v), v, 0xa59c88)
      k.quad(p, ground(p), ground(q), q, 0x8e887e)
      k.beam(u, v, 0.24, 0xc7b9a5)
      k.beam(p, q, 0.21, 0xb5ac9e)
      if (i % 3 === 1) {
        const b = at(i, 0.24, 0.22)
        leafyCluster(k, b[0], b[1] - 0.27, b[2], 1.32, 1.29, i)
      }
    }
    for (const i of [0, 18]) {
      const u = at(i, 0, 0),
        p = at(i, 1, 0)
      k.quad(u, ground(u), ground(p), p, 0xa1998c, Surface.Flat)
      k.beam(u, p, 0.288, 0xb5a99a)
      k.beam(at(i, 0, 0.149), at(i, 1, 0.149), 0.083, snow, 0.303)
    }
  }
}

const stoneTrim = 0xb4c3cc

// The western opening is aligned with the west gate. The two outer blue
// screens bow towards the ends, in contrast to the flat, pale reading wings.
// Axial and oblique field photographs show a trussed header over the west
// entrance. Frame 0346-180 shows the same pale panels between blue rails on
// the east, where the lowest storey runs across below the opening as well.
const bay = 3.075
const curtain = (u: number) => 31.48 + 3.12 * (u / (9 * bay)) ** 2
const pane = [0x3c607e, 0x466e8d, 0x517c9f, 0x6189a7, 0x739bb7, 0x85aac1, 0x95b5ca]
const sill = 11.02
function curtainWall(k: WorldKit, west: boolean) {
  for (let i = -9; i < 9; i++) {
    const a = i * bay,
      b = a + bay
    const inner = i >= -5 && i < 5
    const bottom = inner ? 25.72 : 6.81
    const face = (l: number, r: number, h: number, t: number, c: number, offset = 0) => {
      const z0 = curtain(l) + offset,
        z1 = curtain(r) + offset
      k.quad(
        [l, h, z0],
        [r, h, z1],
        [r, t, z1],
        [l, t, z0],
        c,
        offset === 0.027 ? (c > 0xe00000 ? Surface.WarmGlass : Surface.Glass) : Surface.Matte,
      )
    }
    const deck = (y: number, d: number, c: number) => {
      const left = curtain(a) + d,
        right = curtain(b) + d
      k.quad([a, y, left], [b, y, right], [b, y, 27.9], [a, y, 27.9], c)
    }
    face(a, b, bottom, 30.15, 0x253f58, -0.256)
    if (inner && !west) {
      face(a, b, 6.81, sill, 0x253f58, -0.256)
      deck(sill, 0.09, snow)
      deck(6.81, 0.04, 0x59636e)
    }
    if (inner && west) {
      const rear: Point = [a, 25.75, 28.02]
      const nose: Point = [a, 25.75, curtain(a)]
      const end: Point = [b, 25.75, 28.02]
      const middle: Point = [(a + b) / 2, 25.78, (curtain(a) + curtain(b)) / 2]
      k.beam(rear, end, 0.18, graphite)
      k.beam(nose, [b, 25.75, curtain(b)], 0.16, graphite)
      k.beam(rear, middle, 0.10, graphite)
      k.beam(end, middle, 0.10, graphite)
      k.beam(rear, [a, 30.18, 28.02], 0.12, graphite)
    } else {
      deck(30.32, 0.075, snow)
      deck(bottom, 0.04, 0x59636e)
    }
    for (let n = 1; n < 7; n++) {
      if (inner && n < 6 && (west || n > 1)) continue
      const y = n === 6 ? 25.79 : 3.64 + n * 3.69
      const top = n === 6 ? 29.93 : y + 3.69
      for (let j = 0; j < 3; j++) {
        const l = a + (bay * j) / 3 + 0.04,
          r = l + bay / 3 - 0.08
        // Each bay has a pale three-by-three field set between blue rails.
        // The skirt along the bottom of the east side is one deep blue strip.
        const skirt = n === 1 && !west
        const tint = n === 1 && west ? 0x7e9db8 : 0xbac9de
        const rail = skirt ? 8.24 : y + 0.63, rows = skirt ? 2 : 3
        face(l, r, skirt ? 6.86 : y + 0.08, rail, skirt ? 0x5d80a3 : 0x577695, 0.022)
        for (let row = 0; row < rows; row++) {
          const h = (top - rail - 0.03) / rows
          face(l, r, rail + 0.03 + h * row, rail + h * (row + 1), tint, 0.027)
        }
        if (n === 1 && west) face(l, r, 6.84, 7.37, 0x557794, 0.027)
      }
      face(a, b, (n === 1 && !west ? 6.81 : y) + 0.021, (n === 1 && !west ? 6.81 : y) + 0.12, graphite, 0.082)
      if (n === 1 && !west) k.box(a, (6.81 + sill) / 2, curtain(a) + 0.035, 0.092, sill - 6.81, 0.124, 0x8ca1b0)
    }
    if (!inner && (i === -9 || i === 8)) {
      const u = i === -9 ? a : b
      // Stop at the end fin so the open corner balconies remain visible.
      k.box(u, (30.15 + bottom) / 2, 32.88, 0.23, 30.15 - bottom, 3.55, 0x52748d)
      k.box(u, 30.22, 32.88, 0.37, 0.17, 3.58, snow)
      for (let n = 1; n < 7; n++) {
        const y = 3.64 + 3.69 * n
        k.box(u + Math.sign(u) * 0.13, y + 1.98, 32.88, 0.075, 2.79, 3.49, pane[n])
        k.box(u + Math.sign(u) * 0.129, y + 0.06, 32.88, 0.095, 0.133, 3.53, stoneTrim)
      }
      k.box(u + Math.sign(u) * 0.19, (30.15 + bottom) / 2, 32.81, 0.092, 30.15 - bottom, 0.091, stoneTrim)
    }
    k.box(a, (bottom + 30.13) / 2, curtain(a) + 0.035, 0.092, 30.13 - bottom, 0.124, 0x8ca1b0)
    face(a, b, 30.12, 30.32, 0xb0c0ce, 0.056)
  }
  for (const s of [-1, 1]) {
    const u = s * 5 * bay
    // Deep reveals expose the return glazing, without a plane closing the opening.
    k.box(s * 21.21, 18.41, 27.61, 11.69, 23.3, 4.4, 0x42617b)
    k.box(u, 18.43, 30.05, 0.28, 14.65, 4.83, 0xb8c7d0)
    if (west) {
      k.box(s * 14.11, 18.28, 30.39, 2.25, 14.91, 3.87, 0xc8d3d8, 0, 0, 0, Surface.Granite)
      k.box(s * 11.96, 18.36, 27.09, 2.21, 14.74, 1.27, 0x8394ac)
      for (let j = 0; j <= 12; j++)
        k.box(s * 11.95, 11.02 + j * 1.22, 27.79, 2.46, 0.13, 0.59, graphite)
      k.box(s * 19.6, 31.83, 25.2, 8.5, 3.19, 6.9, 0xc2c3c5, 0, 0, 0, Surface.Granite)
      k.box(s * 19.6, 33.44, 25.2, 8.73, 0.13, 7.07, snow)
    } else {
      // Tall greenish strips beside the opening, with a dark return behind.
      k.box(s * 14.25, 18.4, 29.4, 2.2, 14.76, 2.7, 0x39474d)
      for (let j = 0; j < 9; j++) for (let i = 0; i < 2; i++)
        k.panel(s * (13.7 + i * 1.09), sill + 0.84 + j * 1.63, 30.78, 1.03, 1.57, [0x8fb9ba, 0x7fabb0, 0xa3c8c6][(j * 2 + i) % 3], Surface.Glass)
      for (const u of [13.16, 14.25, 15.33]) k.box(s * u, 18.4, 30.8, 0.08, 14.76, 0.1, 0x55666c)
    }
    k.box(s * 21.49, 27.69, 27.8, 12.21, 4.83, 1.6, 0x6587a1)
    k.box(s * 21.92, 30.22, 28.6, 11.21, 0.2, 2.5, snow)
  }
  if (west) return
  k.box(0, 27.91, 27.49, 30.93, 4.36, 1.1, 0x46647a)
  k.box(0, 30.22, 27.51, 31, 0.2, 1.23, snow)
  for (let i = -9; i < 9; i++) {
    const a = i * bay,
      b = a + bay
    const z0 = 34.0,
      z1 = 34.0
    k.quad([a, 0, z0], [b, 0, z1], [b, 3.63, z1], [a, 3.63, z0], 0xb5ab9f, Surface.Granite)
    k.quad([a, 3.63, 34.19], [b, 3.63, 34.19], [b, 3.63, z1], [a, 3.63, z0], snow)
    if (i < -3 || i >= 3) {
      k.panel((a + b) / 2, 1.84, 34.09, 1.75, 1.9, 0x486077, Surface.Glass)
      k.panel((a + b) / 2, 1.87, 34.12, 0.086, 2.04, stoneTrim)
      k.panel((a + b) / 2, 0.79, 34.15, 1.93, 0.18, 0xc1bbb1)
    }
  }
}

function westEntry(k: WorldKit) {
  const { edge, rise, width, run, depth } = libraryPorch
  // The west stair reads as two flights flanking a cut-through porch.
  // The box above has eleven columns of cladding, two slit windows and
  // dark glazed returns visible in the close view from the north-west.
  const stone = 0xb3a397
  k.box(0, 7.45, 27.3, 31.14, 7.64, 5.58, 0x334c5b)
  glazing(k, 0, 7.2, 30.15, 30.73, 7.09, 27, 2, 6, 0.05)
  doorBank(k, 0, rise, 30.35, 10.53, 2.82, 4)
  for (const s of [-1, 1]) {
    const u = s * 15.9
    // Recess the granite podium at the two outboard columns.
    k.box(s * 17.72, 3.39, 31.89, 13.36, 6.78, 4.26, stone, 0, 0, 0, Surface.Granite)
    k.box(s * 25.58, 5.04, 29.92, 2.48, 3.08, 1.64, 0x586c7d, 0, 0, 0, Surface.Glass)
    k.box(s * 25.61, 3.47, 31.57, 2.55, 0.36, 4.84, stoneTrim)
    k.cylinder(s * 27.16, 3.42, 33.68, 0.48, 0.48, 6.84, 12, 0x9eb3bd)
    k.box(s * 25.57, 4.52, 33.88, 2.5, 0.077, 0.08, graphite)
    k.box(u, 4.86, 34.29, 2.28, 3.93, 0.75, 0x60738a)
    glazing(k, u, 4.93, 34.7, 2.24, 3.75, 3, 2, 0, 0, false, 0.052)
    k.box(u, 2.93, 34.33, 2.59, 0.25, 1.3, 0x7c7b7c)
    k.box(u, 3.07, 34.33, 2.63, 0.079, 1.32, snow)
    glazing(k, u, 1.26, 34.08, 1.23, 2.48, 2, 1, 0, 0)
    k.box(s * 12.61, 8.89, 31.14, 5.67, 4.15, 2.14, 0x3b617b)
    glazing(k, s * 12.58, 8.9, 32.26, 5.55, 3.97, 6, 2, 0, 0)
    for (const a of [2.78, 8.24])
      k.cylinder(s * a, 5.18, 35.01, 0.36, 0.36, 3.27, 12, 0xafa499)
    k.glow(s * 4.55, 6.31, 31, 3.47, 0xffc583, 0.36)
  }
  const half = 10.2, top = 12.09, floor = 6.81, front = 36.29
  k.box(0, (floor + top) / 2, 32.98, 2 * half, top - floor, 6.54, 0x546373)
  for (let col = -5; col <= 5; col++) {
    const w = 2 * half / 11, x = col * w
    for (let row = 0; row < 6; row++) {
      const y = floor + (row + 0.5) * 0.88
      k.panel(x, y, front, w - 0.052, 0.827, row < 3 ? 0xb3c2cf : 0xcdd5db)
    }
    if (Math.abs(col) === 1) {
      k.panel(x, 9.46, front + 0.035, w - 0.07, 0.47, 0x374858)
      for (const s of [-1, 1])
        k.box(x + s * 0.44, 9.47, front + 0.158, 0.82, 0.39, 0.061, 0x5d879e, -0.44, 0, 0, Surface.Glass)
    }
    k.panel(x, 12.39, front - 0.24, 0.071, 0.57, graphite)
  }
  for (const s of [-1, 1]) {
    const u = s * (half + 0.057)
    for (let j = 0; j < 8; j++) {
      const h = floor + j * 0.66
      for (let i = 0; i < 4; i++) {
        const a = front - 1.61 * i - 0.054, b = a - 1.55
        k.quad([u, h, a], [u, h, b], [u, h + 0.605, b], [u, h + 0.605, a], 0x476c85, Surface.Glass)
      }
    }
    for (let i = 0; i < 8; i++)
      k.box(u + s * 0.06, 9.14 + 0.115 * i, 33.62, 0.076, 0.064, 1.63, graphite)
  }
  k.box(0, top + 0.051, 32.98, 20.6, 0.115, 6.71, snow)
  k.box(0, top + 0.61, front - 0.24, 20.39, 0.068, 0.085, graphite)
  for (let i = -4; i <= 4; i++) k.box(2.23 * i, 6.77, 34.55, 0.14, 0.061, 1.41, 0xffe2ac, 0, 0, 0, true)
  // The side flights meet a common landing. The opening under the landing
  // has its own recessed door and remains accessible from the forecourt.
  k.box(0, rise - 0.29, (edge + 33.53) / 2, width - 0.03, 0.52, edge - 33.53, 0xb6aea6)
  k.box(0, rise - 0.03, (edge + 33.53) / 2, width + 0.14, 0.12, edge - 33.46, snow)
  doorBank(k, 0, 0.05, 34.23, 6.19, 2.93, 3)
  for (const s of [-1, 1]) {
    for (const u of [4.55, 6.51]) k.box(s * u, 1.65, edge - 0.45, 0.36, 3.33, 0.49, stone)
    for (const u of [2.78, 5.59])
      k.box(s * u, 3.04, 36.22, 0.68, 0.047, 0.66, 0xffedcc, 0, 0, 0, true)
    const start = width / 2, mid = start + run, back = edge - depth
    const tread = run / 12
    for (let i = 0; i < 12; i++) {
      const a = s * (start + i * tread), b = a + s * tread
      for (const lower of [true, false]) {
        const d = lower ? edge : back + depth / 2
        const y = rise * (lower ? (i + 1) / 24 : 1 - i / 24)
        const step = lower ? a : b
        k.quad([a, y, d], [b, y, d], [b, y, d - depth / 2], [a, y, d - depth / 2], i % 5 ? 0xd6d3ce : snow)
        k.quad([step, y, d], [step, y, d - depth / 2], [step, y - rise / 24, d - depth / 2], [step, y - rise / 24, d], 0x90887f)
      }
    }
    // The near flight rises outwards. The far one returns to the entrance.
    const a = s * start, b = s * mid
    for (const [v, h0, h1] of [[edge, 0, rise / 2], [back, rise, rise / 2]]) {
      k.quad([a, 0, v], [b, 0, v], [b, h1 + 0.16, v], [a, h0 + 0.16, v], stone, Surface.Granite)
      k.quad([a, h0 + 0.21, v], [b, h1 + 0.21, v], [b, h1 + 0.91, v], [a, h0 + 0.91, v], 0x87a4b1, Surface.Glass)
      for (const dy of [0.15, 0.97]) k.beam([a, h0 + dy, v], [b, h1 + dy, v], dy < 0.2 ? 0.27 : 0.081, dy < 0.2 ? stoneTrim : graphite)
      for (let i = 0; i <= 5; i++) k.box(a + (b - a) * i / 5, h0 + (h1 - h0) * i / 5 + 0.57, v, 0.069, 0.93, 0.089, stoneTrim)
    }
    k.quad([b, 0, edge], [b, rise / 2 + 0.2, edge], [b, rise / 2 + 0.2, back], [b, 0, back], stone, Surface.Granite)
    k.box(s * mid, rise / 2 + 0.97, edge - depth / 2, 0.079, 0.086, depth, graphite)
    k.beam([a, rise + 0.97, edge - depth / 2], [b - tread * s, rise / 2 + 0.97, edge - depth / 2], 0.078, graphite)
    for (let j = 0; j <= 5; j++)
      k.box(a + (b - a - tread * s) * j / 5, rise * (1 - j / 10) + 0.47, edge - depth / 2, 0.084, 0.99, 0.1, graphite)
    k.triangle([a, 0, edge - depth / 2], [b, rise / 2, edge - depth / 2], [a, rise, edge - depth / 2], stone)
  }
  for (let j = -7; j <= 7; j++) {
    k.box((j * width) / 14, rise + 0.5, edge - 0.095, 0.069, 1, 0.09, graphite)
    if (j < 7) k.panel(((j + 0.5) * width) / 14, rise + 0.49, edge - 0.11, 0.88, 0.85, 0x7a9eab, Surface.Glass)
  }
  k.box(0, rise + 1, edge - 0.095, width, 0.069, 0.099, graphite)
}

function eastCore(k: WorldKit) {
  // The light-coloured return wall is behind the curved glass perimeter.
  k.box(0, 16.75, 23.28, 30.82, 26.37, 9.61, 0xd5d9d6)
  for (let n = 0; n < 6; n++) {
    const y = 7.51 + 3.68 * n
    k.panel(0, y + 1.62, 18.36, 24.7, 3.31, 0x3d566a, Surface.Flat)
    for (let j = -8; j <= 8; j++)
      k.panel(j * 1.43, y + 1.95, 18.31, 1.31, 2.64, pane[Math.floor(n / 2) + 1], Surface.Flat)
    k.box(0, y, 18.06, 24.81, 0.38, 0.93, 0xd2dfe1)
  }
  for (let j = -2; j <= 2; j++) k.box(j * 5.74, 18.47, 18.17, 0.41, 22.97, 0.57, chalk)
  // Inner wall in long light boards. Wide dark windows stand on the axis,
  // small ones and slits to either side (frame 0346-180).
  const wall = 28.09
  for (let y = sill + 0.4; y < 25.7; y += 0.46) k.panel(0, y, wall + 0.012, 26.2, 0.026, 0xaab1b3)
  for (let j = 0; j < 4; j++) {
    const y = 12.45 + j * 3.42
    k.box(0, y, wall + 0.02, 4.3, 2.36, 0.09, 0x343f45)
    glazing(k, 0, y, wall + 0.07, 4.16, 2.2, 6, 2, j + 4, 0.2)
    for (const s of [-1, 1]) {
      k.box(s * 9.7, y + 0.14, wall + 0.02, 2.62, 1.06, 0.09, 0x343f45)
      glazing(k, s * 9.7, y + 0.14, wall + 0.07, 2.5, 0.94, 3, 1, j * 3 + s, 0.28)
      k.panel(s * 9.7, y + 1.06, wall + 0.04, 2.62, 0.27, 0x39454b, Surface.Glass)
      k.panel(s * 5.9, y + 0.98, wall + 0.04, 2.6, 0.38, 0x39454b, Surface.Glass)
    }
  }
  // Stone storey on the platform, set back below the panels.
  const stone = 0xb3a397
  k.box(0, 5.2, 28.6, 45.6, 3.26, 4.8, stone, 0, 0, 0, Surface.Granite)
  for (const s of [-1, 1]) {
    k.box(s * 19.35, 5.2, 31.6, 6.9, 3.26, 1.7, stone, 0, 0, 0, Surface.Granite)
    k.box(s * 14.8, 5.2, 31.2, 2.2, 3.26, 1.2, stone, 0, 0, 0, Surface.Granite)
    glazing(k, s * 14.8, 5.9, 31.82, 2.1, 1.7, 3, 2, 4, 0)
    k.box(s * 25.2, 5.2, 28.9, 4.8, 3.26, 1.9, 0x586c7d, 0, 0, 0, Surface.Glass)
    k.cylinder(s * 26.6, 5.2, 33.1, 0.45, 0.45, 3.26, 12, 0x9eb3bd)
    glazing(k, s * 10, 6.05, 31.02, 2.6, 0.8, 3, 1, 5, 0.2)
    for (const [u, w, h] of [[11.6, 1.05, 1.5], [9.15, 1.8, 2.05], [6.75, 0.6, 1.5], [5.55, 0.6, 1.5]])
      glazing(k, s * u, 3.72 + h / 2, 31.02, w, h, w > 1 ? 2 : 1, 1, u, 0.24)
    k.box(s * 4.05, 5.2, 31.1, 1.1, 3.26, 0.9, 0x59544f)
  }
  // Glazed lobby and doors, a steel and glass canopy on slim ties.
  // The doors keep their surveyed plane; a shallow glass porch returns to the wall.
  glazing(k, 0, 5.95, 32.06, 6.9, 1.7, 7, 1, 3, 0.5)
  doorBank(k, 0, 3.66, 32.13, 5.4, 2.3, 4)
  k.box(0, 6.84, 31.55, 7.1, 0.09, 1.1, 0x59544f)
  for (const s of [-1, 1]) {
    k.box(s * 3.49, 5.2, 31.55, 0.09, 3.26, 1.06, 0x59544f)
    k.box(s * 3.07, 4.4, 32.04, 0.78, 1.5, 0.06, 0x4d5a60, 0, 0, 0, Surface.Glass)
  }
  for (let i = -5; i <= 5; i++) k.box(i * 0.92, 6.52, 33.4, 0.09, 0.16, 4.7, 0x5b7174)
  for (let i = 0; i < 4; i++) k.box(0, 6.5, 31.3 + i * 1.46, 9.3, 0.13, 0.09, 0x5b7174)
  k.quad([-4.65, 6.62, 31.1], [4.65, 6.62, 31.1], [4.65, 6.62, 35.8], [-4.65, 6.62, 35.8], snowFree ? 0x86a9a8 : snow, snowFree ? Surface.Glass : Surface.Matte)
  for (const u of [-3.2, 0, 3.2]) k.beam([u, 9.2, curtain(u) + 0.1], [u, 6.64, 35.2], 0.05, graphite)
  staircase(k, 0, 34.08, 12.23, 3.64, 7.63)
  // Railing along the edge of the platform.
  for (const s of [-1, 1]) {
    for (const h of [0.42, 0.72, 1.04]) k.box(s * 16.95, 3.65 + h, 34.05, 21.4, h > 1 ? 0.06 : 0.035, h > 1 ? 0.07 : 0.035, 0x9aa4aa, 0, 0, 0, Surface.Copper)
    for (let i = 0; i <= 14; i++) k.box(s * (6.25 + i * 1.528), 4.17, 34.05, 0.055, 1.04, 0.055, 0x9aa4aa, 0, 0, 0, Surface.Copper)
  }
  k.box(0, 30.04, 23.01, 29, 0.43, 9.74, snow)
  // Three plant rooms rise behind the frame; the middle one is taller.
  for (const [u, v, w, d, h] of [
    [0, 23.39, 14.6, 8.34, 4.7],
    [16.6, 24.2, 8.6, 6.9, 3.2],
    [-16.6, 24.2, 8.6, 6.9, 3.2],
  ]) {
    k.box(u, 30.22 + h / 2, v, w, h, d, 0xd5d9d6)
    k.box(u, 30.3 + h, v, w + 0.2, 0.17, d + 0.17, snow)
    for (const s of [-1, 1]) {
      const face = v + s * (d / 2 + 0.03)
      for (let y = 30.7; y < 30 + h; y += 0.46) k.panel(u, y, face, w, 0.026, 0xaab1b3)
      if (u) continue
      k.panel(0, 32.95, face + s * 0.03, 1.5, 1.15, 0x34424a, Surface.Glass)
      k.panel(0, 31.1, face + s * 0.03, 4.1, 0.62, 0x34424a, Surface.Glass)
      for (const x of [-5.5, 5.5]) for (const y of [32.8, 33.6]) k.panel(x, y, face + s * 0.03, 2.3, 0.32, 0x34424a, Surface.Glass)
    }
  }
}

function skylight(k: WorldKit) {
  const cx = 3.94,
    r = 9.72,
    low = 8.52,
    top = 20.47
  k.box(cx, 5.97, 0, 2 * r, 4.78, 2 * r, 0x456974)
  k.box(cx, low - 0.18, 0, 2 * r + 0.56, 0.43, 2 * r + 0.56, stoneTrim)
  // Four glazed facets, each sampled in rows of progressively shorter panes.
  const corners = [
    [-r, r],
    [r, r],
    [r, -r],
    [-r, -r],
    [-r, r],
  ]
  for (let i = 0; i < 4; i++) {
    const [x, z] = corners[i],
      [a, b] = corners[i + 1]
    const at = (u: number, t: number): Point => [
      cx + (x + (a - x) * u) * (1 - t),
      low + (top - low) * t,
      (z + (b - z) * u) * (1 - t),
    ]
    for (let j = 0; j < 10; j++) {
      const s = j / 10,
        t = s + 0.1
      for (let n = 0; n < 10; n++) {
        const l = n / 10,
          h = l + 0.1
        const hue =
          [0x508788, 0x80b5b2, 0x659e9e, 0x497e83][i] + (n % 2 ? 0x030403 : 0) + (j % 2 ? 0x040607 : 0)
        if (j === 9) k.triangle(at(l, s), at(h, s), at(0, 1), hue, Surface.Glass)
        else k.quad(at(l, s), at(h, s), at(h, t), at(l, t), hue, Surface.Glass)
      }
      k.beam(at(0, s), at(1, s), 0.105, 0xb2d0ce)
      k.beam(at(s, 0), at(0, 1), j === 0 ? 0.26 : 0.116, j === 0 ? 0xd5e9ea : 0x57747b)
    }
  }
  k.cylinder(cx, top + 0.077, 0, 0.29, 0.58, 0.38, 8, snow)
}

export function buildLibrary(k: WorldKit, signs: Inscriptions, b: Building) {
  const { x, z } = b.area
  k.place(x, 0, z)
  k.box(0, 1.79, 0, 67.83, 3.58, 53.45, 0xbfb4a8)
  k.box(0, 3.602, 0, 67.93, 0.058, 53.5, snow)
  skylight(k)
  for (const s of [1, -1]) {
    k.place(x, 0, z, s === 1 ? 0 : Math.PI)
    readingWing(k, s === 1)
    signs.panel(x, 9.34, z + s * (s === 1 ? 28.89 : 27.21), 4.63, 0.94, s === 1 ? 0 : Math.PI, ['name', '图书馆'])
    k.place(x, 0, z, (s * Math.PI) / 2)
    curtainWall(k, s === -1)
    if (s === 1) eastCore(k)
    else westEntry(k)
  }
  const u = 7 * bay
  const slope = (curtain(u + 1) - curtain(u - 1)) / 2
  k.place()
  // The photographed inscription spans three floors on the southern half of the west wall.
  return { x: x - curtain(u), y: 3.64 + 4.5 * 3.69, z: z + u, angle: -Math.PI / 2 - Math.atan(slope) }
}
