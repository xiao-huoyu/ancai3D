import { buildings, portico } from './campus'
import type { XZ, Polygon } from './geometry'

const south = buildings.find((b) => b.placeId === 'nanyuan_canteen')!
export const southHall = { ...portico(south), half: 16.55, depth: 5.8, top: 9.31 }
export const northHall = {
  ...portico(buildings.find((b) => b.placeId === 'beiyuan_canteen')!),
  run: 10.8,
  stairX: -34,
  landing: 4.36,
}

/** Keep the original footprint overhead, recess the two storeys below the west lintel.
 * The returned polygon is also the ground-floor collision boundary. */
function arcade(): Polygon {
  const { x, z, yaw, half, depth } = southHall
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const ring = south.ring.slice()
  const j = ring.findIndex(([u, v], i) => {
    const [p, q] = ring[(i + 1) % ring.length]
    return Math.hypot(x - (u + p) / 2, z - (v + q) / 2) < 0.01
  })
  const side = Math.sign((ring[j][0] - x) * c - (ring[j][1] - z) * s)
  const at = (u: number, v: number): XZ => [x + c * u + s * v, z - s * u + c * v]
  ring.splice(
    j + 1,
    0,
    at(side * half, 0),
    at(side * half, -depth),
    at(-side * half, -depth),
    at(-side * half, 0),
  )
  return ring
}
export const southGround = arcade()
