import type { Polygon, XZ } from './geometry'

// 艺术楼 (OSM way, 45 x 67 m). Everything below stays inside that outline.
// The curved west wing, the lattice gate to its north and the recessed glass
// hall on the south side come from photo 07 (0348-0351) and frame 19. Radius,
// heights and depths are read off those pictures, not measured. What the
// lattice gate is used for is unknown, so it carries no name.
export const artsWing = { x: 160.2, z: -56, r: 26, half: 0.909, bays: 20, top: 14.3 }
export const artsHall = { x: 155.8, z: -34, w: 18, top: 20 }
export const artsPorch = { w: 7.4, h: 4.62, d: 2.3 }
export const artsNorth = { x: 141.5, z0: -92.3, z1: -76.5, top: 15.2 }
export const artsGate = { left: -1.6, right: 5.6, floor: 0.5, head: 5.6, depth: 2.4, steps: 1.5 }
export const artsEast = (z: number) => 176.39 - ((z + 26.22) / 66.18) * 3.01
export const wingAngle = (i: number) => Math.PI + artsWing.half * (1 - (2 * i) / artsWing.bays)
export const wingPoint = (angle: number, out = 0): XZ => [
  artsWing.x + (artsWing.r + out) * Math.cos(angle),
  artsWing.z + (artsWing.r + out) * Math.sin(angle),
]
const gateZ = (artsNorth.z0 + artsNorth.z1) / 2
export const artsGateZ = gateZ

/** Outer face of the walls at ground level, ribs, porch court and gate steps included. */
export const artsFootprint: Polygon = [
  [138.6, -25.9],
  [artsHall.x - 9, -25.9],
  [artsHall.x - 9, artsHall.z],
  [artsHall.x + 9, artsHall.z],
  [artsHall.x + 9, -26.1],
  [artsEast(-26.2), -26.2],
  [artsEast(artsNorth.z0), artsNorth.z0],
  [artsNorth.x, artsNorth.z0],
  [artsNorth.x, gateZ - 1.8],
  [artsNorth.x - artsGate.steps, gateZ - 1.8],
  [artsNorth.x - artsGate.steps, gateZ + 2.2],
  [artsNorth.x, gateZ + 2.2],
  [artsNorth.x, artsNorth.z1],
  ...Array.from({ length: artsWing.bays + 1 }, (_, i) => wingPoint(wingAngle(i), 0.45)),
  [138.6, -37.6],
]
