import * as THREE from 'three'
import {
  artsEast, artsGate as gate, artsGateZ, artsHall as hall, artsNorth as north, artsPorch as porch, artsWing as wing,
  wingAngle, wingPoint,
} from '../data/arts'
import type { Polygon } from '../data/geometry'
import { night, roofSnow } from '../data/scenery'
import type { Daylight } from './daylight'
import { glazing, ribbon, trellis } from './facade'
import { Surface, type Point, type WorldKit } from './kit'

const rose = 0xa79891, // rib and tower stone, balanced against the white panels of frame 19
  tower = 0x9a8d86,
  plaster = 0xe9e8e4,
  plate = 0xaeb7c2, // blue-grey lattice stone
  cream = 0xcdc6bd,
  bronze = 0x4b433e,
  frame = 0xc9cfd3,
  azure = 0x2d5f93

function prism(k: WorldKit, ring: Polygon, y0: number, y1: number, tint: number, finish: Surface, roof = roofSnow) {
  k.place()
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i], [u, v] = ring[(i + 1) % ring.length]
    k.quad([x, y0, z], [u, y0, v], [u, y1, v], [x, y1, z], tint, finish)
  }
  const flat = ring.map(([x, z]) => new THREE.Vector2(x, z))
  for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) {
    const [a, b, c] = t.map((i): Point => [ring[i][0], y1, ring[i][1]])
    k.triangle(a, b, c, roof)
  }
}

// Reveals, a dark frame and panes set back into the wall. Local +Z is outside.
function opening(k: WorldKit, x: number, y: number, w: number, h: number, back: number, cols: number, seed: number, warm = 0.12, jamb = plaster) {
  const l = x - w / 2, r = x + w / 2, t = y + h / 2, b = y - h / 2
  k.quad([l, b, 0], [l, b, -back], [l, t, -back], [l, t, 0], jamb)
  k.quad([r, b, -back], [r, b, 0], [r, t, 0], [r, t, -back], jamb)
  k.quad([l, t, -back], [r, t, -back], [r, t, 0], [l, t, 0], jamb)
  k.quad([l, b, 0], [r, b, 0], [r, b, -back], [l, b, -back], 0xb9b5ae)
  glazing(k, x, y, -back + 0.02, w - 0.02, h - 0.02, cols, h > 1.7 ? 2 : 1, seed, warm)
  k.box(x, b - 0.03, 0.05, w + 0.1, 0.06, 0.16, frame)
}

/** Three storeys of white panels and narrow windows between stone ribs that lean out at the top. */
function curvedWing(k: WorldKit) {
  const outline: Polygon = [[152, -75.2], ...Array.from({ length: wing.bays + 1 }, (_, i) => wingPoint(wingAngle(i), -0.35)), [152, -36.8]]
  prism(k, outline, 0, wing.top - 0.1, plaster, Surface.Matte)
  const span = 2 * wing.r * Math.sin(wing.half / wing.bays), clear = span - 0.74
  const levels: [number, number][] = [[1.95, 2.55], [6.75, 2.05], [10.55, 2.45]]
  for (let i = 0; i < wing.bays; i++) {
    const a = wingAngle(i + 0.5), [x, z] = wingPoint(a, -0.03)
    k.place(x, 0, z, Math.atan2(Math.cos(a), Math.sin(a)))
    const wall = (y0: number, y1: number) => k.panel(0, (y0 + y1) / 2, 0, span, y1 - y0, plaster)
    const door = i === 11
    if (i % 2 === 0) {
      let y = 0
      for (const [mid, h] of levels) {
        wall(y, mid - h / 2)
        opening(k, 0, mid, clear, h, 0.17, 2, i * 7 + Math.round(mid), 0.14)
        y = mid + h / 2
      }
      wall(y, wing.top)
    } else if (door) {
      // Dark red double door below a glazed transom.
      k.box(0, 1.52, -0.05, clear, 3.04, 0.1, 0x3f3432)
      for (const s of [-1, 1]) {
        k.box(s * clear * 0.245, 1.36, 0.03, clear * 0.475, 2.6, 0.07, 0x74202a)
        for (const y of [0.78, 1.95]) k.box(s * clear * 0.245, y, 0.072, clear * 0.34, 0.86, 0.022, 0x651a23)
        k.box(s * 0.085, 1.28, 0.10, 0.03, 0.32, 0.05, 0xc6a873, 0, 0, 0, Surface.Copper)
      }
      glazing(k, 0, 2.86, 0.02, clear * 0.95, 0.34, 2, 1, 8, 0.2)
      k.box(0, 0.05, 0.42, clear + 0.3, 0.1, 0.95, 0xb5aca2)
      wall(3.06, wing.top)
    } else {
      // Only the ground-floor bays beside the door are also glazed.
      const glazed = i === 9 || i === 13 || i === 15
      if (glazed) opening(k, 0, levels[0][0], clear, levels[0][1], 0.17, 2, i * 5, 0.14)
      wall(glazed ? levels[0][0] + levels[0][1] / 2 : 0, wing.top)
      if (glazed) wall(0, levels[0][0] - levels[0][1] / 2)
      if (i === 5 || i === 17) {
        k.box(0.2, 8.4, 0.24, 0.82, 0.6, 0.34, 0xdfe0dd)
        k.panel(0.13, 8.4, 0.415, 0.46, 0.46, 0x7b8388)
      }
    }
    k.box(0, wing.top + 0.02, -0.12, span, 0.14, 0.42, frame)
  }
  // Rib profile: plumb for two storeys, then a slow outward sweep with a
  // raked head. Pairs are [projection, height].
  const profile = [[0.42, 0], [0.42, 9.4], [0.50, 10.5], [0.68, 11.7], [0.96, 12.9], [1.30, 14.0], [1.36, 14.5], [0.62, 15.35], [-0.3, 15.5]]
  for (let i = 0; i <= wing.bays; i++) {
    const a = wingAngle(i), [x, z] = wingPoint(a)
    k.place(x, 0, z, Math.atan2(Math.cos(a), Math.sin(a)))
    for (let j = 0; j < profile.length - 1; j++) {
      const [d, y] = profile[j], [e, h] = profile[j + 1], w = 0.37
      const top = j >= profile.length - 3 ? roofSnow : rose
      k.quad([-w, y, d], [w, y, d], [w, h, e], [-w, h, e], top, top === rose ? Surface.Granite : Surface.Matte)
      for (const s of [-w, w]) k.quad([s, y, -0.3], [s, y, d], [s, h, e], [s, h, -0.3], rose, Surface.Granite)
    }
    k.quad([-0.37, 0, -0.3], [0.37, 0, -0.3], [0.37, 15.5, -0.3], [-0.37, 15.5, -0.3], rose, Surface.Granite)
  }
  k.place()
}

/** The taller block behind the wing, in the same stone, under a shallow blue gable. */
function stage(k: WorldKit) {
  const x0 = 151, x1 = 172, z0 = -73, z1 = -42.5, eave = 17.5, ridge = 20.1, mid = (z0 + z1) / 2
  prism(k, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0, eave, tower, Surface.Granite)
  for (const x of [x0, x1]) k.triangle([x, eave, z0], [x, eave, z1], [x, ridge, mid], tower, Surface.Granite)
  for (const s of [-1, 1]) {
    const e = s < 0 ? z0 - 0.45 : z1 + 0.45, drop = eave - 0.08
    k.quad([x0 - 0.5, drop, e], [x1 + 0.5, drop, e], [x1 + 0.5, ridge + 0.12, mid], [x0 - 0.5, ridge + 0.12, mid], azure, Surface.Copper)
    k.beam([x0 - 0.52, drop, e], [x0 - 0.52, ridge + 0.12, mid], 0.3, 0x24507e, 0.14)
  }
  k.place(x0, 0, mid, -Math.PI / 2)
  for (const u of [-9.4, -5.8, 5.4]) glazing(k, u, 16.05, 0.05, 2.5, 1.35, 3, 1, 14 + u, 0.06)
}

/** Blank gallery wall. The lower part is a diamond grid of blue-grey plates around a deep porch. */
function northBlock(k: WorldKit) {
  const w = north.z1 - north.z0, h = north.top, half = w / 2
  prism(k, [[north.x + 2.6, north.z0], [artsEast(north.z0), north.z0], [artsEast(north.z1), north.z1], [north.x + 2.6, north.z1]], 0, h, tower, Surface.Granite)
  k.place(north.x, 0, artsGateZ, -Math.PI / 2)
  const band = 7.6
  const rect = (l: number, r: number, b: number, t: number, tint: number, finish: Surface, z = 0) =>
    k.quad([l, b, z], [r, b, z], [r, t, z], [l, t, z], tint, finish)
  rect(-half, half, band, h, 0xc2b7b0, Surface.Granite)
  const parts = [[-half, gate.left, 0, band], [gate.right, half, 0, band], [gate.left, gate.right, gate.head, band]]
  for (const [l, r, b, t] of parts) {
    rect(l, r, b, t, plate, Surface.Matte)
    // Open joints of the lattice, clipped to each part of the frame.
    for (const s of [-1, 1]) {
      const pitch = 1.38
      const from = Math.floor((s > 0 ? b - r : b + l) / pitch), to = Math.ceil((s > 0 ? t - l : t + r) / pitch)
      for (let n = from; n <= to; n++) {
        const c = n * pitch, at = (x: number) => s * x + c
        let a = l, z = r
        const xa = s * (b - c), xb = s * (t - c)
        a = Math.max(a, Math.min(xa, xb))
        z = Math.min(z, Math.max(xa, xb))
        if (z - a < 0.05) continue
        const e = 0.026
        k.quad([a, at(a) - e, 0.012], [z, at(z) - e, 0.012], [z, at(z) + e, 0.012], [a, at(a) + e, 0.012], 0x59636f)
      }
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = -7.0 + i * 1.08
    k.box(x, 4.3, 0.02, 0.36, 2.5, 0.05, 0x5c6671)
    k.panel(x, 4.3, 0.05, 0.27, 2.38, 0x33454f, Surface.Glass)
  }
  // Porch: reveals, panelled back wall, a dark door on the left and its steps.
  const { left: l, right: r, floor: f, head: t, depth: d } = gate
  k.quad([l, 0, 0], [l, 0, -d], [l, t, -d], [l, t, 0], plate)
  k.quad([r, 0, -d], [r, 0, 0], [r, t, 0], [r, t, -d], plate)
  k.quad([l, t, -d], [r, t, -d], [r, t, 0], [l, t, 0], 0xc6c4c0)
  rect(l, r, f, t, cream, Surface.Granite, -d)
  k.box((l + r) / 2, f / 2, -d / 2 + 0.02, r - l, f, d + 0.04, 0xa7a098, 0, 0, 0, Surface.Granite)
  k.box(l + 0.95, f + 1.38, -d + 0.06, 1.34, 2.76, 0.12, 0x2f2d2c)
  k.panel(l + 0.95, f + 1.34, -d + 0.13, 1.14, 2.6, 0x2c363b, Surface.Glass)
  for (let i = 0; i < 3; i++) k.box(l + 1.8, f * (3 - i) / 8, 0.25 + i * 0.38, 3.6, f * (3 - i) / 4, 0.4, 0xb3aba2)
  k.box(0, h + 0.09, -1.3, w + 0.16, 0.2, 2.9, roofSnow)
  for (const x of [-half, half]) k.quad([x, 0, -2.6], [x, 0, 0], [x, h, 0], [x, h, -2.6], 0xc2b7b0, Surface.Granite)
  k.quad([-half, h, -2.6], [half, h, -2.6], [half, h, 0], [-half, h, 0], roofSnow)
  // The long north side shows no reliable openings in the photographs.
  k.place((north.x + artsEast(north.z0)) / 2, 0, north.z0, Math.PI)
  k.box(0, 0.4, 0.05, artsEast(north.z0) - north.x, 0.8, 0.14, 0x877d77)
  for (let i = -4; i <= 4; i++) k.panel(i * 4.05, 10.2, 0.03, 0.55, 3.1, 0x40545f, Surface.Glass)
}

/** Five glazed storeys, set back between two almost blank stone towers. */
function southHall(k: WorldKit) {
  const { x, z, w, top } = hall, crown = top + 1.1
  const west: Polygon = [[138.6, -38], [x - w / 2, -38], [x - w / 2, -25.9], [138.6, -25.9]]
  const east: Polygon = [[x + w / 2, -26.1], [artsEast(-26.2), -26.2], [artsEast(-44), -44], [x + w / 2, -44]]
  prism(k, west, 0, crown, tower, Surface.Granite)
  prism(k, east, 0, crown, tower, Surface.Granite)
  prism(k, [[x - w / 2, z], [x + w / 2, z], [x + w / 2, -44], [x - w / 2, -44]], 0, top, frame, Surface.Matte)
  prism(k, [[164, -80], [artsEast(-80), -80], [artsEast(-44), -44], [164, -44]], 0, 18, tower, Surface.Granite)
  const floor = top / 5
  k.place(x, 0, z, 0)
  for (let i = 0; i < 5; i++) {
    const y = i * floor
    glazing(k, 0, y + floor * 0.53, 0.05, w - 0.1, floor * 0.9, i ? 15 : 18, 2, i * 3 + 5, i ? 0.05 : 0.16)
    // White slab edges and their handrails run past the glass.
    if (i) {
      k.box(0, y, 0.42, w, 0.36, 0.86, plaster)
      for (const h of [0.62, 1.02]) k.box(0, y + h, 0.78, w, 0.045, 0.045, frame, 0, 0, 0, Surface.Copper)
    }
  }
  k.box(0, top - 0.12, 0.42, w, 0.5, 0.9, plaster)
  for (const u of [-w / 2 + 0.2, -3, 3, w / 2 - 0.2]) k.box(u, (top + 4) / 2, 0.36, 0.36, top - 4, 0.5, plaster)
  trellis(k, 0, top + 0.18, -5.1, w - 0.5, 8.6, 1.35, 9)
  // One pair of windows per floor, well away from the glass.
  for (const s of [-1, 1]) {
    const inner = x + s * w / 2, outer = s < 0 ? 138.6 : artsEast(-26.2), mid = (inner + outer) / 2
    k.place(mid, 0, s < 0 ? -25.9 : -26.15, 0)
    const width = Math.abs(outer - inner)
    k.box(0, 0.42, 0.04, width + 0.08, 0.84, 0.12, 0x7d706a)
    k.box(0, crown + 0.06, -0.2, width + 0.3, 0.24, 0.7, roofSnow)
    for (let i = 0; i < 5; i++) for (const d of [5.0, 6.55]) {
      const u = -s * (width / 2 - d), y = i * floor + 2.35
      k.box(u, y, 0.03, 1.2, 2.26, 0.07, 0x6d6460)
      glazing(k, u, y, 0.075, 1.04, 2.1, 1, 2, i * 3 + d, 0.08)
    }
    // Returns of the towers inside the court.
    k.place(inner, 0, (z - 26) / 2, (s < 0 ? 1 : -1) * Math.PI / 2)
    for (let i = 0; i < 5; i++) k.panel(s * -1.4, i * floor + 2.35, 0.03, 0.62, 2.0, 0x425c6a, Surface.Glass)
  }
  k.place(138.6, 0, -31.9, -Math.PI / 2)
  for (let i = 0; i < 5; i++) for (const u of [-3.4, 0, 3.4]) {
    k.box(u, i * floor + 2.4, 0.03, 1.36, 1.76, 0.07, frame)
    glazing(k, u, i * floor + 2.4, 0.07, 1.2, 1.6, 2, 1, i * 5 + u, 0.14)
  }
  // Classroom side towards the east lawn.
  const length = 49, mz = -26.2 - length / 2 - 1.5
  k.place(artsEast(mz), 0, mz, Math.PI / 2 - Math.atan(3.01 / 66.18))
  for (let i = 0; i < 4; i++) ribbon(k, 0, i * floor + 2.35, 0.06, length, 2.1, 14, i + 60)
}

/** Dark bronze porch. Its lettering sits in `artsPlaques`. */
function lobby(k: WorldKit) {
  const { w, h, d } = porch, jamb = 1.05, inner = w / 2 - jamb, door = 0.72, reveal = 2.3
  k.place(hall.x, 0, hall.z, 0)
  for (const s of [-1, 1]) {
    k.box(s * (w / 2 - jamb / 2), h / 2, d / 2, jamb, h, d, bronze)
    // The sides splay inwards to the doors.
    k.quad([s * inner, 0, d], [s * reveal, 0, door], [s * reveal, 3.42, door], [s * inner, 3.8, d], 0x584f49)
    k.box(s * (w / 2 - jamb / 2), h / 2, d + 0.012, jamb - 0.14, h - 0.16, 0.03, 0x544b45)
  }
  k.quad([-inner, 3.8, d], [inner, 3.8, d], [reveal, 3.42, door], [-reveal, 3.42, door], 0x57504a)
  k.box(0, (h + 3.8) / 2, d / 2, w, h - 3.8, d, bronze)
  k.box(0, h + 0.06, d / 2, w + 0.16, 0.12, d + 0.16, roofSnow)
  const lit = night ? Surface.WarmGlass : Surface.Glass
  k.box(0, 1.71, door - 0.05, reveal * 2, 3.42, 0.08, 0x2b2927)
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) * 1.14, leaf = i === 1 || i === 2
    k.panel(u, 1.43, door, 1.08, 2.72, night ? 0xc99763 : 0x2f3c43, leaf ? Surface.Glass : lit)
    k.panel(u, 3.10, door, 1.08, 0.52, night ? 0xe6bd86 : 0x3a4a52, lit)
    k.panel(u, 1.27, door + 0.02, 1.08, 0.1, 0x3d4aa5)
  }
  for (const s of [-1, 1]) k.cylinder(s * 0.13, 1.42, door + 0.07, 0.019, 0.019, 1.62, 8, 0xd4d7d8, 0, 0, 0, Surface.Copper)
  k.box(0, 0.03, 1.5, inner * 2, 0.06, 1.7, 0x5c5a58)
  // One shallow fitting in the soffit.
  k.box(0, 3.56, 1.62, 1.5, 0.05, 0.16, 0xffe2b4, 0.24, 0, 0, true)
}

export function buildArts(k: WorldKit) {
  curvedWing(k)
  stage(k)
  northBlock(k)
  southHall(k)
  lobby(k)
  k.place()
}

// Signs that can be read on photo 0351: the blue header, the gold plaque of
// the art college on the left, a white and a silver plaque on the right.
function lettering() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  const c = canvas.getContext('2d')!
  const brush = 'KaiTi, STKaiti, "Kaiti SC", "Noto Serif CJK SC", "Noto Serif SC", serif'
  const sans = '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", "Noto Sans SC", sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  // Header, 3.98 x 1.74 m.
  c.fillStyle = '#4653b4'
  c.fillRect(0, 0, 1024, 448)
  for (let i = 0; i < 150; i++) {
    const x = (i * 197.3) % 1024, y = (i * 91.7 + 37 * Math.floor(i / 9)) % 448, r = 11 + ((i * 7) % 9)
    c.fillStyle = i % 3 ? '#5a67c4' : '#3f4ba6'
    for (let j = 0; j < 5; j++) {
      const a = i + (j * Math.PI * 2) / 5
      c.beginPath()
      c.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.55, r * 0.36, a, 0, Math.PI * 2)
      c.fill()
    }
  }
  c.strokeStyle = '#f4f3ee'
  c.lineWidth = 5
  c.beginPath()
  c.arc(282, 118, 47, 0, Math.PI * 2)
  c.stroke()
  c.beginPath()
  c.arc(282, 118, 33, 0, Math.PI * 2)
  c.fillStyle = '#f4f3ee'
  c.fill()
  c.fillStyle = '#b2322f'
  c.beginPath()
  c.moveTo(276, 92)
  c.quadraticCurveTo(306, 112, 300, 136)
  c.lineTo(262, 136)
  c.closePath()
  c.fill()
  const line = (text: string, x: number, y: number, size: number, width: number, font: string, weight = 600) => {
    c.font = `${weight} ${size}px ${font}`
    c.fillText(text, x, y, width)
  }
  c.fillStyle = '#f7f5ef'
  line('安徽财经大学', 588, 106, 88, 480, brush, 700)
  line('ANHUI UNIVERSITY OF FINANCE & ECONOMICS', 588, 168, 23, 474, sans, 500)
  line('美学教育中心', 512, 270, 104, 640, sans, 700)
  line('Aesthetics Education Center', 512, 360, 42, 520, sans, 400)
  // Vertical plaques.
  const plaque = (x: number, w: number, paint: string[], ink: string, text: string, size: number, font: string, step: number, top: number) => {
    const g = c.createLinearGradient(x, 460, x + w, 1020)
    paint.forEach((p, i) => g.addColorStop(i / (paint.length - 1), p))
    c.fillStyle = g
    c.fillRect(x, 460, w, 560)
    c.strokeStyle = '#00000038'
    c.lineWidth = 3
    c.strokeRect(x + 4, 464, w - 8, 552)
    c.fillStyle = ink
    c.font = `700 ${size}px ${font}`
    ;[...text].forEach((t, i) => c.fillText(t, x + w / 2, top + i * step, w * 0.92))
  }
  plaque(0, 104, ['#c79a45', '#ecd08a', '#b98a37', '#dcb865'], '#2b2016', '藝術學院', 88, brush, 128, 548)
  plaque(128, 112, ['#f1f2f1', '#e4e8ea'], '#1d2735', '书画等级考试', 40, sans, 42, 494)
  c.font = `700 17px ${sans}`
  c.fillText('(CCPT)', 184, 742, 60)
  c.font = `700 40px ${sans}`
  ;[...'安徽省管理办公室'].forEach((t, i) => c.fillText(t, 184, 776 + i * 31.5, 36))
  plaque(264, 104, ['#8f9696', '#c3c8c7', '#868d8d', '#b0b6b5'], '#20262a', '', 64, brush, 90, 0)
  c.fillStyle = '#20262a'
  c.fillRect(288, 486, 56, 44)
  c.fillStyle = '#c3c8c7'
  c.font = `700 19px ${sans}`
  c.fillText('润石', 316, 508)
  c.fillStyle = '#20262a'
  c.font = `700 70px ${brush}`
  ;[...'润石美术馆'].forEach((t, i) => c.fillText(t, 316, 588 + i * 92, 84))
  const map = new THREE.CanvasTexture(canvas)
  map.anisotropy = 8
  return map
}

export function artsPlaques(light: Daylight) {
  const position: number[] = [], uv: number[] = [], index: number[] = []
  const front = hall.z + porch.d
  const add = (x: number, y: number, z: number, w: number, h: number, u: number, v: number, du: number, dv: number) => {
    const n = position.length / 3
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      position.push(hall.x + x + (a * w) / 2, y + (b * h) / 2, z)
      uv.push((u + (du * (a + 1)) / 2) / 1024, 1 - (v + (dv * (1 - b)) / 2) / 1024)
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  add(0, 3.79, front + 0.075, 3.98, 1.74, 0, 0, 1024, 448)
  add(-3.19, 1.42, front + 0.075, 0.42, 2.18, 0, 460, 104, 560)
  add(2.93, 1.34, front + 0.075, 0.42, 2.1, 128, 460, 112, 560)
  add(3.42, 1.34, front + 0.075, 0.38, 2.06, 264, 460, 104, 560)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { ...light.uniforms, letters: { value: lettering() } },
    vertexShader: `
      varying vec3 p;
      varying vec2 at;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        p=position;
        at=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: light.shader + `
      uniform sampler2D letters;
      varying vec3 p;
      varying vec2 at;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        vec3 n=vec3(0.,0.,1.);
        vec3 ray=p-cameraPosition;
        vec3 albedo=toLinear(texture2D(letters,at).rgb);
        vec3 light=skyFill(n)*openness(p,n)+KEY*sunlight(p,n)*max(0.,sunward.z);
        #ifdef MOONLIGHT
          light+=lampEnergy(p,n);
        #endif
        // Only the metal plaques have a sheen; the header is printed cloth.
        float metal=step(at.y,.55)*(1.-step(.125,at.x)*(1.-step(.25,at.x)));
        vec3 r=reflect(normalize(ray),n);
        vec3 c=albedo*light+metal*albedo*skyGradient(vec3(r.x,abs(r.y)+.08,r.z))*.45;
        gl_FragColor=vec4(display(atmosphere(c,ray)),1.);
      }`,
  }))
  mesh.name = '艺术楼 · 门牌'
  return mesh
}
