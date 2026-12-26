import { flagBase, stands } from '../data/campus'
import { chalk, snow } from './facade'
import { Surface, type Point, type WorldKit } from './kit'

export function flagStand(k: WorldKit) {
  const { x, z, w, d } = flagBase
  k.place(x, 0, z)
  for (let i = 0; i < 5; i++) {
    const h = 0.16 * (i + 1)
    k.box(0, h - 0.08, 0, w - i * 0.68, 0.16, d - i * 0.62, 0xc1b9b0)
    k.box(0, h, 0, w + 0.03 - i * 0.68, 0.031, d + 0.03 - i * 0.62, i % 2 ? snow : chalk)
  }
  k.box(0, 0.94, 0, 1.24, 0.28, 1.24, 0xa6a1a0)
  k.box(0, 1.1, 0, 1.29, 0.076, 1.29, snow)
  k.cylinder(0, 10.43, 0, 0.067, 0.148, 18.74, 12, 0x9a9c9c)
  k.sphere(0, 19.86, 0, 0.126, 0.126, 0.126, 0xc89643)
  k.place(x, 0, z, Math.PI - 0.27)
  // Subdivide the cloth along the breeze. The five stars are laid out
  // in a 30 by 20 grid in the same coordinates as the folds.
  const cloth = (u: number, v: number, offset = 0): Point => [
    0.069 + u * 0.136,
    19.51 - v * 0.136 - u * 0.012 + 0.076 * Math.sin(u * 0.24),
    0.009 * u * Math.sin(u * 0.32 + 0.026 * v) + offset,
  ]
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 30; i++) {
      const v = j * 4
      k.quad(
        cloth(i, v),
        cloth(i, v + 4),
        cloth(i + 1, v + 4),
        cloth(i + 1, v),
        [0xdb1926, 0xd71125, 0xe0242b, 0xec292b][Math.floor(i / 5) % 4],
        Surface.Cloth,
      )
    }
  for (const [u, v, r] of [
    [5, 5, 3],
    [10, 2, 1],
    [12, 4, 1],
    [12, 7, 1],
    [10, 9, 1],
  ]) {
    const dir = r > 1 ? -Math.PI / 2 : Math.atan2(5 - v, 5 - u)
    for (const offset of [-0.015, 0.015]) {
      const star = (i: number) => {
        const a = dir + (i * Math.PI) / 5,
          radius = r * (i % 2 ? 0.382 : 1)
        return cloth(u + Math.cos(a) * radius, v + Math.sin(a) * radius, offset)
      }
      for (let i = 0; i < 10; i++) k.triangle(cloth(u, v, offset), star(i), star(i + 1), 0xffdc22, Surface.Cloth)
    }
  }
  k.place()
}

/** The long covered stand faces east across the west running track. */
export function grandstand(k: WorldKit) {
  const { x, z, length, depth } = stands
  const seat = 0x57b3b0,
    steel = 0x778797
  k.place(x, 0, z, Math.PI / 2)
  const rows = 9,
    row = depth / rows
  for (let i = 0; i < rows; i++) {
    const v = depth / 2 - row * (i + 0.5),
      h = 0.69 + i * 0.65
    k.box(0, h * 0.5, v, length, h, row + 0.009, 0x89939e)
    // Bury the underside of the snow slightly inside the concrete step.
    k.box(0, h + 0.036, v, length + 0.035, 0.112, row + 0.041, snow)
    for (let j = -3; j <= 3; j++) {
      const u = (j * length) / 7,
        w = length / 7 - 1.12
      k.box(u, h + 0.212, v, w, 0.22, 0.58, (i + j) % 3 ? seat : 0x49a1a7)
      k.box(u, h + 0.471, v - 0.254, w - 0.04, 0.45, 0.151, (i + j) % 3 ? 0x69bec2 : 0x5ca6ae, -0.113)
      if (i % 3 === 0) k.box(u, h + 0.714, v - 0.287, w + 0.02, 0.075, 0.19, snow)
    }
  }
  // Roof rises along the centerline. Keep the two eaves, fascia and exposed
  // trusses on the same curve, so the silhouette reads from both ends.
  const top = (u: number) => 14.59 - 3.49 * ((2 * u) / length) ** 2
  for (let i = -9; i <= 9; i++) {
    const u = (i * (length + 4)) / 18,
      h = top(u)
    if (Math.abs(i) < 9 && i % 2 === 0) {
      k.box(u, h / 2, -depth / 2 + 0.246, 0.45, h, 0.53, chalk)
      k.box(u, h - 2.45, -0.77, 0.238, 0.253, 10.48, chalk, -0.373)
      k.box(u, h - 0.53, 0, 0.38, 0.55, depth + 3.27, steel)
    }
    if (i === 9) break
    const dx = (length + 4) / 18,
      dh = top(u + dx) - h,
      w = Math.hypot(dx, dh) + 0.025
    const roof = (y: number, v: number, t: number, d: number, tint: number) =>
      k.box(u + dx / 2, h + dh / 2 + y, v, w, t, d, tint, 0, 0, Math.atan2(dh, dx))
    roof(-0.18, 0, 0.46, depth + 3.96, 0xb1c7ce)
    roof(0.095, 0, 0.135, depth + 4, snow)
    for (const s of [-1, 1]) {
      roof(-0.36, s * (depth / 2 + 1.85), 0.79, 0.39, 0x79b6c9)
      roof(-0.69, s * (depth / 2 + 1.85), 0.14, 0.43, chalk)
    }
  }
  k.place()
}
