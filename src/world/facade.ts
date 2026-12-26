import { roofSnow as snow } from '../data/scenery'
import { Surface, type WorldKit } from './kit'


export { snow }
export const chalk = 0xe9e9e6,
  stone = 0xb4b2b2,
  graphite = 0x465867
const blue = [0x345267, 0x416379, 0x516f86, 0x63849a, 0x83a3b2, 0x9eb8c5]
const light = [0xfbc687, 0xffe3ad, 0xe6ad72, 0xfbd5a0]

// Stagger warm, lit offices in groups. The upper pane catches more sky.
export function glazing(
  k: WorldKit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  cols: number,
  rows: number,
  seed = 0,
  warm = 0.15,
  bronze = false,
  paneOffset = 0.016,
) {
  k.panel(x, y, z, w, h, 0x344551)
  const dw = w / cols,
    dh = h / rows,
    gap = Math.min(0.08, dw * 0.08, dh * 0.08)
  const base = Math.floor(Math.abs(x * 17 + y * 31 + seed * 73))
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const rnd = Math.abs(Math.sin((base + Math.floor(i / 2) * 83 + j * 29) * 12.319) * 4943.113) % 1
      const u = x + (i - (cols - 1) / 2) * dw,
        v = y + (j - (rows - 1) / 2) * dh
      const b = Math.min(
        4,
        Math.floor(((j + 0.5) * 2) / rows + rnd * 1.35 + (i % 3 === 0 ? 0 : 0.33) + y / 25),
      )
      const lit = rnd < warm,
        mid = lit ? light[(base + j * 3 + (i % 2)) % 4] : bronze ? 0x807f71 : blue[b]
      k.panel(
        u,
        v - dh * 0.144,
        z + paneOffset,
        dw - gap,
        dh * 0.712 - gap,
        mid,
        lit ? Surface.WarmGlass : Surface.Glass,
      )
      k.panel(
        u,
        v + dh * 0.356,
        z + paneOffset,
        dw - gap,
        dh * 0.288 - gap,
        lit ? 0xffe5ae : bronze ? 0xacaaa1 : blue[b + 1],
        lit ? Surface.WarmGlass : Surface.Glass,
      )
    }
}

/** Regular punched openings with a recessed glass strip, lintel, mullions and a projecting sill. */
export function ribbon(
  k: WorldKit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  modules: number,
  seed = 0,
  wall = chalk,
) {
  if (w <= 0.8) return
  const step = w / modules
  glazing(k, x, y, z + 0.037, w, h, modules * (step > 2.65 ? 3 : 2), 1, seed, 0.18)
  for (let i = 1; i < modules; i++)
    k.panel(x - w / 2 + i * step, y, z + 0.078, Math.min(step * 0.17, 0.41), h + 0.08, wall)
  k.box(x, y - h / 2 - 0.092, z + 0.084, w + 0.22, 0.15, 0.25, 0x9ca4ad)
  k.box(x, y - h / 2, z + 0.103, w + 0.27, 0.066, 0.27, snow)
  // Keep the head trim in front of the vertical dividers even at oblique angles.
  k.panel(x, y + h / 2 - 0.044, z + 0.092, w + 0.1, 0.105, graphite)
}

export function trellis(
  k: WorldKit,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  lift = 1.85,
  count = Math.max(3, Math.round(w / 2.15)),
) {
  for (const s of [-1, 1]) {
    const v = z + s * (d / 2 - 0.33)
    const supports = Math.max(2, Math.round(w / 6.5))
    for (let i = 0; i <= supports; i++)
      k.box(x + (i / supports - 0.5) * (w - 0.65), y + lift / 2, v, 0.28, lift, 0.3, chalk)
    k.box(x, y + lift - 0.18, v, w, 0.39, 0.32, 0xd9dbde)
  }
  for (let i = 0; i <= count; i++) {
    const u = x + (i / count - 0.5) * (w - 0.54)
    k.box(u, y + lift + 0.12, z, 0.26, 0.28, d + 0.55, chalk)
    k.box(u, y + lift + 0.297, z, 0.285, 0.085, d + 0.57, snow)
  }
}

export function doorBank(k: WorldKit, x: number, bottom: number, z: number, w: number, h = 3.05, n = 3) {
  const dw = w / n
  k.box(x, bottom + h / 2, z - 0.07, w + 0.4, h + 0.18, 0.16, 0x37434c)
  for (let i = 0; i < n; i++) {
    const u = x + (i - (n - 1) / 2) * dw
    k.panel(
      u,
      bottom + h * 0.44,
      z + 0.06,
      dw - 0.17,
      h * 0.81,
      i === n >> 1 ? 0x486576 : 0x55768a,
      Surface.Glass,
    )
    k.panel(u, bottom + h * 0.916, z + 0.065, dw - 0.16, h * 0.125, 0xffdc96, true)
    k.box(u, bottom + h * 0.42, z + 0.115, 0.063, h * 0.84, 0.095, stone)
    k.box(u, bottom + 0.88, z + 0.099, dw - 0.17, 0.068, 0.072, 0xc4ae89)
    for (const s of [-1, 1]) k.box(u + s * 0.137, bottom + 1.23, z + 0.146, 0.042, 0.69, 0.108, 0xe6bd83)
  }
}

export function staircase(k: WorldKit, x: number, z: number, w: number, h: number, d: number, rail = true) {
  const n = Math.ceil(h / 0.163),
    tread = d / n,
    rise = h / n
  for (let i = 0; i < n; i++) {
    const y = h - i * rise,
      v = z + (i + 0.5) * tread
    k.box(x, y / 2, v, w, y, tread + 0.008, 0xa29991)
    k.box(x, y + 0.011, v, w + 0.02, 0.025, tread + 0.014, i % 5 ? 0xe0d9d1 : snow)
  }
  if (!rail) return
  for (const s of [-1, 1]) {
    const u = x + s * (w / 2 - 0.18)
    for (let i = 0; i <= 4; i++)
      k.box(u, h * (1 - i / 4) + 0.42, z + (d * i) / 4, 0.091, 0.98, 0.091, graphite)
    for (const dy of [0.38, 0.9])
      k.box(u, h / 2 + dy, z + d / 2, 0.09, 0.08, Math.hypot(d, h) + 0.38, graphite, Math.atan2(h, d))
  }
}
