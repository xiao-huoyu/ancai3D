import { gymSouth, gymPorch, type Building } from '../data/campus'
import { edges } from '../data/geometry'
import { snowFree } from '../data/scenery'
import { chalk, doorBank, glazing, graphite, snow, staircase } from './facade'
import type { Inscriptions } from './inscriptions'
import { Surface, type WorldKit, type Point } from './kit'

const aluminium = 0xbac4cd
const roofTone = 0xbb4f39
// Both vaults spring from the two long edges in the measured footprint.
// The paired lights follow the cylindrical skin, not horizontal roof boxes.
function hallRoof(
  k: WorldKit,
  z: number,
  half: number,
  rise: number,
  wide: number,
  base: number,
  large: boolean,
) {
  const root = base + 0.37
  const top = (t: number) => root + rise * (1 - t * t)
  const at = (u: number, t: number, lift = 0): Point => [u, top(t) + lift, z + t * half]
  const strip = (a: number, b: number, t0: number, t1: number, h: number, col: number, lit = false) => {
    k.quad(
      at(a, t0, h),
      at(a, t1, h),
      at(b, t1, h),
      at(b, t0, h),
      col,
      lit ? Surface.Glass : h === 0 ? Surface.Copper : Surface.Matte,
    )
  }
  const n = 32
  for (let i = 0; i < n; i++) {
    const a = (2 * i) / n - 1,
      b = (2 * (i + 1)) / n - 1
    strip(-wide, wide, a, b, 0, i % 4 === 0 ? 0xb34b35 : roofTone)
    strip(-wide, wide, a, b, -0.41, 0x893c30)
    if (i > 0 && i % 2 === 0) strip(-wide, wide, a, a + 0.0035, 0.027, 0xd77355)
    for (const s of [-1, 1]) {
      // Deep glazed gables and an exposed rim, continuing to the spring line.
      const x = s * (wide - 0.64)
      k.quad(
        [x, base - 0.04, z + a * half],
        at(x, a),
        at(x, b),
        [x, base - 0.04, z + b * half],
        i % 3 === 1 ? 0x324c62 : 0x263e51,
        Surface.Glass,
      )
      // The gable mullions are flush with fixed glazing. Give them one
      // face each, reserving solids for the exposed lip and steel frame.
      const x0 = x + s * 0.15
      const delta = (i % 4 ? 0.0565 : 0.115) / half
      k.quad([x0, base - 0.06, z + (a - delta) * half], [x0, base - 0.06, z + (a + delta) * half],
        at(x0, a + delta), at(x0, a - delta), 0xa5b2bd)
      k.beam(at(wide * s, a, -0.17), at(wide * s, b, -0.17), 0.59, chalk, 0.31)
      k.beam(at((wide - 0.42) * s, a, -0.43), at((wide - 0.42) * s, b, -0.43), 0.18, graphite)
      if (i >= 4 && i < 28) {
        const x1 = x + s * 0.24, x2 = x + s * 0.20
        const h = i % 2 ? -1.37 : -0.44, j = i % 2 ? -0.44 : -1.37
        k.quad(at(x1, a, -1.43), at(x1, b, -1.43), at(x1, b, -1.29), at(x1, a, -1.29), aluminium)
        k.quad(at(x2, a, h - 0.05), at(x2, b, j - 0.05), at(x2, b, j + 0.05), at(x2, a, h + 0.05), stoneSteel)
      }
    }
    if (i >= 6 && i < 26) {
      for (const mid of [-14.1, 0, 14.1]) {
        // Six triangular lanterns are visible above the south lip. Each
        // ridge follows the barrel in depth, with a glazed end at either end.
        for (const s of [-1, 1]) {
          const u = mid + s * 1.56
          for (const d of [-1.2, 1.2]) {
            const side = u + d
            k.quad(at(side, a), at(side, b), at(side, b, 0.26), at(side, a, 0.26), 0x566572)
            k.quad(at(side, a, 0.26), at(side, b, 0.26), at(u, b, 1.52), at(u, a, 1.52), 0x6293a4, Surface.Glass)
            k.quad(at(side, a, 0.31), at(side, a + 0.004, 0.31), at(u, a + 0.004, 1.57), at(u, a, 1.57), aluminium)
            strip(side - 0.081, side + 0.081, a, b, 0.346, 0xb8c7d2)
          }
          strip(u - 0.053, u + 0.053, a, b, 1.56, 0x8ea3aa)
          if (i === 6 || i === 25) {
            const t = i === 6 ? a : b
            k.triangle(at(u - 1.2, t, 0.26), at(u + 1.2, t, 0.26), at(u, t, 1.52), 0x5486a1, Surface.Glass)
            for (const d of [-1.2, 0, 1.2]) k.beam(at(u + d, t, 0.26), at(u, t, 1.52), 0.088, aluminium)
            k.beam(at(u - 1.214, t, 0.19), at(u + 1.214, t, 0.19), 0.37, aluminium, 0.13)
          }
        }
      }
    }
  }
  // Snow lingers near the crown. Follow the curve in strips instead of
  // drawing rectangular blocks over the barrel or the two glass runs.
  if (!snowFree) for (const [u, v] of [
    [-wide + 0.52, -17.37],
    [-10.83, -3.25],
    [3.25, 10.83],
    [17.37, wide - 0.52],
  ]) {
    const steps = Math.ceil(v - u)
    for (const side of [-1, 1]) {
      const drift = (j: number, t: number) => {
        const x = u + (j * (v - u)) / steps
        const taper = 0.45 + (0.55 * Math.min(j, steps - j, 3)) / 3
        const width =
          (0.099 + 0.023 * Math.sin(1.743 * x + z + side) + 0.024 * Math.cos(x * 0.842 + side)) * taper
        return at(x, t * side * width, 0.088)
      }
      for (let j = 0; j < steps; j++)
        for (let row = 0; row < 2; row++) {
          const a = row / 2,
            b = a + 0.5
          k.quad(drift(j, a), drift(j, b), drift(j + 1, b), drift(j + 1, a), row ? 0xe8edf1 : 0xf6fbff, Surface.Flat)
        }
    }
  }
  for (const s of [-1, 1]) {
    k.box(s * (wide - 0.54), base, z, 0.71, 0.26, 2 * half, stoneSteel)
    if (s === 1 && large) continue
    k.box(0, root - 0.11, z + s * half, 2 * wide, 0.57, 0.21, 0x9d422d)
    k.box(0, root - 0.48, z + s * half, 2 * wide + 0.12, 0.15, 0.39, chalk)
  }
  if (large) eave(k, wide, z + half, root)
}

const stoneSteel = 0x8799a8
function eave(k: WorldKit, wide: number, z: number, y: number) {
  const bottom = y - 4.82,
    overhang = 6.93
  const at = (u: number, t: number, h = 0): Point => [u, y - 4.82 * t + h, z + t * overhang]
  const tile = (a: number, b: number, t: number, v: number, h: number, c: number, flat = false) =>
    k.quad(
      at(a, t, h),
      at(a, v, h),
      at(b, v, h),
      at(b, t, h),
      c,
      flat && h > 0 ? Surface.Glass : h === 0 ? Surface.Copper : Surface.Matte,
    )
  tile(-wide, wide, 0, 1, 0, roofTone)
  tile(-wide, wide, 0, 1, -0.43, 0x795444, true)
  for (const s of [-1, 1]) {
    k.beam(at(wide * s, 0, -0.16), at(wide * s, 1, -0.16), 0.63, chalk, 0.32)
    k.triangle(
      [wide * s, y - 0.46, z],
      [wide * s, bottom - 0.47, z],
      [wide * s, bottom - 0.47, z + overhang],
      0x718392,
      Surface.Flat,
    )
  }
  const n = 16,
    step = (2 * (wide - 2.85)) / n
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * step,
      l = u - step * 0.406,
      r = u + step * 0.406
    tile(l - 0.084, r + 0.084, 0.162, 0.829, 0.051, 0xa44430)
    tile(l, r, 0.18, 0.814, 0.082, 0x243947, true)
    tile(l + 0.08, r - 0.08, 0.21, 0.49, 0.11, i % 3 ? 0x3a5469 : 0x415e6e, true)
    tile(l + 0.08, r - 0.08, 0.516, 0.788, 0.11, 0x2e4557, true)
    tile(u - 0.044, u + 0.044, 0.17, 0.81, 0.143, graphite)
    for (const t of [0.35, 0.65]) tile(l, r, t, t + 0.012, 0.136, graphite)
    tile(l - 0.25, l - 0.179, 0, 0.98, 0.055, 0xda775e)
  }
  for (const t of [0.06, 0.12, 0.897, 0.956]) tile(-wide, wide, t, t + 0.017, 0.075, 0xd36344)
  k.box(0, bottom - 0.18, z + overhang, 2 * wide + 0.028, 0.48, 0.25, 0x8c3c31)
  k.box(0, bottom - 0.99, z + overhang - 0.46, 2 * wide, 0.093, 0.14, graphite)
  for (let i = -8; i <= 8; i++) {
    const u = (wide - 0.17) * i / 8
    k.beam(at(u, 0, -0.51), at(u, 1, -0.51), 0.16, stoneSteel)
    if (i < 8) {
      const point: Point = [u + (wide - 0.17) / 16, bottom - 0.99, z + overhang - 0.46]
      for (const a of [u, u + (wide - 0.17) / 8]) k.beam(point, at(a, 0.99, -0.49), 0.084, aluminium)
    }
  }
}

// The perforated bronze relief hangs over two dark grilles. Trace the
// principal poses, including the swimmer, rather than adding text to the wall.
function relief(k: WorldKit, z: number) {
  const bronze = 0xe69f54
  const stroke = (u: number, ...points: [number, number][]) => {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1], [c, d] = points[i]
      const scale = 0.066 / Math.hypot(c - a, d - b)
      const dx = (d - b) * scale, dy = (a - c) * scale
      k.quad([u + a - dx, b - dy, z], [u + a + dx, b + dy, z], [u + c + dx, d + dy, z], [u + c - dx, d - dy, z], bronze)
    }
  }
  const circle = (x: number, y: number) => k.cylinder(x, y, z, 0.175, 0.175, 0.083, 8, bronze, Math.PI / 2)
  for (const s of [-1, 1]) {
    const x = s * 3.86
    k.panel(x, 1.96, z - 0.25, 7.27, 3.14, 0x142636)
    for (let i = -10; i <= 10; i++) k.panel(x + i * 0.331, 1.96, z - 0.17, 0.103, 3.13, 0xb5c0ca)
  }
  for (const [x, dir] of [[-6.08, 1], [-1.62, -1], [1.5, -1], [3.69, 1]]) {
    circle(x + dir * 0.23, 2.86)
    stroke(x, [-0.76 * dir, 1.21], [-0.28 * dir, 1.56], [0, 2.1], [0.16 * dir, 2.58])
    stroke(x, [-0.02, 2.05], [0.56 * dir, 1.98], [0.87 * dir, 1.47])
    stroke(x, [-0.77 * dir, 2.15], [-0.26 * dir, 2.61], [0.26 * dir, 2.49], [0.71 * dir, 2.94])
  }
  circle(-4.44, 2.96)
  stroke(-3.93, [-0.73, 1.96], [-0.23, 1.78], [0.31, 1.37], [0.88, 1.82])
  stroke(-3.93, [-0.03, 1.72], [-0.29, 2.47], [0.04, 2.72], [0.37, 2.47], [0.93, 2.76])
  circle(5.73, 2.47)
  stroke(6, [-0.96, 2.18], [-0.38, 2.36], [0.05, 2.29], [0.48, 2.65], [1.15, 2.16])
  for (const h of [1.52, 1.85])
    stroke(6, [-0.98, h], [-0.43, h + 0.15], [0, h + 0.1], [0.63, h - 0.07], [1.04, h])
}

// South entrance. Eight crimson insets per row on the silver fascia,
// twin portals below and two narrow reflective slots in each stone pier.
function frontSteps(k: WorldKit, signs: Inscriptions) {
  const { x, z, yaw, w, nx, nz } = gymSouth
  const { depth, rise, width, run, stairX } = gymPorch
  k.place(x, 0, z, yaw)
  const stone = 0xbda99d
  k.box(0, 9, 0.26, w - 0.38, 15.81, 0.86, 0x68717a)
  for (const s of [-1, 1]) {
    const span = w / 2 - 19.5, u = s * (19.5 + span / 2)
    for (const y of [6.61, 11.48]) glazing(k, u, y, 0.75, span - 0.4, 1.39, 9, 1, 0, 0)
    for (let j = 0; j < 14; j++) {
      const y = 4.36 + j * 0.49
      if (Math.abs(y - 6.61) > 0.8) k.box(u, y, 0.89, span - 0.11, 0.085, 0.41, stoneSteel)
    }
    k.box(16.19 * s, 8.25, 1.05, 6.62, 8.56, 0.91, stone, 0, 0, 0, Surface.Granite)
    for (const a of [14.81, 17.51]) {
      k.panel(s * a, 6.35, 1.53, 0.8, 4.45, 0x4c585e)
      for (let j = 0; j < 4; j++) k.panel(s * a, 4.69 + j * 1.096, 1.59, 0.68, 1.03, 0xb4c5cb, Surface.Glass)
    }
    k.box(s * (w / 4 + 3.13), 2.05, depth / 2, w / 2 - 6.26, 4.09, depth, 0x989da4)
    for (let i = 0; i < 8; i++) {
      const x = s * (20.93 + i * 1.67)
      k.panel(x, 2.12, depth + 0.045, 1.22, 2.36, 0x324856)
      k.panel(x, 2.79, depth + 0.087, 1.13, 0.79, 0x5a7281, Surface.Glass)
    }
  }
  k.box(0, 13.93, 0.87, 39.14, 3.27, 0.61, aluminium)
  k.box(0, 10.68, 1.17, 25.78, 4.73, 0.72, 0xc8d1d4)
  for (let i = -8; i <= 8; i++)
    k.panel(1.535 * i, 10.69, 1.554, 0.037, 4.71, 0x8c9aa2)
  for (const y of [9.43, 11.63]) {
    k.panel(0, y, 1.557, 25.79, 0.038, stoneSteel)
    for (let i = 0; i < 8; i++) {
      const u = (i - 3.5) * 3.07
      k.box(u, y, 1.627, 1.25, 1.17, 0.218, 0x5a1d27)
      k.panel(u, y, 1.773, 1.05, 0.98, 0x972433)
    }
  }
  glazing(k, 0, 6.25, 0.79, 25.74, 4.26, 17, 1, 27, 0, false, 0.053)
  for (let i = 0; i <= 17; i++) {
    const u = (i - 8.5) * 1.51
    k.box(u, 6.25, 0.956, 0.093, 4.27, 0.16, 0xdce4df)
    if (i > 0) k.panel(u - 0.755, 7.55, 1.02, 1.43, 1.48, 0xc2d6de, Surface.Glass)
  }
  for (const s of [-1, 1]) {
    k.box(s * 5.2, 5.47, 1.2, 8.19, 2.78, 0.64, chalk)
    doorBank(k, s * 5.2, rise + 0.03, 1.59, 7.05, 2.28, 4)
  }
  // Keep a small navigation plate by the doors, clear of the red squares.
  signs.panel(x + nx * 1.67 + nz * 13.74, 5.31, z + nz * 1.67 - nx * 13.74, 1.47, 0.51, yaw, ['gym', '体育馆'])
  k.box(0, 1.95, depth / 2, 13.73, 3.89, depth - 0.18, stone, 0, 0, 0, Surface.Granite)
  k.box(0, 3.61, depth, 15.74, 0.82, 0.24, stone, 0, 0, 0, Surface.Granite)
  relief(k, depth + 0.28)
  for (const s of [-1, 1]) {
    const u = stairX * s
    // Two flights separated by a broad tread halfway down. Blocking faces
    // under the steps would be fully buried, so only model riser and tread.
    const at = (i: number) => depth + (run - 1.28) * i / 26 + (i > 12 ? 1.28 : 0)
    const left = u - width / 2, right = u + width / 2
    for (let j = 0; j < 26; j++) {
      const y = rise * (1 - j / 26), v = at(j + 1)
      k.quad([left, y, at(j)], [left, y, v], [right, y, v], [right, y, at(j)], j % 5 ? 0xc6c2c1 : snow)
      k.panel(u, y - rise / 52, v, width, rise / 26, 0x867f79)
    }
    for (const side of [-1, 1]) {
      const a = u + side * (width / 2 - 0.14)
      const path = [[depth, rise], [at(12), rise * 14 / 26], [at(13), rise * 14 / 26], [depth + run, 0]]
      for (let j = 1; j < path.length; j++) {
        const [b, h] = path[j - 1], [c, g] = path[j]
        if (g === 0) k.triangle([a, 0, b], [a, h, b], [a, 0, c], stone, Surface.Granite)
        else k.quad([a, 0, b], [a, h, b], [a, g, c], [a, 0, c], stone, Surface.Granite)
        k.beam([a, h + 0.08, b], [a, g + 0.08, c], 0.43, stone, 0.37)
        for (const dy of [0.34, 0.96]) k.beam([a, h + dy, b], [a, g + dy, c], 0.084, dy < 0.4 ? snow : graphite, dy < 0.4 ? 0.45 : 0.09)
        const n = j === 2 ? 1 : 4
        for (let i = j === 1 ? 0 : 1; i <= n; i++)
          k.box(a, h + (g - h) * i / n + 0.63, b + (c - b) * i / n, 0.075, 0.69, 0.08, graphite)
      }
    }
    for (let j = 0; j < 9; j++) {
      const x = s * (21 + j * 1.51)
      k.box(x, 4.64, depth - 0.21, 0.078, 0.97, 0.102, graphite)
    }
    for (const y of [4.64, 5.07]) k.box(s * 26.9, y, depth - 0.21, 12.31, 0.086, 0.102, graphite)
  }
  k.box(0, rise - 0.22, depth / 2, w + 0.06, 0.43, depth + 0.06, 0x939eaa)
  k.box(0, rise + 0.022, depth / 2, w + 0.082, 0.058, depth + 0.053, 0xc6cdd4)
  k.box(0, rise + 0.072, depth - 0.33, w + 0.08, 0.063, 0.67, snow)
  for (let i = -13; i <= 13; i++) k.box(i * 2.42, rise + 0.074, 3.41, 0.048, 0.029, 5.32, 0xa5b1bb)
  for (let i = -5; i <= 5; i++) k.box(1.51 * i, rise + 0.54, depth - 0.16, 0.088, 1.07, 0.11, graphite)
  for (const y of [4.59, 5.14]) k.box(0, y, depth - 0.16, 15.04, 0.086, 0.09, graphite)
  k.box(0, 0.122, 13.94, 13.44, 0.244, 4.47, 0x90877f)
  k.box(0, 0.591, 13.94, 12.87, 0.747, 3.92, 0x435c44)
  k.box(0, 0.982, 13.94, 12.84, 0.082, 3.88, snow)
  for (let j = -5; j <= 5; j++) {
    k.pebble(j * 1.1, 0.88, 13.53, 1.33, 0.4, 1.95, 0x546639)
    k.pebble(j * 1.1, 1.186, 13.51, 1.06, 0.184, 1.75, snow)
  }
}

// Continuous silver cladding with two dark strips and exposed steel supports.
function elevation(k: WorldKit, w: number, barrel: boolean, east: boolean) {
  k.box(0, 2.04, 0.037, w - 0.08, 4.08, 0.25, 0x878f99)
  const n = Math.floor(w / 3.35)
  for (let j = 0; j < n; j++) {
    const u = ((j - (n - 1) / 2) * w) / n
    k.panel(u, 2.26, 0.21, 0.85, 1.75, j % 5 === 0 ? 0xe8c291 : 0x354c61)
  }
  for (const y of [4.19, 8.34, 9.42, 10.5, 11.58, 12.66, 16.76])
    k.box(0, y, 0.08, w - 0.04, y === 4.19 ? 0.27 : 0.093, 0.33, 0x758592)
  for (const y of [6.12, 14.66]) {
    glazing(k, 0, y, 0.226, w - 3.32, 3.01, n * 2, 1, y, 0.06)
    for (const dy of [-1.6, 1.6]) k.box(0, y + dy, 0.23, w - 3, 0.142, 0.5, aluminium)
  }
  const piers = Math.round(w / 7.85)
  for (let i = 0; i <= piers; i++) {
    const u = (i / piers - 0.5) * (w - 3.34)
    k.box(u, 10.49, 0.273, 0.56, 13.21, 0.48, 0xc4ced4)
    if (barrel) {
      k.beam([u, 4.13, 1.14], [u, 16.97, 0.87], 0.23, stoneSteel)
      for (const dir of [-1, 1]) k.beam([u, 12.12, 1.04], [u + dir * 1.27, 16.79, 1.09], 0.149, aluminium)
      k.cylinder(u, 10.61, 0.673, 0.161, 0.214, 13.2, 7, graphite)
      k.box(u, 16.8, 0.91, 0.46, 0.35, 1.84, 0x9cabb6)
      for (const y of [7.51, 13.3]) k.box(u, y, 0.49, 0.6, 0.31, 0.88, 0xd8dedf)
    }
  }
  if (barrel) {
    k.panel(0, 11.31, 0.38, w - 1.67, 1.54, 0x364960)
    for (let j = 0; j < 6; j++) k.box(0, 10.59 + j * 0.271, 0.49, w - 1.54, 0.112, 0.135, stoneSteel)
  }
  if (!east) {
    if (barrel) {
      k.box(0, 2.016, 1.2, w, 4.03, 2.41, 0x88949e)
      for (let i = 0; i < n; i++) k.panel(((i + 0.5 - n / 2) * w) / n, 2.18, 2.463, 1.56, 1.86, 0x3f5870)
      k.box(0, 4.11, 1.31, w + 0.04, 0.158, 2.72, snow)
    }
    return
  }
  // A low podium, stair and door bank on each of the east-facing courts.
  k.box(0, 1.956, 1.98, w - 0.3, 3.91, 4.07, 0x9ea6af)
  k.box(0, 3.998, 2.054, w, 0.14, 4.21, snow)
  k.box(0, 0.53, 4.045, w - 0.35, 1.06, 0.15, 0x7c828d)
  for (let i = 0; i < n; i++) {
    const u = ((i - (n - 1) / 2) * w) / n
    k.panel(u, 2.26, 4.083, 0.77, 1.93, 0x41586a)
  }
  for (const s of [-1, 1]) {
    const w2 = w * 0.5 - 6.39
    const u = s * (w2 / 2 + 6.23)
    for (const h of [4.46, 5.05]) k.box(u, h, 4, w2, 0.074, 0.11, graphite)
    for (let j = 0; j <= 12; j++) k.box(u + w2 * (j / 12 - 0.5), 4.58, 4, 0.092, 1, 0.12, graphite)
  }
  staircase(k, 0, 4.11, 12.34, 4.07, 8.65)
  doorBank(k, 0, 4.08, 1.1, 10.64, 3.53, 4)
  k.box(0, 7.76, 1.28, 13.69, 0.32, 3.4, graphite)
  k.box(0, 8, 1.28, 13.86, 0.159, 3.52, snow)
}

export function buildGym(k: WorldKit, signs: Inscriptions, b: Building) {
  const { x, z, w } = b.area
  for (const e of edges(b.ring)) {
    k.place(e.x, 0, e.z, e.yaw)
    if (e.nz > 0.92 && e.w > 60) {
      frontSteps(k, signs)
      continue
    }
    if (e.w > 40) {
      const front = e.nx > 0.92
      elevation(k, e.w, Math.abs(e.nx) > 0.92, front)
      if (front && e.w > 65) {
        k.box(0, 10.26, 0.51, 13.96, 3.16, 0.7, 0x36536a)
        signs.label('体育馆', e.x + e.nx * 0.94, 10.27, e.z + e.nz * 0.94, 8.5, e.yaw)
      }
      if (front) {
        k.place(x, 0, z)
        const large = e.w > 65
        hallRoof(
          k,
          e.z - z,
          e.w * 0.5 + 1.15,
          large ? 7.05 : 5.65,
          w / 2 + (large ? 1.51 : 0.68),
          b.height + 0.25,
          large,
        )
      }
    } else if (e.w > 6) glazing(k, 0, 9.01, 0.09, e.w - 0.46, 11.26, 6, 3, 0)
  }
  k.place()
}
