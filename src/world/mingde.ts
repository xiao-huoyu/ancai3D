import { mingdeSteps, type Building } from '../data/campus'
import type { Inscriptions } from './inscriptions'
import { Surface, type WorldKit } from './kit'
import { chalk, doorBank, glazing, graphite, snow, staircase } from './facade'

const pi = Math.PI,
  granite = 0x88868b,
  frost = 0xd8dce2,
  steel = 0x52606b,
  floor = 2.8

// Keep the southern photo's four upper classroom rows above the two ribbons
// and tall ground floor. The blank stone blades rise above the roof screen.
function towers(k: WorldKit, b: Building) {
  const { x, z } = b.area
  for (const s of [-1, 1]) {
    k.place(x, 0, z)
    k.box(s * 13.54, 4.72, 7.5, 12.68, 9.44, 19, chalk, 0, 0, 0, Surface.Granite)
    k.box(s * 21.23, 4.72, 8, 2.85, 9.44, 10, 0xa7aeb4)
    k.box(s * 14.52, 14.93, 7.5, 15.64, 11.11, 19, chalk, 0, 0, 0, Surface.Granite)
    k.box(s * 14.52, 20.56, 7.5, 15.82, 0.17, 19.17, snow)
    // Tall, glazed inner bay. The front wall returns towards the skywalk.
    k.box(s * 8.01, 15.81, 11.8, 2.79, 12.8, 10.57, steel)
    curtain(k, s * 8.01, 15.88, 17.13, 2.76, 12.65, 4, 8)
    k.box(s * 21.61, 12.96, 15.18, 1.59, 18.63, 3.91, chalk, 0, 0, 0, Surface.Granite)
    k.box(s * 20.22, 12.96, 16.88, 1.26, 18.63, 0.42, steel)
    for (let j = 0; j < 7; j++) {
      const y = 4.54 + j * floor
      k.panel(s * 20.22, y, 17.132, 1.18, 1.57, 0x394e60, Surface.Glass)
      k.panel(s * 20.22, y + 0.43, 17.155, 1.19, 0.086, graphite)
    }
    // One full-width lintel and narrow transverse ribs over the actual void.
    for (const v of [16.92, 8.47]) {
      k.box(s * 14.53, 22.03, v, 15.88, 0.74, 0.51, frost, 0, 0, 0, Surface.Granite)
      k.box(s * 14.53, 22.45, v, 15.98, 0.11, 0.58, snow)
    }
    for (let j = 0; j <= 10; j++)
      k.box(s * (9.57 + j), 21.97, 12.68, 0.24, 0.36, 8.42, frost)
    k.box(s * 14.6, 21.46, 3.37, 11.45, 1.89, 9.7, chalk)
    k.box(s * 14.6, 22.51, 3.37, 11.72, 0.21, 9.95, snow)
    for (let j = 0; j < 6; j++) {
      const y = 5.35 + floor * j,
        start = j < 2 ? 7.32 : 9.58,
        w = 19.52 - start
      windowRow(k, s * (start + w / 2), y, 17, w, j < 2 ? 11 : 9, j + 2)
      // Box units stagger below the actual window band, not over the glass.
      for (const dx of [10.1, 14.7, 19.07]) {
        if (j === 0 && dx < 13) continue
        k.box(s * dx, y - 1.06, 17.34, 0.67, 0.64, 0.5, 0xaca9a3)
        k.panel(s * dx, y - 1.061, 17.61, 0.48, 0.46, 0x565e60)
        for (const m of [-1, 0, 1])
          k.panel(s * dx, y - 1.061 + m * 0.099, 17.631, 0.48, 0.026, 0xb7b9bb)
      }
    }
    // Stone arcade beneath the two stair landings.
    k.box(s * 15.59, 3.76, 17.32, 16.98, 0.61, 0.82, granite)
    k.box(s * 15.59, 4.12, 17.34, 17.11, 0.14, 0.94, snow)
    k.box(s * 14.96, 1.78, 16.97, 10.1, 3.56, 0.27, steel)
    glazing(k, s * 14.96, 1.78, 17.17, 9.88, 3.22, 11, 1, 13, 0.09)
    for (let i = 0; i <= 10; i++) k.box(s * (10.26 + i * 0.94), 1.74, 17.39, 0.32, 3.48, 0.43, 0xa2a5ab)
    k.box(s * 21.16, 1.73, 12.9, 2.77, 3.45, 0.53, steel)
    doorBank(k, s * 21.16, 0.05, 13.23, 2.31, 3.27, 2)
    // North elevations are retained as estimates, using the existing rear survey.
    k.place(x, 0, z, pi)
    glazing(k, s * 13.54, 2.02, 2.09, 12.2, 3.74, 12, 1, 41)
    for (let j = 0; j < 6; j++) {
      const y = j * floor + 5.38
      windowRow(k, s * 14.31, y, 2, 10.46, 8, j + 11)
      k.panel(s * 8.08, y, 2.092, 0.94, 1.18, graphite, Surface.Glass)
    }
    k.box(s * 7.17, 15.66, 2.15, 1.34, 13.64, 0.31, frost)
    k.place(x, 0, z, (-pi * s) / 2)
    curtain(k, s * 11.84, 15.91, -6.56, 10.38, 12.56, 8, 8)
    for (let j = 0; j < 4; j++)
      glazing(k, s * 1.96, 10.95 + floor * j, -6.63, 4.69, 1.25, 5, 1, j)
    k.place(x, 0, z, (pi * s) / 2)
    for (let j = 0; j < 4; j++)
      for (const v of [-0.12, 10.04]) glazing(k, -s * v, 10.95 + floor * j, 22.412, 3.01, 1.29, 3, 1, j)
  }
  k.place(x, 0, z)
}

function windowRow(k: WorldKit, u: number, y: number, v: number, w: number, count: number, seed: number) {
  glazing(k, u, y, v + 0.063, w, 1.36, count * 2, 1, seed, 0.081, true, 0.038)
  for (let i = 1; i < count; i++) k.panel(u + w * (i / count - 0.5), y, v + 0.126, 0.184, 1.47, chalk)
  k.box(u, y + 0.27, v + 0.16, w + 0.15, 0.102, 0.28, 0xbac0c6)
  k.panel(u, y - 0.68, v + 0.138, w + 0.13, 0.084, 0x777675)
}

// These mullions continue through several levels, unlike the transoms on the
// classroom bands. Leave a full 4 cm between the panes and their backing.
function curtain(k: WorldKit, u: number, y: number, v: number, w: number, h: number, cols: number, rows: number) {
  k.panel(u, y, v, w, h, steel)
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++)
      k.panel(
        u + ((i + 0.5) / cols - 0.5) * w,
        y + ((j + 0.5) / rows - 0.5) * h,
        v + 0.04,
        w / cols - 0.057,
        h / rows - 0.066,
        i % 3 === 0 ? 0xbddfea : 0xc8e6f0,
        Surface.Glass,
      )
}

// One thin metal skin over the bridge with a separate dark soffit. Seen from
// the plaza the two lattice arches spring from the roof of the low entrance.
function skywalk(k: WorldKit, b: Building) {
  const { x, z } = b.area
  k.place(x, 0, z)
  k.box(0, 15.54, 8, 13.44, 2.83, 3.29, steel)
  k.box(0, 17.07, 8, 13.6, 0.26, 3.64, 0xa2b2ba)
  k.box(0, 17.27, 8, 13.73, 0.145, 3.76, snow)
  k.box(0, 14.09, 8, 13.56, 0.27, 3.57, graphite)
  for (let i = -6; i <= 6; i++) k.box(i, 13.946, 8, 0.088, 0.13, 3.48, granite)
  const n = 16
  const arch = (i: number) => {
    const a = pi * (i / n - 0.5)
    return [5.21 * Math.sin(a), 9.49 + 4.01 * Math.cos(a)]
  }
  for (const dir of [1, -1]) {
    k.place(x, 0, z + 8, dir === 1 ? 0 : pi)
    curtain(k, 0, 15.56, 1.694, 13.25, 2.68, 15, 2)
    k.panel(0, 15.5, 1.773, 13.39, 0.096, 0x3f4958)
    for (const u of [-4.39, -1.75, 1.74, 4.42])
      k.panel(u, 15.81, 1.782, 0.57, 0.32, 0x909c9f, Surface.Glass)
    for (let i = 0; i < n; i++) {
      const [u, y] = arch(i),
        [v, h] = arch(i + 1)
      for (const dy of [0, 0.45])
        k.beam([u, y + dy, 1.52], [v, h + dy, 1.52], 0.101, frost)
      k.beam([u, y + (i % 2) * 0.45, 1.52], [v, h + ((i + 1) % 2) * 0.45, 1.52], 0.063, steel)
      if (i === 0 || i === 2) {
        for (const s of [1, -1])
          k.beam([s * u, y + 0.36, 1.52], [s * u * 0.74, 13.97, 1.52], 0.119, frost)
      }
    }
  }
  k.place(x, 0, z)
}

function portal(k: WorldKit, signs: Inscriptions, b: Building, south: boolean) {
  const dir = south ? 1 : -1,
    core = south ? 14 : -1,
    v = core + 3.15,
    yaw = south ? 0 : pi
  k.place(b.area.x, 0, b.area.z, yaw)
  k.box(0, 1.93, core + 0.24, 14.47, 3.86, 0.52, steel)
  glazing(k, 0, 2.18, core + 0.58, 14.33, 3.49, 17, 1, 39, 0.073, false, 0.035)
  doorBank(k, 0, 0.35, core + 0.77, 6.12, 3.03, 4)
  staircase(k, 0, core + 0.89, 13.66, 0.36, 2.68, false)
  for (let j = 0; j < 2; j++) windowRow(k, 0, 5.35 + j * floor, core, 14.13, 12, 3 + j)
  k.box(0, 9.21, core + 0.12, 14.32, 1.12, 0.28, chalk)
  if (south)
    signs.panel(b.area.x, 9.23, b.area.z + dir * (core + 0.325), 5.37, 1.09, yaw, ['name', '明德楼'])
  else
    for (let i = 0; i < 3; i++)
      signs.panel(b.area.x + 7.17, 20.38 - i * 1.27, b.area.z - 2.358, 1.14, 1.17, yaw, ['brush', '明德楼'[i]])
  // 17 alternating fins over a wider, sparsely supported entrance.
  k.box(0, 6.09, core + 1.77, 11.91, 0.69, 3.46, 0x85868c)
  k.box(0, 6.49, core + 1.77, 12.03, 0.114, 3.57, snow)
  for (let i = -8; i <= 8; i++) {
    k.box(i * 0.721, 5, v, i % 2 ? 0.153 : 0.346, 1.67, 0.49, 0xa2a3a6)
    if (i % 2 === 0 && i) k.box(i * 0.721, 2.22, v, 0.354, 3.71, 0.52, granite)
  }
  k.box(0, 3.96, v, 11.94, 0.43, 0.73, granite)
  for (const s of [-1, 1]) k.glow(s * 3.6, 3.48, v, 1.93, 0xffb573, 0.25)
  for (const h of [10.07, 10.27, 10.49]) k.panel(0, h, core + 0.12, 13.41, 0.039, granite)
  for (let i = -5; i <= 5; i++) k.panel(i * 1.33, 10.12, core + 0.12, 0.045, 0.81, granite)
}

// The beige lecture halls sit below the five-storey wings. Separating them
// leaves the dark strip of corridor windows visible above their recessed roofs.
function wings(k: WorldKit, b: Building) {
  const { x, z } = b.area
  for (const s of [-1, 1]) {
    k.place(x, 0, z)
    k.box(s * 33.81, 7.69, -10.95, 22.38, 15.38, 12.1, chalk, 0, 0, 0, Surface.Granite)
    k.box(s * 33.81, 15.48, -10.95, 22.65, 0.28, 12.35, snow)
    k.box(s * 41.24, 7.69, -1.33, 7.52, 15.38, 7.17, chalk)
    k.box(s * 41.25, 15.5, -1.33, 7.67, 0.25, 7.35, snow)
    for (let j = 0; j < 5; j++) {
      const y = 2.14 + j * 2.88
      glazing(k, s * 29.94, y, -4.82, 14.44, 1.66, 15, 1, 12 + j, 0.042, true)
      k.box(s * 29.94, y - 0.93, -4.69, 14.87, 0.29, 0.59, chalk)
      windowRow(k, s * 41.26, y, 2.25, 6.98, 5, j)
    }
    for (const v of [-16.33, -5.47])
      k.box(s * 33.81, 17.01, v, 22.37, 0.4, 0.4, chalk)
    for (let i = 0; i <= 10; i++) {
      const u = s * (22.91 + i * 2.18)
      if (i % 2 === 0)
        for (const v of [-16.33, -5.47]) k.box(u, 16.19, v, 0.31, 1.54, 0.36, chalk)
      k.box(u, 17.12, -10.89, 0.28, 0.29, 11.33, snow)
    }
    for (const u of [28.01, 39.57]) {
      k.box(s * u, 3.58, 9.62, 10.79, 6.92, 14.78, 0xb6aa9f, 0, 0, 0, Surface.Granite)
      k.box(s * u, 0.42, 9.62, 10.83, 0.84, 14.86, 0x797777)
      k.box(s * u, 7.07, 9.62, 10.92, 0.24, 14.93, snow)
      for (let i = -2; i <= 2; i++) k.box(s * u + i * 1.16, 4.26, 17.07, 0.32, 4.41, 0.24, chalk)
      glazing(k, s * (u + 3.5), 1.98, 17.11, 1.43, 2.13, 2, 1, 33, 0.09)
    }
    k.box(s * 33.81, 3.52, 6.63, 0.96, 6.97, 9.2, 0x8b827b)
    k.box(s * 33.81, 7.06, 6.63, 0.96, 0.2, 9.2, snow)
    k.place(x, 0, z, pi)
    for (let j = 0; j < 5; j++) {
      windowRow(k, s * 32.11, 2.17 + j * 2.88, 17, 17.16, 11, j + 8)
      for (const u of [42.79, 43.81]) k.panel(s * u, 2.17 + j * 2.88, 17.085, 0.61, 1.11, graphite)
    }
    for (const d of [1, -1]) {
      k.place(x, 0, z, (pi * s * d) / 2)
      for (const h of [2.02, 4.98])
        glazing(k, -s * d * 10.64, h, d === 1 ? 45.06 : -22.55, 10.79, 2.22, 8, 1, 18, 0.039)
    }
    k.place(x, 0, z, (pi * s) / 2)
    for (let j = 0; j < 5; j++) {
      const y = 2.17 + j * 2.88
      for (const d of [0.61, 10.61]) glazing(k, s * d, y, 45.069, 4.66, 1.49, 3, 1, j)
    }
  }
}

function outerStairs(k: WorldKit) {
  for (const { x, z, s, run, width, rise } of mingdeSteps) {
    // Two short right-angle flights meet a half-height landing.
    k.place(x, 0, z, (-s * pi) / 2)
    staircase(k, 0, 0, width, rise, run)
    k.box(0, rise - 0.155, -1.36, width - 0.04, 0.29, 2.73, 0xa7a3a0)
    k.box(0, rise + 0.02, -1.36, width + 0.014, 0.068, 2.76, snow)
    for (const edge of [-1, 1]) {
      k.box(edge * 0.89, rise / 2, -2.29, 0.223, rise, 0.231, frost)
      k.box(edge * 0.91, rise / 2, -0.19, 0.243, rise, 0.231, frost)
    }
    for (let i = 0; i < 5; i++) {
      k.box(s * 1.02, rise + 0.45, -0.12 - i * 0.59, 0.081, 0.94, 0.081, graphite)
      k.box(s * (1 - i * 0.5), rise + 0.45, -2.56, 0.081, 0.94, 0.081, graphite)
    }
    k.box(s * 1.02, rise + 0.92, -1.29, 0.084, 0.11, 2.66, graphite)
    k.box(0, rise + 0.92, -2.56, 2.12, 0.11, 0.084, graphite)
    k.place(x + s * 1.32, rise, z - 4.17)
    staircase(k, 0, 0, width, 1.88, 3.03)
    k.place(x + s * 1.32, 0, z - 2.61)
    k.box(0, 1.06, 0, width, rise, 3.14, 0xc8c6bf)
  }
}

export function buildMingde(k: WorldKit, signs: Inscriptions, b: Building) {
  k.place(b.area.x, 0, b.area.z)
  k.box(0, 4.75, 7.5, 14.52, 9.5, 13, chalk, 0, 0, 0, Surface.Granite)
  k.box(0, 9.58, 7.5, 14.58, 0.17, 13.14, snow)
  towers(k, b)
  skywalk(k, b)
  portal(k, signs, b, true)
  portal(k, signs, b, false)
  wings(k, b)
  outerStairs(k)
  k.place()
}
