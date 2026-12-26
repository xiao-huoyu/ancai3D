import { lake } from './campus'
import { bounds, contains, edgeDistance, segmentDistance, type Polygon, type XZ } from './geometry'
import {
  boardwalk, crossing, eastHalf, eastLink, gardenBeds, gardenHalf, gardenWalk, islandRim, waterOpening,
} from './minghu'
import { marginWidth } from '../world/lake-banks'

// Ten black swans is a design decision, not a count from the photographs.
// Photo 16 (0341, about 9 s) only supports the look of one bird and its wake.
export const SWAN_COUNT = 10

// Half the length of a floating bird with a little water around it.
export const SWAN_BERTH = 0.78
export const SWAN_SPACING = 1.32

export interface SwanGroup { birds: number; home: XZ; range: number }
// Small loose parties on both sides of the Riyue bridge. Its arches are too
// low for an upright neck, so nobody passes below the deck.
export const swanGroups: SwanGroup[] = [
  { birds: 3, home: [9, 189], range: 13 },
  { birds: 2, home: [-22, 161], range: 12 },
  { birds: 2, home: [2, 219], range: 11 },
  { birds: 2, home: [65, 187], range: 12 },
  { birds: 1, home: [91, 160], range: 12 },
]

// Stone planting boxes that stand in the water beside the garden walk.
const boxes: Polygon = [[81, 211.56], [84, 209.38], [81.7, 206.7], [97.1, 193.2], [114.2, 180.7]]
const lampFeet: Polygon = [-1, 1].flatMap((s) => Array.from({ length: 6 }, (_, i): XZ => [crossing.x + s * 11.25, 177 + 8.8 * i]))
const reedBeds: [XZ, XZ, number][] = [[[5.2, 165.8], [13.6, 169.6], 2.2], [[67, 169.2], [71.6, 169.9], 1.5]]
const open = waterOpening(lake, false)
// Planted banks fall into the water over two to three metres, with loose
// stones along the toe on the far west and east arms.
const shoreline = open.map((b, i) => {
  const a = open[(i || open.length) - 1], bank = Math.max(marginWidth(a), marginWidth(b))
  const u = (a[0] + b[0]) / 2, v = (a[1] + b[1]) / 2
  return { a, b, bank: bank * 1.12 + (bank && ((u < -34 && v > 212) || (u > 151 && v > 145)) ? 0.75 : 0) + 0.12 }
})
const box = (x: number, z: number, cx: number, cz: number, w: number, d: number) => {
  const a = Math.abs(x - cx) - w / 2, b = Math.abs(z - cz) - d / 2
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b))
}

/** Metres of free water around a point. Negative inside a bank or structure. */
export function openWater(x: number, z: number) {
  if (!contains(open, x, z)) return -1
  let d = Infinity
  for (const { a, b, bank } of shoreline) d = Math.min(d, segmentDistance(x, z, a, b) - bank)
  // Everything below only matters from close by. Keep the table quick to build.
  if (d < -1) return d
  d = Math.min(d, (contains(islandRim, x, z) ? -1 : 1) * edgeDistance(islandRim, x, z) - 2.6)
  d = Math.min(d, (contains(boardwalk, x, z) ? -1 : 1) * edgeDistance(boardwalk, x, z) - 0.25)
  d = Math.min(d, box(x, z, crossing.x, 200, 16.6, 72))
  for (const [a, b] of lampFeet) d = Math.min(d, Math.hypot(x - a, z - b) - 0.72)
  d = Math.min(d, edgeDistance(eastLink, x, z, false) - eastHalf - 0.35)
  d = Math.min(d, edgeDistance(gardenWalk, x, z, false) - gardenHalf - 0.35)
  for (const b of gardenBeds) d = Math.min(d, box(x, z, b.x, b.z, b.w + 0.3, b.d + 0.3))
  for (const [a, b] of boxes) d = Math.min(d, box(x, z, a, b, 2.5, 2.5))
  for (const [a, b, r] of reedBeds) d = Math.min(d, segmentDistance(x, z, a, b) - r)
  return d
}

/** Bilinear table of `openWater`. The lake is fixed, so one table serves every rebuild. */
let chart: ((x: number, z: number) => number) | undefined
export const waterChart = () => (chart ??= survey())
function survey(cell = 1) {
  const b = bounds(lake)
  const w = Math.ceil(b.w / cell) + 3, h = Math.ceil(b.d / cell) + 3
  const x0 = b.minX - cell, z0 = b.minZ - cell
  const data = new Float32Array(w * h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) data[j * w + i] = openWater(x0 + i * cell, z0 + j * cell)
  return (x: number, z: number) => {
    const u = Math.min(w - 1.001, Math.max(0, (x - x0) / cell)), v = Math.min(h - 1.001, Math.max(0, (z - z0) / cell))
    const i = Math.floor(u), j = Math.floor(v), a = u - i, c = v - j, k = j * w + i
    return (data[k] * (1 - a) + data[k + 1] * a) * (1 - c) + (data[k + w] * (1 - a) + data[k + w + 1] * a) * c
  }
}
