import type { Building } from '../data/campus'
import { edges } from '../data/geometry'
import { snow } from './facade'
import type { WorldKit, Point } from './kit'

const cream = 0xf4e6d8,
  pale = 0xddc4b6,
  metal = 0x526676

/** Hipped roof, using the actual corner positions (some OSM blocks have a stepped end).
 * The two halves of the roof meet on a short, level ridge even on skewed footprints. */
function roof(k: WorldKit, b: Building, seed: number) {
  const { x, z, w, d } = b.area,
    y = b.height + 0.34
  const lift = Math.min(3.13, d * 0.154),
    reach = w * 0.5 - d * 0.39
  const edge = edges(b.ring).sort((a, b) => b.w - a.w)[0]
  const tilt = -edge.nx / edge.nz
  const ridge = (u: number): Point => [x + u, y + lift + 0.054, z + u * tilt]
  const eaves = b.ring.map(([a, c]): Point => [x + (a - x) * (1 + 0.83 / w), y, z + (c - z) * (1 + 1.88 / d)])
  const crowns = eaves.map(([u]) => ridge(Math.max(-reach, Math.min(reach, u - x))))
  // Use one shared snow line. Overlaying a second mesh cuts through skewed
  // roof planes when the two surfaces are triangulated along different diagonals.
  const boundary = eaves.map(([x, , z], i): Point => {
    const t = 0.27 + ((i + seed) % 3) * 0.076
    return [x + (crowns[i][0] - x) * t, y + lift * t + 0.054, z + (crowns[i][2] - z) * t]
  })
  const face = (a: Point, c: Point, d: Point, color: number) => {
    const area = (c[2] - a[2]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[2] - a[2])
    if (Math.abs(area) < 0.00001) return
    if (area > 0) k.triangle(a, c, d, color)
    else k.triangle(a, d, c, color)
  }
  for (let i = 0; i < eaves.length; i++) {
    const j = (i + 1) % eaves.length,
      a = eaves[i],
      v = eaves[j],
      c = crowns[i],
      d = crowns[j]
    const col = seed % 3 === 1 ? 0x467880 : 0x4d7b80
    const lo = boundary[i],
      hi = boundary[j]
    face(a, v, hi, col)
    face(a, hi, lo, col)
    face(lo, hi, d, snow)
    face(lo, d, c, snow)
    const length = Math.hypot(v[0] - a[0], v[2] - a[2])
    k.box(
      (a[0] + v[0]) / 2,
      y - 0.078,
      (a[2] + v[2]) / 2,
      length + 0.17,
      0.246,
      0.15,
      0x557378,
      0,
      -Math.atan2(v[2] - a[2], v[0] - a[0]),
    )
  }
  k.box(
    x,
    y + lift + 0.117,
    z,
    2 * reach * Math.hypot(1, tilt) + 0.16,
    0.185,
    0.37,
    snow,
    0,
    -Math.atan(tilt),
  )
}

function balconies(k: WorldKit, w: number, floors: number, floorH: number, count: number, front: boolean) {
  const depth = front ? 1.29 : 0.99
  // Simple slab, two-sided parapet and handrail share the same batch as the walls.
  for (let i = 1; i <= floors; i++) {
    const y = i * floorH
    k.box(0, y, depth * 0.49, w, 0.182, depth + 0.09, cream)
    k.panel(0, y - 0.119, depth + 0.054, w, 0.095, metal)
    if (i === floors) continue
    k.panel(0, y + 0.37, depth, w, 0.62, pale)
    k.box(0, y + 0.722, depth, w, 0.096, 0.156, snow)
    k.panel(0, y + 1.025, depth, w, 0.074, metal)
  }
  const h = floorH * (floors - 1)
  for (let i = 0; i <= count; i++) {
    const u = (i / count - 0.5) * w
    if (i % 2 === 0 || i === count) {
      k.box(u, floorH + h / 2, depth / 2, 0.26, h, depth + 0.21, cream)
    } else {
      k.panel(u, floorH + h / 2, depth + 0.089, 0.101, h, metal)
    }
    if (i === count) continue
    for (let j = 1; j < floors; j++) {
      const v = u + (w * 0.5) / count
      k.panel(v, j * floorH + 0.887, depth, 0.056, 0.27, metal)
      if (front && j % 2 === i % 2 && i % 3 === 0) {
        k.panel(u + 0.55, j * floorH + 0.398, depth + 0.034, 0.85, 0.472, 0xedeae5)
        k.panel(u + 0.461, j * floorH + 0.398, depth + 0.044, 0.492, 0.352, 0x86949c)
      }
    }
  }
}

/** All room windows share one repeated texture. Only the projections need volume. */
export function buildResidence(k: WorldKit, b: Building, verts: number[], uv: number[], seed: number) {
  const dorm = b.kind === 'dorm',
    height = b.height - 0.4,
    n = b.floors,
    floorH = height / n
  for (const [j, e] of edges(b.ring).entries()) {
    const { x, z, yaw, w, nx, nz } = e
    if (w < 1.8) continue
    k.place(x, 0, z, yaw)
    const long = dorm && Math.abs(nz) > 0.84 && w > 18
    const span = dorm && !long ? w * 0.49 : w - 0.38
    const modules = Math.max(1, Math.round(span / (long ? 3.72 : 3.38)))
    k.box(0, 0.31, 0.029, w - 0.08, 0.62, 0.19, 0x887d76)
    k.box(0, height - 0.18, 0.05, w + 0.06, 0.26, 0.32, cream)
    for (const [a, h] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ]) {
      const u = (a - 0.5) * span,
        v = 0.059
      verts.push(x + u * nz + v * nx, h * height, z - u * nx + v * nz)
      uv.push((modules * a + seed + j) / 16, (h * n + seed) / 8)
    }
    if (long) balconies(k, span, n, floorH, modules, nz > 0)
    else {
      for (let f = 1; f < n; f++) k.box(0, f * floorH, 0.053, w - 0.06, 0.17, 0.23, cream)
      for (const s of [-1, 1]) k.box(s * (w * 0.5 - 0.54), height / 2, 0.091, 0.7, height, 0.28, cream)
      if (dorm && w > 8) {
        for (const s of [-1, 1]) {
          const u = s * w * 0.334
          k.box(u, height / 2, 0.125, 0.77, height, 0.36, 0xba958a)
          k.box(u, height + 0.15, 0.12, 1.01, 0.36, 0.49, snow)
        }
      }
    }
  }
  k.place()
  if (dorm) roof(k, b, seed)
}
