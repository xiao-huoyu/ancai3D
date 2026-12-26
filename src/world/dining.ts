import type { Building } from '../data/campus'
import { northHall, southHall } from '../data/dining'
import { edges } from '../data/geometry'
import { glazedEntry } from './colleges'
import { chalk, doorBank, glazing, graphite, snow, staircase } from './facade'
import type { Inscriptions } from './inscriptions'
import type { WorldKit } from './kit'

const limestone = 0xe2c4b3,
  base = 0x887870,
  teal = 0x2d867f
function southFacade(k: WorldKit, w: number, front: boolean) {
  if (w < 4) return
  const n = Math.max(1, Math.round((w - 3) / 3.61))
  glazing(k, 0, 11.59, 0.046, w - 3, 1.83, n * 3, 1, 123, 0.03, true)
  for (let i = 1; i < n; i++) k.panel((i / n - 0.5) * (w - 3), 11.59, 0.112, 0.36, 2, limestone)
  k.box(0, 13.39, 0.042, w, 0.27, 0.32, 0xecdbcd)
  if (front || w < 12) return
  k.box(0, 0.38, 0.07, w - 0.08, 0.76, 0.21, base)
  const m = Math.round(w / 7.74),
    step = (w - 3.2) / m
  for (let j = 0; j < m; j++) {
    const u = (j - (m - 1) / 2) * step
    glazing(k, u, 2.05, 0.05, step - 0.78, 2.74, 5, 1, j, 0.2)
    if (j === 1 || j === m - 2) {
      glazing(k, u, 6.62, 0.053, step - 0.8, 5.19, 5, 2, j, 0.069)
    } else {
      for (let i = -1; i <= 1; i++)
        glazing(k, u + i * step * 0.209, 6.65, 0.06, step * 0.132, 5.27, 1, 2, j + i, 0.062)
    }
    k.panel(u, 3.7, 0.092, step - 0.44, 0.24, base)
  }
}

function arcade(k: WorldKit, signs: Inscriptions, b: Building) {
  const { x, z, yaw, half, depth, top } = southHall
  k.place(x, 0, z, yaw)
  const at = (u: number, v: number) => [
    x + Math.cos(yaw) * u + Math.sin(yaw) * v,
    z - Math.sin(yaw) * u + Math.cos(yaw) * v,
  ]
  const back = 0.06 - depth
  // Both galleries have real depth. Keep the lower one clear for visitors.
  k.box(0, 0.011, -depth / 2, 2 * half, 0.022, depth, 0xb6a99d)
  k.box(0, 4.32, -depth / 2 - 0.17, 2 * half, 0.4, depth - 0.34, base)
  k.box(0, top - 0.124, -depth / 2, 2 * half + 0.108, 0.24, depth, 0x968577)
  k.box(0, 4.46, -0.344, 2 * half, 0.54, 0.23, 0xd8c8b5)
  k.box(0, 4.77, -0.351, 2 * half, 0.103, 0.268, snow)
  for (const y of [4.95, 5.52]) k.box(0, y, -0.48, 2 * half, 0.077, 0.066, graphite)
  for (let i = -14; i <= 14; i++) k.box(i * 1.12, 5.07, -0.46, 0.06, 0.92, 0.065, graphite)
  for (const y of [2.02, 6.79]) {
    glazing(k, 0, y, back, 2 * half - 0.29, 3.56, 24, 1, 51 + y, 0.25)
    for (let j = -2; j <= 2; j++) {
      const u = j * 6.35
      k.box(u, y + 1.86, -2.57, 2.47, 0.106, 0.37, 0xffeba7, 0, 0, 0, true)
      k.glow(u, y + 1.77, -2.57, 3.92, 0xffb550, 0.26)
    }
  }
  for (let i = -1; i <= 1; i++) doorBank(k, i * 9.8, 0.036, back + 0.14, 6.15, 3.62, 3)
  for (const s of [-1, 1]) {
    const u = s * 22.83
    k.box(u, 5.04, 0.024, 3.28, 8.64, 0.15, base)
    glazing(k, u, 5.03, 0.123, 3.04, 8.44, 3, 3, 13, 0.08)
    k.box(s * (half + 0.76), 4.66, 0.045, 1.43, 9.32, 0.155, limestone)
    k.box(s * (half + 0.08), 4.59, -depth / 2, 0.39, 9.21, depth + 0.06, 0xc5a791)
    k.box(s * (half + 4.52), 0.32, 0.09, 9.03, 0.64, 0.23, base)
  }
  const [u, v] = at(-18.91, 0.154)
  signs.panel(u, 7.55, v, 2.92, 5.1, yaw, ['dining', '南苑'])
  k.box(0, 3.91, -0.36, 8.61, 1.46, 0.32, 0x773d33)
  const [a, c] = at(0, -0.16)
  signs.label(b.name, a, 3.92, c, 7.63, yaw)
}

function northFacade(k: WorldKit, w: number, outer: boolean) {
  if (w < 4.3) return
  const span = w - 1.85,
    n = Math.max(1, Math.round(span / (outer ? 4.53 : 5.72)))
  k.box(0, 0.38, 0.052, w - 0.08, 0.76, 0.25, 0x87715d)
  for (let j = 0; j < 3; j++) {
    const y = 4.36 * j
    glazing(k, 0, y + 2.24, 0.067, span, 3.47, n * 3, 1, j, 0.17)
    k.box(0, y + 0.42, 0.134, w - 0.04, 0.49, 0.53, outer ? chalk : 0xb9a988)
    k.panel(0, y + 2.74, 0.17, span, 0.11, outer ? chalk : graphite)
    k.box(0, y + 4.01, 0.24, w - 0.06, 0.24, 0.68, chalk)
    k.box(0, y + 4.17, 0.28, w + 0.1, 0.112, 0.72, snow)
  }
  for (let j = 0; j <= n; j++) {
    k.box((j / n - 0.5) * span, 6.67, 0.293, 0.37, 13.24, 0.63, outer ? chalk : 0xccbdac)
  }
  k.box(0, 13.41, 0.07, w, 0.36, 0.41, 0xeadcca)
}

function greenStair(k: WorldKit) {
  const { x, z, yaw, stairX: u, run, landing: h } = northHall
  const steel = 0x768a90
  // The exterior stair climbs from left to right under a turquoise shelter.
  const ox = x + u * Math.cos(yaw) + 3.33 * Math.sin(yaw)
  const oz = z - u * Math.sin(yaw) + 3.33 * Math.cos(yaw)
  k.place(ox, 0, oz, yaw - Math.PI / 2)
  staircase(k, 0, 0, 4.04, h, run)
  const angle = Math.atan2(h, run),
    l = Math.hypot(run, h)
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 5; i++) {
      const v = (i * run) / 5
      k.box(s * 1.89, h * (1 - v / run) + 1.28, v, 0.11, 2.62, 0.12, steel)
    }
    k.box(1.87 * s, h * 0.5 + 2.58, run / 2, 0.21, 0.23, l + 0.18, teal, angle)
    k.box(1.97 * s, h * 0.5 + 0.22, run / 2, 0.17, 0.46, l + 0.22, steel, angle)
  }
  k.box(0, h * 0.5 + 2.79, run / 2, 4.51, 0.266, l + 0.44, teal, angle)
  k.box(0, h * 0.5 + 2.957, run / 2, 4.52, 0.105, l + 0.45, snow, angle)
  k.place(x, 0, z, yaw)
  k.box(u + 2.84, h - 0.15, 2.82, 5.66, 0.3, 5.63, steel)
  k.box(u + 2.83, h + 2.81, 2.91, 6.01, 0.28, 5.86, teal)
  k.box(u + 2.83, h + 3, 2.91, 6.03, 0.111, 5.89, snow)
  for (const a of [u + 0.28, u + 5.27]) {
    for (const v of [1.42, 5.36]) k.box(a, (h + 2.72) * 0.5, v, 0.24, h + 2.72, 0.24, steel)
  }
  for (const y of [h + 0.39, h + 1.08]) k.box(u + 2.75, y, 5.48, 5.41, 0.085, 0.098, steel)
  doorBank(k, u + 2.79, h, 0.56, 4.9, 2.64, 2)
}

export function buildDining(k: WorldKit, signs: Inscriptions, b: Building) {
  const south = b.placeId === 'nanyuan_canteen'
  for (const e of edges(b.ring)) {
    k.place(e.x, 0, e.z, e.yaw)
    if (south) southFacade(k, e.w, e.nx < -0.95)
    else northFacade(k, e.w, true)
  }
  if (b.hole)
    for (const e of edges(b.hole, true)) {
      k.place(e.x, 0, e.z, e.yaw)
      northFacade(k, e.w, false)
    }
  if (south) {
    arcade(k, signs, b)
    k.place(b.area.x, 0, b.area.z)
    for (const s of [-1, 1]) {
      k.box(s * 27.4, b.height + 1.5, s * 15.95, 11, 2.27, 6.4, limestone)
      k.box(s * 27.4, b.height + 2.76, s * 15.95, 11.28, 0.27, 6.68, snow)
    }
  } else {
    greenStair(k)
    const { x, z, yaw } = northHall
    k.place(x, 0, z, yaw)
    for (const u of [-48, 12.17, 39.77]) {
      const h = u < 0 ? 14.65 : 16.28
      k.box(u, h / 2, -2.21, 4.06, h, 6.11, 0xd1b997)
      k.box(u, h + 0.11, -2.21, 4.2, 0.22, 6.33, snow)
    }
    k.box(-19.41, 15.13, -11.54, 53.38, 1.54, 8.01, 0x9daeb4)
    glazing(k, -19.41, 15.16, -7.49, 52.9, 1.25, 31, 1, 12, 0.052)
    k.box(-19.41, 16.01, -11.54, 53.72, 0.27, 8.27, snow)
    for (let j = -6; j <= 5; j++) {
      const u = -0.85 + j * 3.61
      k.box(u, 4.46, 2.59, 3.62, 0.14, 4.33, 0x739597)
      k.box(u + 1.75, 4.51, 2.59, 0.104, 0.29, 4.61, steelGrey)
      k.box(u, 4.47, 4.79, 3.66, 0.39, 0.145, steelGrey)
    }
    glazedEntry(k, signs, b)
  }
  k.place()
}
const steelGrey = 0x66747a
