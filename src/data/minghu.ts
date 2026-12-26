import { contains, edgeDistance, type Polygon, type XZ } from './geometry'

// x east, z south, anchor at the library–Mingde axis. Horizontal control
// points come from the campus survey. Levels below are photo estimates, not
// surveyed elevations (DJI 0340, 0341, 0344, 22 Dec 2026).
// Direct comparison views only. The 04 and 30 map arrivals, the tour and
// the default entrance retain their own coordinates.
export function lakePhotoPose(id: string) {
  if (id === 'minghu') return { x: 19.12, z: 165.81, yaw: Math.atan2(20.2, -54.69), pitch: .01 }
  // The camera in 0344 stood in line with the planted verge. Step 1.28 m
  // east so walking straight from this link clears it and all four spheres.
  if (id === 'riyue_bridge') return { x: 37.25, z: 159.76, yaw: Math.atan2(2.1, -92.24), pitch: .049 }
}

export const waterY = -1.58
export const crossing = { x: 40, north: 165, south: 234, ramp: 16, height: 0.155, half: 7.9, divider: 4.1 }
export const planters = [[165.6, 232.6]]
export const bridgeStops: Polygon = [-7.04, -1.18, 1.18, 7.04].map((u) => [crossing.x + u, 164.18])
// The planted strips on the south forecourt stop short of the crossing aisle.
export const courtBeds = [-1, 1].flatMap((s) =>
  [crossing.divider, 8.65].flatMap((offset, i) =>
    [
      [235, 242.7],
      [252.75, 259.5],
      [260.65, 267.1],
    ].flatMap(([a, b], j) =>
      i === 0 && j === 0
        ? []
        : [{ x: crossing.x + s * offset, z: (a + b) / 2, w: i ? 1.85 : 1.27, d: b - a, outer: i === 1 }],
    ),
  ),
)
// The lower terrace descends from the outer landing, not from the bridge.
// Samples are distance from the bridge axis, ordered outwards. Use the same
// linear segments for the earth cut, the exposed edge, the plan and walkers.
export const quaySeats: Polygon = [[27.6, 157.1], [22.4, 155.8]]
export const quay = { depth: 8.52, back: 6.66, floor: -0.9, steps: 6, first: 24.6, run: 0.49, end: 30 }
export const quayNodes = [crossing.half, 10.5, 13, 15.55, 18.12, 20.62, 22.63, quay.first,
...Array.from({ length: quay.steps }, (_, i) => quay.first + (i + 1) * quay.run), quay.end]
function edgeZ(u: number) {
  return 172.21 - 0.00652 * u * u
}
export function quayZ(u: number) {
  const i = quayNodes.findIndex((a) => a > u)
  if (i === -1) return edgeZ(quay.end)
  if (i === 0) return edgeZ(crossing.half)
  const a = quayNodes[i - 1], b = quayNodes[i]
  return edgeZ(a) + (edgeZ(b) - edgeZ(a)) * (u - a) / (b - a)
}
export const quays: Polygon[] = [-1, 1].map((s) => quayNodes.map((u): XZ => [40 + s * u, edgeZ(u)]))
export const quayAreas: Polygon[] = quays.map((side) =>
  side.concat([...side].reverse().map(([x, z]): XZ => [x, z - quay.depth])),
)
// Preserve every other survey vertex, including the irregular west and east
// banks. The terrain opening extends behind the planks to the retaining wall.
export function waterOpening(ring: Polygon, cut = true): Polygon {
  const opening: Polygon = []
  let inserted = false
  for (const p of ring) {
    const [x, z] = p
    if (x > 10 && x < 75 && z > 165 && z < 175) {
      if (!inserted) {
        for (const side of [[...quays[1]].reverse(), quays[0]]) {
          if (cut) opening.push(side[0], ...side.map(([u, v]): XZ => [u, v - quay.depth]), side[side.length - 1])
          else opening.push(...side)
        }
        inserted = true
      }
    } else opening.push(p)
  }
  return opening
}

export const island = { x: -25, z: 199, h: 0.21 }
export const islandRim: Polygon = Array.from({ length: 24 }, (_, i) => {
  const a = (i * Math.PI) / 12
  const r = 1 + 0.065 * Math.sin(5 * a) + 0.125 * Math.sin(2 * a + 0.26)
  return [island.x + 12.2 * r * Math.cos(a), island.z + 17.6 * r * Math.sin(a)]
})
export const willows: Polygon = [
  [-31, 191],
  [-24, 188],
  [-18.4, 197.5],
  [-24.5, 207.4],
  [-31, 204.5],
]
export const jetty: Polygon = [
  [-65, 181],
  [-51, 195],
  [-44, 188],
  [-34, 198],
]
export const timberHalf = 1.76

// The three 45° sections meet at right angles. Miter the ends rather than
// overlapping rectangles, avoiding gaps or flicker on the deck and handrails.
export function sideOfJetty(offset: number): Polygon {
  const d = offset / Math.SQRT2
  return jetty.map(([x, z], i): XZ => (i === 0 || i === 3 ? [x - d, z + d] : [x, z + d * 2]))
}
const rails = [sideOfJetty(timberHalf), sideOfJetty(-timberHalf)]
export const boardwalk = rails[0].concat([...rails[1]].reverse())

export function bridgeY(z: number) {
  const b = crossing
  const t = Math.max(0, Math.min(1, (z - b.north) / b.ramp, (b.south - z) / b.ramp))
  return b.height * t * t * (3 - 2 * t)
}
// Stepped landings have visible stair nosings. Interpolate the eye across
// each half-step to avoid shaking the camera while walking down to the deck.
export function quayY(u: number) {
  return quay.floor * (1 - Math.max(0, Math.min(1, (u - quay.first + quay.run * .5) / (quay.steps * quay.run))))
}
// A slender link beside Duxing separates the eastern pocket of water in
// overhead4. Its finish and clear width are estimates. The banks of the
// underlying survey continue below; this is an independent walking surface.
export const eastLink: Polygon = [[140.2, 141.1], [141.7, 169.16]]
export const eastHalf = 1.16
export function eastY(z: number) {
  return .086 * Math.min(1, Math.max(0, (z - eastLink[0][1]) / 2.36), Math.max(0, (eastLink[1][1] - z) / 2.36))
}
const byEastLink = (x: number, z: number) => x > 137 && x < 145 && z > 140 && z < 171

// Stepped stone walk by the eastern shore. The outline and planting beds
// are reconstructed from the lake panorama. The original water ring is untouched.
export const gardenWalk: Polygon = [
  [94, 240],
  [94, 214],
  [101, 214],
  [101, 196],
  [113, 196],
  [113, 185],
  [133, 185],
]
export const gardenHalf = 1.44
export const gardenBeds = [
  { x: 87.63, z: 220.6, w: 9.82, d: 8.24 },
  { x: 97.11, z: 208.77, w: 4.86, d: 7.55 },
  { x: 105.91, z: 200.53, w: 6.94, d: 6.15 },
  { x: 108.21, z: 190.94, w: 6.66, d: 7.08 },
  { x: 118.33, z: 189.13, w: 7.74, d: 5.36 },
]
export function gardenY(x: number, z: number) {
  return 0.15 * Math.max(0, Math.min(1, (240 - z) / 4, (133 - x) / 4))
}
const inGarden = (x: number, z: number) => x > 80 && x < 135 && z > 181 && z <= 241
function gardenTest(x: number, z: number, margin: number) {
  if (gardenBeds.some((b) => Math.abs(x - b.x) < b.w / 2 + margin && Math.abs(z - b.z) < b.d / 2 + margin))
    return false
  if (edgeDistance(gardenWalk, x, z, false) < gardenHalf - margin) return true
}
export function surfaceY(x: number, z: number) {
  // Four shallow risers at B209. Smooth the stair nosings for the eye and feet.
  if (Math.abs(x + 248) < 7.22 && z > 124.30 && z < 128.1)
    return Math.min(.564, (z - 124.30) * .31) * Math.min(1, (7.22 - Math.abs(x + 248)) / .45)
  if (byEastLink(x, z) && edgeDistance(eastLink, x, z, false) < eastHalf) return eastY(z)
  if (inGarden(x, z) && edgeDistance(gardenWalk, x, z, false) < gardenHalf) return gardenY(x, z)
  const u = Math.abs(x - crossing.x)
  if (z > 157 && z < 173 && u >= crossing.half && u <= quay.end) {
    const inset = quayZ(u) - z
    if (inset >= 0 && inset < quay.back) return quayY(u)
  }
  if (z < crossing.north || z > crossing.south) return 0
  if (Math.abs(x - crossing.x) < crossing.half + 0.1) return bridgeY(z)
  if (x < -70 || x > -10) return 0
  if (contains(islandRim, x, z)) return island.h
  if (contains(boardwalk, x, z)) return island.h * Math.max(0, Math.min(1, (x + z - 116) / 6))
  return 0
}

// undefined = ordinary ice or shore. false = a physical obstacle even on
// land. true = an exception to the normal shoreline exclusion.
export function crossingTest(x: number, z: number, margin: number): boolean | undefined {
  if (
    z > 233 &&
    z < 269 &&
    Math.abs(x - crossing.x) < 12 &&
    courtBeds.some((b) => Math.abs(b.x - x) < b.w / 2 + margin && Math.abs(b.z - z) < b.d / 2 + margin)
  )
    return false
  if (byEastLink(x, z) && edgeDistance(eastLink, x, z, false) < eastHalf - margin) return true
  if (inGarden(x, z)) return gardenTest(x, z, margin)
  const b = crossing,
    u = Math.abs(x - b.x)
  // The tree itself is a prop, the built-in seating is an annulus. Leave
  // the planting soil unobstructed, as for the other surveyed tree wells.
  if (z > 153 - margin && z < 159 + margin && quaySeats.some(([a, c]) => {
    const d = Math.max(Math.abs(a - x), Math.abs(c - z))
    return d > 1.16 - margin && d < 1.64 + margin
  })) return false
  if (z > 157 - margin && z < 173 + margin && u < quay.end + margin) {
    if (bridgeStops.some(([a, c]) => (a - x) ** 2 + (c - z) ** 2 < (.266 + margin) ** 2)) return false
    const inset = quayZ(u) - z
    if (u > b.half - margin && inset > -.18 - margin && inset < quay.depth + .14 + margin) {
      if (inset < .19 + margin || u < b.half + 1.64 + margin) return false
      if (inset > quay.back - .48 - margin && u < quay.first + quay.steps * quay.run + margin) return false
      if (inset > quay.back - margin && u < quay.end + margin) return false
      return true
    }
  }
  if (z < b.north - margin || z > b.south + margin) return
  if (u <= b.half + margin) {
    if (z >= b.north + 2 - margin && z <= b.south - 2 + margin && u > b.half - 0.32 - margin) return false
    if (
      Math.abs(u - b.divider) < 0.69 + margin &&
      planters.some(([a, c]) => z > a - margin && z < c + margin)
    )
      return false
    if (u <= b.half - margin) return true
  }
  if (x < -69 || x > -9 || z < 176 || z > 221) return
  if (rails.some((line) => edgeDistance(line, x, z, false) < 0.11 + margin)) return false
  if (contains(boardwalk, x, z)) return true
  if (contains(islandRim, x, z) && edgeDistance(islandRim, x, z) > 0.6 + margin) {
    return willows.every(([a, c]) => (a - x) ** 2 + (c - z) ** 2 > (0.41 + margin) ** 2)
  }
}

export function reserveWaterfront(x: number, z: number) {
  return (
    (x > 78 && x < 137 && z > 179 && z < 244) ||
    (x > 8 && x < 80 && z > 155 && z < 174) ||
    (Math.abs(x - crossing.x) < 11 && z > 135 && z < 288) ||
    (x > -70 &&
      x < -9 &&
      z > 175 &&
      z < 222 &&
      (contains(islandRim, x, z) || edgeDistance(jetty, x, z, false) < 4.5))
  )
}
