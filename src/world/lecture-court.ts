import { portico, type Building } from '../data/campus'
import { chalk, doorBank, glazing, graphite, snow, staircase } from './facade'
import type { Inscriptions } from './inscriptions'
import { Surface, type WorldKit } from './kit'

const floor = 3.24,
  sill = 0.55,
  low = sill + 5 * floor,
  top = sill + 6 * floor,
  plinth = 0x8994a0,
  rail = 0x354958

// The ground and upper balustrades are visible through both ends of the court.
// The narrow uprights are double-sided strips, with a solid handrail above.
function guard(k: WorldKit, x: number, y: number, z: number, w: number, count: number) {
  k.box(x, y + 0.98, z, w, 0.077, 0.084, rail)
  k.panel(x, y + 0.822, z, w, 0.052, rail)
  k.panel(x, y + 0.11, z, w, 0.049, rail)
  for (let j = 0; j < count; j++)
    k.panel(x + w * ((j + 0.5) / count - 0.5), y + 0.48, z, j % 5 ? 0.042 : 0.073, 0.96, rail)
}

// From the lake, Shensi has three open bays under the grey fascia. The western
// link in the distance rises to the uppermost corridor. No solid end wall.
function crosswalk(k: WorldKit, b: Building, east: boolean) {
  const { x, z } = b.area
  const n = east ? 2 : 6,
    h = sill + n * floor,
    finish = east ? plinth : chalk,
    front = east ? 24.7 : -24
  k.place(x + front, 0, z, east ? Math.PI / 2 : -Math.PI / 2)
  const bay = 4.8
  for (const side of [1, -1]) {
    for (const u of [-1.5, -0.5, 0.5, 1.5])
      k.box(u * bay, h / 2, side * 1.24, 0.37, h, 0.42, finish, 0, 0, 0, Surface.Granite)
    for (let i = 0; i < n; i++) {
      const y = sill + i * floor
      if (i && side > 0) guard(k, 0, y, 1.22, 14.4, east ? 74 : 19)
      if (i && side < 0) guard(k, 0, y, -1.22, 14.4, east ? 29 : 19)
      if (i === 0 && side > 0)
        for (const u of [-1, 1]) guard(k, u * bay, y, 1.22, bay, 24)
    }
  }
  for (let i = 0; i <= n; i++) {
    const y = sill + i * floor,
      depth = i === 0 ? sill : i === n ? 0.78 : 0.39
    k.box(0, y - depth / 2, 0, 14.76, depth, 2.96, finish, 0, 0, 0, Surface.Granite)
  }
  k.box(0, h + 0.056, 0, 14.84, 0.118, 3.05, snow)
  if (east) {
    staircase(k, 0, 1.48, 4.37, sill, 0.82, false)
    k.box(0, 3.33, 1.12, 0.32, 0.135, 0.34, graphite)
    k.panel(0, 3.33, 1.304, 0.24, 0.07, 0xffdcab, true)
    k.box(2.86, 1.8, 1.49, 0.37, 0.48, 0.076, 0x53758c)
  }
}

// Side wall facing east. A single column of tall recessed openings marks the
// ends of the corridors, two short rows of windows mark the stair landings.
function gables(k: WorldKit, b: Building, dir: number) {
  const { x, z } = b.area
  for (const side of [1, -1]) {
    k.place(x + side * 27, 0, z, side * Math.PI / 2)
    for (const d of [dir, -dir]) {
      const u = -d * side,
        plain = d === dir
      if (side < 0 && plain) continue
      k.box(u * 8.06, top / 2, -1.57, 2.12, top, 3.14, chalk)
      k.panel(u * 12.52, 1.87, 0.044, 10.97, 3.74, plinth, Surface.Granite)
      for (let j = 0; j < 6; j++) {
        const y = sill + j * floor
        k.panel(u * 12.51, y, 0.057, 10.98, 0.041, 0xb7bec5)
        if (plain) {
          k.panel(u * 8, y + 1.39, 0.081, 1.14, 2.7, 0x324451)
          k.panel(u * 8.04, y + 1.43, 0.09, 0.96, 2.54, 0x485669)
          guard(k, u * 8, y, 0.135, 1.17, 7)
        } else {
          for (const off of [0.77, 2.25]) glazing(k, u * 8.14, y + off, 0.106, 1.62, 0.95, 2, 1, j, 0)
          if (j > 0) {
            for (const dx of [11.1, 12.36, 13.62, 15.86, 16.92])
              k.panel(u * dx, y + 1.79, 0.101, 0.86, 1.41, graphite, Surface.Glass)
          }
        }
      }
    }
  }
}

function innerGallery(k: WorldKit, b: Building, d: number, front: boolean) {
  // Face the courtyard, with the rails two metres in front of the classroom doors.
  const { x, z } = b.area
  k.place(x, 0, z + d * 9, d === 1 ? Math.PI : 0)
  for (let j = 0; j < 6; j++) {
    const y = j * floor + sill,
      w = j === 5 && front ? 24 : 48,
      u = -d * (48 - w) / 2
    k.box(u, y - 0.162, 0.94, w, 0.33, 2.13, chalk)
    for (let i = 0; i < w / 4; i++) {
      const v = u + (i + 0.5) * 4 - w / 2
      k.panel(v, y + 0.99, 0.063, 1, 2.01, 0x5b5855)
      k.panel(v, y + 1.47, 0.103, 0.63, 0.68, 0x6e8390, Surface.Glass)
      k.panel(v + 1.32, y + 1.71, 0.058, 1.22, 0.82, 0x4f687d, Surface.Glass)
    }
    if (j) guard(k, u, y, 1.89, w, Math.round(w * 1.45))
  }
  for (let i = -3; i <= 3; i++) {
    const u = i * 8,
      h = front && u * d > 0 ? low : top
    k.box(u, h / 2, 1.88, 0.37, h, 0.39, chalk)
  }
}

// Local u increases towards the west gate. The glazed corner turns from the
// facade into the end fin. Build adjoining chords to keep both contours closed.
function roundBay(k: WorldKit, s: number) {
  const chords = 10,
    r = 9,
    cx = 16
  for (let i = 0; i < chords; i++) {
    const ax = (Math.PI * i) / (2 * chords),
      bx = (Math.PI * (i + 1)) / (2 * chords)
    const point = (a: number, y: number, off = 0): [number, number, number] =>
      [s * (cx + Math.sin(a) * (r + off)), y, 9 + Math.cos(a) * (r + off)]
    const face = (a: number, b: number, y: number, h: number, off: number, color: number, glass = false) =>
      k.quad(point(a, y, off), point(b, y, off), point(b, y + h, off), point(a, y + h, off), color,
        glass ? Surface.Glass : Surface.Matte)
    face(ax, bx, 0, low, 0, chalk)
    face(ax, bx, 0, 3.73, 0.026, plinth)
    for (let j = 0; j < 5; j++) {
      const y = j * floor + 1.21
      face(ax, bx, y, 2.23, 0.051, 0x344551)
      for (const [base, h] of [[0.052, 0.42], [0.53, 1.13], [1.725, 0.45]])
        face(ax + 0.004, bx - 0.004, y + base, h, 0.091, base > 1 ? 0x6d8fa7 : 0x345a79, true)
    }
    k.triangle([s * cx, low, 9], point(ax, low), point(bx, low), snow)
    for (const y of [low + 0.49, low + 0.81])
      face(ax, bx, y, 0.063, -0.11, rail)
    if (i % 2 === 1) k.beam(point(ax, low, -0.2), point(ax, low + 2.07, -0.2), 0.23, chalk)
    k.beam(point(ax, low + 2.19, -0.14), point(bx, low + 2.19, -0.14), 0.53, 0xd9dce0, 0.59)
  }
  k.box(s * 25.91, 9.99, 9.75, 2.18, 19.98, 1.5, chalk, 0, 0, 0, Surface.Granite)
  k.box(s * 25.91, 20.03, 9.75, 2.26, 0.109, 1.63, snow)
  k.panel(s * 20.5, low / 2, 9, 9.06, low, chalk)
  k.box(s * 20.5, low + 0.032, 8.09, 9.08, 0.102, 2.24, snow)
}

function cooling(k: WorldKit, u: number, y: number) {
  k.box(u, y, 18.29, 0.87, 0.63, 0.48, 0xbfc1c0)
  k.panel(u, y, 18.552, 0.55, 0.48, 0x5c6870)
  for (const d of [-1, 0, 1]) k.panel(u, y + d * 0.102, 18.568, 0.59, 0.033, chalk)
}

function teachingWing(k: WorldKit, b: Building, signs: Inscriptions, dir: number) {
  const { x, z, yaw, awningW } = portico(b)
  const s = -dir // West is on the right when looking south at Guangxue.
  k.place(b.area.x, 0, b.area.z, yaw)
  roundBay(k, s)
  k.box(-s * 14.5, top / 2, 13.5, 25, top, 9, chalk)
  k.box(s * 7, low / 2, 13.5, 18, low, 9, chalk)
  k.box(-s * 14.5, top + 0.057, 12.65, 25.15, 0.124, 11.04, snow)
  k.box(s * 7, low + 0.062, 12.65, 18.04, 0.124, 11.04, snow)
  k.box(-s, low + floor / 2, 10.57, 2, floor, 3.14, chalk)
  k.box(-s, top + 0.055, 9.6, 2.06, 0.128, 4.97, snow)
  k.panel(-s * 5.5, 1.88, 18.03, 42.97, 3.76, plinth, Surface.Granite)
  // The higher stair blade projects over the canopy and carries the vertical lettering.
  k.box(-s * 4.36, 12.72, 17.57, 4.72, 17.95, 2.95, chalk, 0, 0, 0, Surface.Granite)
  k.box(-s * 4.36, 21.76, 17.57, 4.88, 0.154, 3.07, snow)
  signs.panel(x + 3.27, 13.53, z + dir * 1.11, 2.06, 9.53, yaw, ['verticalName', b.name])
  for (let j = 0; j < 6; j++) {
    const y = sill + j * floor + 1.78
    for (let i = 0; i < 5; i++)
      glazing(k, -s * (8.95 + i * 4), y, 18.068, 3.31, 1.86, 3, 1, j + i, 0.092, false, 0.032)
    if (j) {
      for (const u of [5.49, 6.27]) glazing(k, -s * u, y, 19.091, 0.53, 1.31, 1, 1, j, 0)
      if (j % 2) cooling(k, -s * 14.85, y - 1.23)
    }
    if (j === 0 || j === 5) continue
    for (let i = 0; i < 3; i++) {
      const u = 1 + 6 * i
      glazing(k, s * u, y, 18.063, 5.22, 1.82, 5, 1, j + i, 0.084, false, 0.032)
      if (i !== 1 || j % 2 === 0) cooling(k, s * (u - 2.56), y - 1.05)
    }
  }
  glazing(k, 4.86 * s, 2.21, 18.087, 21.5, 2.99, 18, 1, 35, 0.07)
  doorBank(k, 0, 0.47, 18.4, 7.23, 2.98, 4)
  staircase(k, 0, 18.55, awningW, 0.48, 1.06, false)
  k.box(0, 3.76, 19.52, awningW, 0.18, 3.16, graphite)
  k.box(0, 3.879, 19.52, awningW + 0.07, 0.065, 3.24, snow)
  for (let i = -3; i <= 3; i++) k.beam([i * 1.61, 4.8, 18], [i * 1.61, 3.9, 20.83], 0.046, rail)
  for (const d of [-1, 1]) k.box(d * awningW * 0.446, 1.88, 20.6, 0.285, 3.76, 0.32, chalk)
  for (let i = 0; i < 4; i++) {
    const u = s * (6 * i - 2)
    k.box(u, low + 1, 17.79, 0.37, 2.01, 0.41, chalk)
    k.box(u, low + 2.19, 13.37, 0.34, 0.47, 9.02, chalk)
  }
  for (const y of [low + 0.5, low + 0.81]) k.panel(s * 7, y, 17.77, 18.03, 0.063, rail)
  k.box(s * 7, low + 2.19, 17.82, 18.04, 0.53, 0.59, 0xd9dce0)
  k.box(-s * 16.6, top + 1.63, 17.79, 20.41, 0.49, 0.62, chalk)
  for (let i = 0; i < 6; i++) {
    const u = -s * (6.68 + i * 3.98)
    k.box(u, top + 0.72, 17.79, 0.45, 1.43, 0.45, chalk)
    k.box(u, top + 1.63, 13.42, 0.34, 0.39, 8.81, chalk)
  }
}

export function buildLectureCourt(k: WorldKit, signs: Inscriptions, b: Building) {
  const dir = b.id === 'shensi' ? 1 : -1
  teachingWing(k, b, signs, dir)
  const { x, z } = b.area
  k.place(x, 0, z, dir === 1 ? Math.PI : 0)
  k.box(0, top / 2, 13.5, 54, top, 9, chalk)
  k.panel(0, 1.87, 18.048, 53.98, 3.74, plinth, Surface.Granite)
  k.box(0, top + 0.071, 12.57, 54.2, 0.147, 11.13, snow)
  for (let j = 0; j < 6; j++) {
    const y = j * floor + 2.27
    glazing(k, 0, y, 18.091, 51.12, 1.73, 39, 1, j + 11, 0.124, false, 0.032)
    for (let i = -6; i < 6; i++) k.panel((i * 2 + 1) * 1.965, y, 18.154, 0.72, 1.82, chalk)
  }
  for (const d of [-1, 1]) {
    k.box(0, top + 1.83, 12.5 + d * 4.7, 53.8, 0.39, 0.45, chalk)
    for (let j = -4; j <= 4; j++) k.box(j * 6.62, top + 0.85, 12.5 + d * 4.7, 0.41, 1.73, 0.44, chalk)
  }
  for (let j = -4; j <= 4; j++) k.box(j * 6.62, top + 1.94, 12.5, 0.39, 0.32, 9.93, snow)
  gables(k, b, dir)
  innerGallery(k, b, dir, true)
  innerGallery(k, b, -dir, false)
  crosswalk(k, b, true)
  crosswalk(k, b, false)
  k.place(x, 0, z)
  k.box(0, 0.17, 0, 45.13, 0.32, 14.95, 0xa4a3a2, 0, 0, 0, Surface.Granite)
  for (const side of [-1, 1]) {
    k.box(0, 0.35, side * 4.22, 40.1, 0.14, 3.53, 0x799084)
    k.box(0, 0.43, side * 4.22, 40, 0.12, 3.49, snow)
  }
  k.place()
}
