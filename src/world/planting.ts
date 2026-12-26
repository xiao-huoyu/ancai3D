import { plantingSnow as snow, snowFree } from '../data/scenery'
import type { Group } from 'three'
import { artCircle, trafficCircle } from '../data/planting'
import { hedges, type Hedge } from '../data/beds'
import { Surface, type WorldKit, type Point } from './kit'
import type { Prop } from './layout'


// Snow is a surface of the plant, not a second coplanar copy of its top.
// Join the sections at a shared mitre, even on the winding paths.
function border(k: WorldKit, { line, width, height, color }: Hedge) {
  const angles = line.slice(1).map(([x, z], i) => Math.atan2(z - line[i][1], x - line[i][0]))
  const section = line.map(([x, z], i) => {
    const a = angles[i - 1] ?? angles[0],
      b = angles[i] ?? a
    const turn = Math.atan2(Math.sin(b - a), Math.cos(b - a)) / 2
    const w = (width * 0.5) / Math.max(0.46, Math.cos(turn))
    return (s: number, y: number): Point => [
      x - s * w * Math.sin(a + turn),
      y,
      z + s * w * Math.cos(a + turn),
    ]
  })
  const top = height + 0.064
  for (let i = 1; i < section.length; i++) {
    const l = section[i - 1],
      r = section[i]
    const length = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])
    for (const s of [-1, 1]) {
      k.quad(l(s, 0.015), r(s, 0.015), r(s, height), l(s, height), color)
      k.quad(l(s, height), r(s, height), r(s * 0.91, top), l(s * 0.91, top), snowFree ? color : snow)
    }
    k.quad(l(-0.91, top), r(-0.91, top), r(0.91, top), l(0.91, top), snowFree ? color : snow)
    if (i === 1) k.quad(l(-1, 0.015), l(1, 0.015), l(0.91, top), l(-0.91, top), color)
    if (i === section.length - 1) k.quad(r(-1, 0.015), r(1, 0.015), r(0.91, top), r(-0.91, top), color)
    const n = Math.ceil(length / 0.67)
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n,
        phase = i * 2.37 + j * 4.11
      for (const s of [-1, 1]) {
        const edge = (q: number, h: number): Point => {
          const a = l(s, h),
            b = r(s, h)
          const over = 0.037 + 0.033 * Math.cos(phase + s)
          return [
            a[0] + q * (b[0] - a[0]) - s * Math.sin(angles[i - 1]) * over,
            h,
            a[2] + q * (b[2] - a[2]) + s * Math.cos(angles[i - 1]) * over,
          ]
        }
        const extent = 0.69 / n
        const y = top + 0.164 + 0.074 * Math.sin(phase)
        k.quad(
          edge(t - extent, 0.064),
          edge(t + extent, 0.064),
          edge(t + extent, y),
          edge(t - extent, y + 0.024),
          color,
          Surface.Clipped,
        )
      }
      // Clumps sticking through the cap break the edge from above.
      const s = 0.47 * Math.cos(phase)
      function across(q: number, u: number, h: number): Point {
        const a = l(u, h),
          b = r(u, h)
        return [a[0] + (b[0] - a[0]) * q, h, a[2] + (b[2] - a[2]) * q]
      }
      k.quad(
        across(t - 0.45 / n, s - 0.48, top + 0.024),
        across(t + 0.45 / n, s - 0.48, top + 0.037),
        across(t + 0.45 / n, s + 0.48, top + 0.063),
        across(t - 0.45 / n, s + 0.48, top + 0.071),
        color,
        Surface.BedTop,
      )
    }
  }
}

// A low square stone lip and its snow cap follow each observed tree well.
// The interior is part of the textured ground, so contact shadows still land.
function curb(k: WorldKit, p: Prop) {
  const r = p.well! / 2
  k.place(p.x, 0, p.z)
  const corner = (j: number, h: number, w = 0): Point => [
    (j % 4 < 2 ? 1 : -1) * (r - w),
    h,
    (j % 4 === 0 || j % 4 === 3 ? -1 : 1) * (r - w),
  ]
  for (let j = 0; j < 4; j++) {
    const q = j + 1
    k.quad(corner(j, 0), corner(q, 0), corner(q, 0.114), corner(j, 0.114), 0x868888)
    k.quad(corner(j, 0.114), corner(q, 0.114), corner(q, 0.134, 0.165), corner(j, 0.134, 0.165), snow)
    k.quad(
      corner(j, 0.134, 0.165),
      corner(q, 0.134, 0.165),
      corner(q, 0, 0.165),
      corner(j, 0, 0.165),
      0xacb6ba,
    )
  }
}
// A continuous clipped bed under the separate shrubs. The wedges of the
// roundabout bend with radius instead of forming straight pie slices.
function parterre(k: WorldKit, circle: typeof artCircle, spiral: boolean) {
  const { x, z, r } = circle
  k.place(x, 0, z)
  k.cylinder(0, 0.086, 0, r, r, 0.18, 48, 0xbdbab1)
  k.cylinder(0, 0.197, 0, r - 0.06, r, 0.05, 48, snowFree ? 0x768254 : snow)
  const edge = r - (spiral ? 0.3 : 0.56)
  const count = 48
  const color = (t: number) => {
    if (!spiral) return 0x883e38
    const band = (((t * 3) % 1) + 1) % 1
    return band < 0.49 ? 0x446535 : band < 0.754 ? 0x8a4036 : 0x91a556
  }
  const angle = (t: number, radius: number) => 2 * Math.PI * t + (spiral ? 0.94 * (radius / edge - 0.56) : 0)
  const at = (t: number, radius: number, h: number): Point => {
    const theta = angle(t, radius)
    return [radius * Math.cos(theta), h, radius * Math.sin(theta)]
  }
  const height = (t: number, radius: number) => 0.594 + 0.022 * Math.sin(12 * Math.PI * t + radius * 0.69)
  const vertex = (t: number, radius: number) => at(t, radius, height(t, radius))
  for (let i = 0; i < count; i++) {
    const a = i / count,
      b = (i + 1) / count
    const tone = color((a + b) * 0.5)
    k.quad(at(a, edge, 0.204), at(b, edge, 0.204), vertex(b, edge), vertex(a, edge), tone)
    for (let j = 0; j < 6; j++) {
      const inside = (edge * j) / 6,
        outside = (edge * (j + 1)) / 6
      if (j === 0) k.triangle([0, 0.594, 0], vertex(a, outside), vertex(b, outside), tone)
      else k.quad(vertex(a, inside), vertex(a, outside), vertex(b, outside), vertex(b, inside), tone)
    }
  }
  // Tilted snowy leaf clusters overlap in a staggered pattern. A sheltered
  // fringe below them breaks up the vertical wall without another snow band.
  for (let j = 0; j < 10; j++) {
    const w = edge / 10,
      n = Math.max(6, Math.ceil((2 * Math.PI * (j + 0.5) * w) / 0.79))
    for (let i = 0; i < n; i++) {
      const t = (i + ((0.41 * j) % 1) + 0.14 * Math.sin(i * 4.73 + j)) / n
      const point = (u: number, v: number, h: number) =>
        at(t + u / n, (j + 0.5 + v + 0.116 * Math.cos(i * 0.84 + j)) * w, h)
      const h = 0.65 + 0.026 * Math.sin(i * 1.48 + j)
      k.quad(
        point(-0.84, -0.7, h),
        point(0.84, -0.7, h + 0.035),
        point(0.84, 0.7, h + 0.125),
        point(-0.84, 0.7, h + 0.093),
        color(t),
        Surface.BedTop,
      )
      if (j === 9)
        k.quad(
          point(-0.78, 0.59, 0.25),
          point(0.78, 0.59, 0.25),
          point(0.78, 0.65, h + 0.055),
          point(-0.78, 0.65, h + 0.086),
          color(t),
          Surface.Sheltered,
        )
    }
  }
}

export function addPlanting(k: WorldKit, group: Group, props: Prop[]) {
  for (const p of props) if (p.well) curb(k, p)
  k.finish(group)
  for (const hedge of hedges) {
    k.place()
    border(k, hedge)
  }
  k.finish(group)
  parterre(k, artCircle, false)
  k.finish(group)
  parterre(k, trafficCircle, true)
  k.finish(group)
  k.place()
}
