import { portico, type Building } from '../data/campus'
import { edges } from '../data/geometry'
import type { WorldKit } from './kit'
import { buildLectureCourt } from './lecture-court'
import { chalk, doorBank, glazing, graphite, ribbon, snow, stone, trellis } from './facade'
import type { Inscriptions } from './inscriptions'

const silvery = 0xbac3ca
type Wall = ReturnType<typeof edges>[number]

function classroomWall(k: WorldKit, b: Building, w: number, end: boolean, inside: boolean) {
  const h = b.height,
    floor = (h - 0.75) / b.floors
  const twin = b.placeId === 'boya' || b.placeId === 'bowen'
  k.box(0, 0.39, 0.072, w - 0.08, 0.78, 0.23, 0x878080)
  k.box(0, h - 0.38, 0.06, w + 0.06, 0.17, 0.35, chalk)
  if (w < 2.4) return
  const margin = Math.min(w * 0.15, end ? 3.2 : 1.39)
  const span = w - 2 * margin,
    n = Math.max(1, Math.round(span / (inside ? 4.9 : 3.35)))
  for (let i = 0; i < b.floors; i++) {
    const y = (i + 0.61) * floor
    if (inside) {
      k.box(0, (i + 0.036) * floor, 0.26, w - 0.04, 0.23, 0.9, chalk)
      glazing(k, 0, y, 0.056, span, floor * 0.61, n * 2, 1, i, 0.08)
      k.panel(0, y - floor * 0.27, 0.646, span, 0.112, graphite)
    } else if (end && w < 18) {
      const n = w > 11 ? 3 : 2
      for (let j = 0; j < n; j++)
        glazing(
          k,
          ((j - (n - 1) / 2) * span) / n,
          y,
          0.061,
          Math.min(1.6, (span / n) * 0.65),
          floor * 0.48,
          2,
          1,
          i + j,
          0.127,
        )
    } else {
      ribbon(k, 0, y, 0, span, floor * 0.55, n, i + 2)
      if (twin || b.id === 'duxing') k.box(0, y + floor * 0.315, 0.15, span + 0.17, 0.139, 0.38, silvery)
    }
  }
  if (!end && !inside) {
    const steps = Math.max(1, Math.round(span / (twin ? 7 : 8.5)))
    for (let i = 0; i <= steps; i++) {
      const x = span * (i / steps - 0.5)
      k.box(x, h / 2, 0.19, 0.33, h - 0.59, 0.43, chalk)
      if (twin && i % 2 === 1)
        for (let j = 1; j < b.floors; j++) {
          const y = j * floor + 0.43
          k.box(x - 0.51, y, 0.34, 0.72, 0.46, 0.54, 0xd8d6ca)
          k.panel(x - 0.51, y, 0.63, 0.49, 0.29, 0x87929c)
        }
    }
  }
}

function internalCourt(k: WorldKit, b: Building) {
  if (!b.hole) return
  for (const e of edges(b.hole, true)) {
    k.place(e.x, 0, e.z, e.yaw)
    classroomWall(k, b, e.w, false, true)
    for (const s of [-1, 1])
      k.box(s * (e.w / 2 - 1.1), b.height / 2, 0.39, 0.39, b.height + 0.06, 0.42, silvery)
  }
}

/** Stair bays and metal strips distinguish the two northern classroom blocks.
 * The taller corner blocks mirror one another across the pedestrian axis. */
function northernPair(k: WorldKit, b: Building, e: Wall) {
  const dir = b.placeId === 'boya' ? 1 : -1,
    h = b.height,
    w = e.w
  k.place(e.x, 0, e.z, e.yaw)
  const bay = Math.min(13, w * 0.23)
  for (const side of [-1, 1]) {
    const ww = side === dir ? bay : bay * 0.65,
      u = (side * (w - ww)) / 2
    const extra = side === dir ? 2.65 : 0.69
    k.box(u, (h + extra) / 2, -2.65, ww + 0.06, h + extra, 6.38, chalk)
    k.box(u, h + extra + 0.11, -2.65, ww + 0.27, 0.24, 6.68, snow)
    for (let i = 0; i < 6; i++) {
      const y = ((i + 0.61) * (h + extra - 0.59)) / 6
      for (const s of [-1, 0, 1]) glazing(k, u + s * ww * 0.265, y, 0.591, ww * 0.155, 1.68, 2, 1, i + s)
    }
    k.box(u - side * ww * 0.45, h / 2, 0.59, 0.47, h + 0.18, 0.39, frostTrim)
  }
  const rw = w * 0.62
  trellis(k, -dir * 1.3, h + 0.34, -5.6, rw, 8.6, 1.36, 8)
  k.box(0, h + 2.16, -e.w * 0.26, rw * 0.81, 4.24, 9.4, 0xdfe1df)
  glazing(k, 0, h + 2.16, -e.w * 0.26 + 4.75, rw * 0.72, 3.35, 12, 1, 2, 0.08)
  for (let j = -3; j <= 3; j++) k.box(j * rw * 0.12, h + 2.17, -e.w * 0.26 + 4.89, 0.26, 4.14, 0.33, chalk)
  trellis(k, 0, h + 4.28, -e.w * 0.26, rw * 0.83, 9.18, 1.13, 7)
}

const frostTrim = 0xc9cfd4

function laboratory(k: WorldKit, b: Building) {
  const a = b.area,
    h = b.height
  k.place(a.x, 0, a.z)
  // Duxing has two long roof grids, a central court and a tall west portal.
  for (const s of [-1, 1]) {
    trellis(k, 0, h + 0.37, s * 12.61, 48, 7.42, 2.39, 11)
    k.box(s * 19.32, h + 1.06, s * 10.29, 5.02, 1.87, 4.78, chalk)
    k.box(s * 19.32, h + 2.09, s * 10.29, 5.14, 0.224, 4.93, snow)
  }
  k.place(a.minX, 0, a.z, -Math.PI / 2)
  for (const s of [-1, 1]) {
    k.box(s * 7.18, h / 2, 0.06, 0.98, h + 0.06, 0.34, chalk)
    k.box(s * 15.97, h / 2, 0.16, 3.96, h - 0.1, 0.42, chalk)
    for (let i = 0; i < 5; i++) k.panel(s * 15.97, 2.23 + i * 3.87, 0.41, 2.75, 0.43, graphite)
  }
  k.box(0, h - 3.71, -1.56, 13.54, 7.36, 3.88, chalk)
  for (let j = 0; j < 2; j++) ribbon(k, 0, h - 5.72 + 3.59 * j, 0.389, 13.21, 2.04, 5, j)
  k.box(0, h - 7.4, -1.46, 13.39, 0.23, 3.86, 0x777f8e)
  glazing(k, 0, 9.07, -3.06, 12.99, 6.71, 9, 2, 19, 0.07)
  trellis(k, 0, h + 0.35, -4.89, 21.31, 7.16, 2.34, 6)
}

function officeTwo(k: WorldKit, b: Building) {
  const { x, z, yaw } = portico(b)
  k.place(x, 0, z, yaw)
  glazing(k, 0, 12.87, 0.445, 9.38, 12.74, 7, 4, 29, 0.052)
  for (const s of [-1, 1]) k.box(5.14 * s, 10.15, 0.58, 0.87, 20.35, 1.17, 0xcec2af)
  k.box(0, 20.65, 0.014, 12.66, 0.78, 3.86, 0xbfa58a)
  k.box(0, 21.13, 0.014, 12.86, 0.215, 4.03, snow)
}

export function glazedEntry(k: WorldKit, signs: Inscriptions, b: Building) {
  const p = portico(b)
  k.place(p.x, 0, p.z, p.yaw)
  const h = 4.27,
    width = p.awningW,
    wall = 0x535f68
  k.box(0, 2.88, 0.327, p.width, 5.76, 0.57, wall)
  glazing(k, 0, 2.84, 0.672, p.width - 0.37, 5.04, 11, 2, 92, 0.114)
  doorBank(k, 0, 0.02, 1.25, 8.49, h - 0.49, 4)
  k.box(0, h, 1.54, width, 0.39, 3.15, wall)
  k.box(0, h + 0.232, 1.54, width + 0.183, 0.136, 3.33, snow)
  for (const s of [-1, 1]) {
    k.box(s * width * 0.446, h / 2, 2.6, 0.32, h, 0.317, stone)
    k.glow(s * width * 0.33, h - 0.53, 2.4, 3, 0xffb75a, 0.27)
  }
  k.box(0, h + 1.07, 1.27, 8.34, 1.51, 1.05, b.kind === 'canteen' ? 0x813f32 : 0x394e5c)
  k.box(0, h + 1.876, 1.26, 8.42, 0.126, 1.18, snow)
  const caption = b.id === 'office_2' ? '2号办公楼 · 校医院' : b.name.split('(')[0]
  signs.label(caption, p.x + Math.sin(p.yaw) * 1.849, h + 1.09, p.z + Math.cos(p.yaw) * 1.849, 7.85, p.yaw)
  k.place()
}

export function buildCollege(k: WorldKit, signs: Inscriptions, b: Building) {
  const ring = edges(b.ring),
    id = b.placeId
  if (id === 'shensi' || id === 'guangxue') return buildLectureCourt(k, signs, b)
  for (const e of ring) {
    k.place(e.x, 0, e.z, e.yaw)
    classroomWall(k, b, e.w, e.w < 19 || (e.w < 39 && Math.abs(e.nx) > 0.95), false)
  }
  internalCourt(k, b)
  switch (id) {
    case 'boya':
    case 'bowen':
      northernPair(k, b, ring.filter((e) => e.nz > 0.9).sort((a, b) => b.w - a.w)[0])
      break
    case 'duxing':
      laboratory(k, b)
      break
    case 'office_2':
      officeTwo(k, b)
      break
  }
  glazedEntry(k, signs, b)
}
