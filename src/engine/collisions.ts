import { blocksSouth } from '../data/south'
import { artsFootprint, artsPorch } from '../data/arts'
import { southGround, southHall, northHall } from '../data/dining'
import { crossingTest, waterOpening } from '../data/minghu'
import { hedgePanels } from '../data/beds'
import { artCircle, trafficCircle } from '../data/planting'
import {
  mingdeSteps,
  flagBase,
  stands,
  gymTerraces,
  gymSouth,
  gymPorch,
  gymWest,
  westRow,
  westLamps,
  westLodge,
  libraryPorch,
  libraryApron,
  axisPlinth,
  fenceStart,
  westBeds,

  boundary,
  buildings,
  byId,
  entrances,
  gates,
  lake,
  pillars,
  pitches,
  tracks,
} from '../data/campus'
import { bounds, contains, edgeDistance } from '../data/geometry'

export interface Circle {
  x: number
  z: number
  radius: number
}
const courts = pitches.map((p) => ({ ...bounds(p.ring), tennis: p.tags.sport === 'tennis' }))
// The red deck displaces the exposed waterline. Use its actual outer edge,
// rather than the older survey vertices that run behind the posts.
const waterside=waterOpening(lake,false)
const water = bounds(waterside)
const wallGates = gates.map((g) => ({ ...g, c: Math.cos(g.angle), s: Math.sin(g.angle) }))

/** South/east approach aprons and the explicitly off-campus market are walkable. */
export function withinCampus(x: number, z: number) {
  if (contains(boundary, x, z)) return true
  for (const g of wallGates) {
    const u = (x - g.x) * g.c - (z - g.z) * g.s
    const v = (x - g.x) * g.s + (z - g.z) * g.c
    if (Math.abs(u) < g.width * 1.15 && v >= -6 && v <= 43) return true
  }
  const market = byId.qingchun_market
  return Math.abs(x - market.x) < 28 && Math.abs(z - market.z) < 87
}

export function clearGround(x: number, z: number, margin = 0.36) {
  if (!withinCampus(x, z)) return false
  // Third-person camera sweeps query this many times per frame. Only test the
  // shore segments when a point is near the lake's padded bounding rectangle.
  const safety = margin + 0.5
  const crossing = crossingTest(x, z, margin)
  if (crossing === false) return false
  if (
    !crossing &&
    x >= water.minX - safety &&
    x <= water.maxX + safety &&
    z >= water.minZ - safety &&
    z <= water.maxZ + safety &&
    (contains(waterside, x, z) || edgeDistance(waterside, x, z) < safety)
  )
    return false
  for (const { ring: outer, hole, area: a, placeId } of buildings) {
    if (x < a.minX - margin || x > a.maxX + margin || z < a.minZ - margin || z > a.maxZ + margin) continue
    // East portal beneath P. The recessed part opens into the stepped court.
    if (placeId === 'hongde' && x > a.x && z > a.z - 5.35 + margin && z < a.z + 3.37 - margin) continue
    if (placeId === 'office_1') {
      const u = x-a.x, d = Math.abs(z-a.z)
      if ([18.14,21.36].some(t=>Math.abs(u-t)<.196+margin) &&
        (Math.abs(d-2.236)<.2+margin || Math.abs(d-6.411)<.2+margin)) return false
    }
    if (placeId === 'qiuzhen' && Math.abs(x - a.x + 3.5) > 4.15 - margin &&
      Math.abs(x - a.x + 3.5) < 5.42 + margin && Math.abs(z - a.minZ - 8) < .48 + margin) return false
    if (placeId === 'qiuzhen' && x > a.x - 9 + margin && x < a.x - 5 - margin && z > a.minZ + 9) continue
    const ring = placeId === 'nanyuan_canteen' ? southGround : placeId === 'yishu' ? artsFootprint : outer
    if (hole && contains(hole, x, z) && edgeDistance(hole, x, z) > margin) continue
    if (contains(ring, x, z) || edgeDistance(ring, x, z) < margin) return false
  }
  const h = byId.hongde
  const uH = h.z - z, vH = x - h.x
  if (vH > 38 - margin && vH < 59 + margin && Math.abs(uH) < 43 + margin) {
    if (Math.abs(uH + 20) < 15.7 + margin && vH < 48 + margin) return false
    if (Math.abs(uH + 21) < 4.33 + margin && Math.abs(vH - 54) < .99 + margin) return false
    if (Math.hypot(uH + 13.4, vH - 55.1) < .12 + margin) return false
    if (uH > 5.84 - margin && vH < 39.1 + margin || uH > 35.2 - margin && vH < 40.1 + margin) return false
    if (Math.abs(vH - 42.37) < .5 + margin)
      for (let j = 0; j <= 6; j++) if (Math.abs(uH - 7 - 3.29*j) < .43 + margin) return false
    if (Math.abs(vH - 57.18) < .29 + margin)
      for (let j = 0; j < 16; j++) {
        const u = -38 + j * 4.6
        if ((u <= -5 || u >= 6) && Math.hypot(uH-u,vH-57.18) < .29 + margin) return false
      }
  }
  if (Math.abs(uH) < 42.6 + margin && vH < -38 && vH > -38.66 - margin) return false
  if (Math.abs(vH) < 38.1 + margin && Math.abs(uH) > 42 && Math.abs(uH) < 42.66 + margin) return false
  if (Math.abs(uH) < 17.1 + margin && Math.abs(vH + 38.32) < .43 + margin) return false
  if (Math.abs(vH - 34.62) < 3.46 + margin && Math.abs(uH - 42.6) < .99 + margin) return false
  if (Math.abs(vH - 15) < 14.2 + margin && uH > 42 &&
    (Math.abs(uH - 49.1) < .16 + margin || (Math.abs(uH - 44.1) < .07 + margin &&
      Math.abs((vH-1)/2.8 - Math.round((vH-1)/2.8))*2.8 < .07 + margin))) return false
  for (const {
    point: [cx, cz],
    radius,
  } of pillars)
    if ((cx - x) ** 2 + (cz - z) ** 2 < (radius + margin) ** 2) return false
  for (const g of wallGates) {
    const u = Math.abs((x - g.x) * g.c - (z - g.z) * g.s)
    const v = (x - g.x) * g.s + (z - g.z) * g.c
    if (g.id === 'west_gate') {
      if (u < 16.76 + margin && v > 4.16 - margin && v < 8.13 + margin) return false
      if (u < 13.04 + margin && Math.abs(v + 2.56) < 0.19 + margin) return false
      if (Math.abs(u - 21.75) < 0.76 + margin && Math.abs(v - 0.7) < 1.32 + margin) return false
      if (
        Math.abs(u - westLodge.u) < westLodge.w / 2 + margin &&
        Math.abs(v - westLodge.v) < westLodge.d / 2 + margin
      )
        return false
      if (Math.abs(u - 21.63) < 1.0 + margin && Math.abs(v - 0.72) < 4.73 + margin) return false
      if (Math.abs(u - 23.96) < 0.06 + margin && Math.abs(Math.abs(v) - 7.66) < 2.23 + margin) return false
      if (v < 0 && u < 8 + margin && westRow.some((p) => Math.hypot(u - p.u, v - p.v) < p.radius + margin))
        return false
      if (
        u < 24 + margin &&
        v < 0 &&
        v > -300 - margin &&
        westLamps.some(
          (p) => Math.abs(v - p.v) < 0.27 + margin && Math.hypot(u - p.u, v - p.v) < 0.27 + margin,
        )
      )
        return false
      if (u < 3.06 + margin && westBeds.some((z) => Math.abs(v - z) < 2.25 + margin)) return false
    } else {
      if (g.id === 'south_gate') {
        if(blocksSouth(x-g.x,v,margin))return false
        continue
      }
      if (Math.abs(u-7.87)<1.25+margin&&Math.abs(v)<1.75+margin)return false
    }
    if (
      u > fenceStart(g) - 0.4 - margin &&
      u < fenceStart(g) + 60.15 + margin &&
      Math.abs(v - 0.7) < 0.48 + margin
    )
      return false
  }
  const dx = x - gymSouth.x,
    dz = z - gymSouth.z
  if (Math.abs(dx) < 36 + margin && Math.abs(dz) < 19 + margin) {
    const v = dx * gymSouth.nx + dz * gymSouth.nz,
      u = Math.abs(dx * gymSouth.nz - dz * gymSouth.nx)
    if (v >= -margin && v < gymPorch.depth + gymPorch.run + margin) {
      if (v < gymPorch.depth + margin && u < gymSouth.w / 2 + margin) return false
      if (Math.abs(u - gymPorch.stairX) < gymPorch.width / 2 + margin) return false
      if (u < 6.73 + margin && Math.abs(v - 13.94) < 2.25 + margin) return false
    }
  }
  if ((x - axisPlinth.x) ** 2 + (z - axisPlinth.z) ** 2 < (axisPlinth.radius + margin) ** 2) return false
  for (const e of gymWest) {
    const x0 = x - e.x,
      z0 = z - e.z,
      u = Math.abs(x0 * e.nz - z0 * e.nx),
      v = x0 * e.nx + z0 * e.nz
    if (v >= -margin && v < 2.49 + margin && u < e.w / 2 + margin) return false
  }
  for (const e of gymTerraces) {
    const dx = x - e.x,
      dz = z - e.z
    const v = dx * e.nx + dz * e.nz,
      u = Math.abs(dx * e.nz - dz * e.nx)
    if (v < 0 || v > 12.84 + margin) continue
    if ((u < e.w * 0.5 + margin && v < 4.16 + margin) || u < 6.23 + margin) return false
  }
  for (const step of mingdeSteps) {
    const u = (x - step.x) * step.s,
      v = z - step.z
    if (u >= -step.run - margin && u < 2.79 + margin && Math.abs(v) < step.width / 2 + margin) return false
    if (u > 0.03 - margin && u < 2.72 + margin && v < 0 && v > -4.26 - margin) return false
  }
  const library = byId.library
  const west = library.x - x,
    side = Math.abs(z - library.z)
  if (west > 33.75 - margin && west < libraryPorch.edge + 0.18 + margin) {
    if (side < libraryPorch.width / 2 + libraryPorch.run + margin && side > libraryPorch.width / 2 - margin)
      return false
    if (
      Math.abs(west - libraryPorch.edge + 0.45) < 0.25 + margin &&
      (Math.abs(side - 4.55) < 0.18 + margin || Math.abs(side - 6.51) < 0.18 + margin)
    )
      return false
    if (west < 34.48 + margin && side < 6.75 + margin) return false
  }
  const southZ = z - library.z
  if (southZ > libraryApron.innerZ - margin && southZ < libraryApron.outerR + margin) {
    const u = Math.abs(west)
    if (
      u > southZ * Math.tan(libraryApron.start) - margin &&
      u < southZ * Math.tan(libraryApron.angle) + margin &&
      Math.hypot(u, southZ) < libraryApron.outerR + margin
    )
      return false
  }
  if (west < -33.84 + margin && west > -41.78 - margin && side < 6.17 + margin) return false
  if (
    Math.abs(x - library.x) < 5.87 + margin &&
    z > library.z - 34.81 - margin &&
    z < library.z + libraryApron.bridgeEnd + libraryApron.run + 0.12 + margin
  )
    return false
  if (Math.abs(x - southHall.x) < 8 + margin && Math.abs(z - southHall.z) < 18 + margin) {
    const dx = x - southHall.x,
      dz = z - southHall.z
    const u = Math.abs(dx * Math.cos(southHall.yaw) - dz * Math.sin(southHall.yaw))
    const v = dx * Math.sin(southHall.yaw) + dz * Math.cos(southHall.yaw)
    if (v < -southHall.depth + 0.44 + margin || (u > southHall.half - 0.12 - margin && v < 0.08 + margin))
      return false
  }
  for (const e of entrances) {
    const dx = x - e.x,
      dz = z - e.z
    if (Math.abs(dx) > 54 + margin || Math.abs(dz) > 20 + margin) continue
    const local = dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)
    const u = Math.abs(local)
    const v = dx * Math.sin(e.yaw) + dz * Math.cos(e.yaw)
    if (v < -0.01) continue
    if (e.id === 'beiyuan_canteen') {
      const { stairX: a, run } = northHall
      if (local > a - run - margin && local < a + 0.12 + margin && v > 1.27 - margin && v < 5.4 + margin)
        return false
      if (
        (Math.abs(local - a - 0.28) < 0.12 + margin || Math.abs(local - a - 5.27) < 0.12 + margin) &&
        (Math.abs(v - 1.42) < 0.12 + margin || Math.abs(v - 5.36) < 0.12 + margin)
      )
        return false
      if (local > -50 - margin && local < 42 + margin && v < 0.62 + margin) return false
    }
    if (
      e.id === 'qiuzhen' &&
      v < 1.25 + margin &&
      (u < 12.93 + margin || Math.abs(local - 36) < 9 + margin)
    )
      return false
    if (e.id === 'office_1') {
      if (u < 7.33 + margin && v < .56 + margin) return false
      if (Math.abs(u-7.314) < .1 + margin && v < 3.8 + margin) return false
      continue
    }
    if (e.id === 'office_2' && u < 5.62 + margin && v < 1.19 + margin) return false
    if (
      (e.id === 'shensi' || e.id === 'guangxue') &&
      Math.abs(local * (e.id === 'shensi' ? 1 : -1) - 16.65) < 6.29 + margin &&
      v < 1.89 + margin
    )
      return false
    if (e.id === 'yishu') {
      if (u < artsPorch.w / 2 + 0.08 + margin && v < artsPorch.d + 0.08 + margin) return false
      continue
    }
    if (u < e.width / 2 + margin && v < 0.48 + margin) return false
    if (u < Math.min(e.width, 9) * 0.5 + margin && v < 1.55 + margin) return false
    if (Math.abs(u - e.awningW * 0.446) < 0.16 + margin && Math.abs(v - 2.6) < 0.15 + margin) return false
  }
  if (
    Math.abs(x - flagBase.x) < flagBase.w / 2 + margin &&
    Math.abs(z - flagBase.z) < flagBase.d / 2 + margin
  )
    return false
  if (
    Math.abs(x - stands.x) < stands.depth / 2 + margin &&
    Math.abs(z - stands.z) < stands.length / 2 + margin
  )
    return false
  for (const t of tracks) {
    const u = Math.abs(x - t.x),
      v = Math.abs(z - t.z)
    if (u > t.w * 0.46 - 0.65 - margin && u < t.w * 0.46 + 4 + margin && v < 29 + margin) return false
    if (Math.abs(u - t.w * 0.41) < 0.38 + margin && Math.abs(v - t.d * 0.3) < 0.38 + margin) return false
    if (u < 3.75 + margin && v > t.d * 0.275 - 0.08 - margin && v < t.d * 0.275 + 1.4 + margin) return false
  }
  for (const c of courts) {
    if (Math.abs(x - c.x) > c.w / 2 + margin || Math.abs(z - c.z) > c.d / 2 + margin) continue
    if (
      c.tennis
        ? Math.abs(z - c.z) < 0.08 + margin && Math.abs(x - c.x) < c.w * 0.39 + margin
        : Math.hypot(x - c.x, Math.abs(z - c.z) - c.d * 0.41) < 0.13 + margin
    )
      return false
  }
  return true
}

export function createWalkTest(items: Circle[]) {
  // The same hedge lengths and widths drive the snow mesh and the walk test.
  const beds = new Map<string, typeof hedgePanels>()
  for (const p of hedgePanels) {
    const xSpan = (p.length * Math.abs(p.dx) + p.width * Math.abs(p.dz)) * 0.5 + 0.4
    const zSpan = (p.length * Math.abs(p.dz) + p.width * Math.abs(p.dx)) * 0.5 + 0.4
    for (let i = Math.floor((p.x - xSpan) / 8); i <= Math.floor((p.x + xSpan) / 8); i++)
      for (let j = Math.floor((p.z - zSpan) / 8); j <= Math.floor((p.z + zSpan) / 8); j++) {
        const key = i + ',' + j
        if (!beds.has(key)) beds.set(key, [])
        beds.get(key)!.push(p)
      }
  }
  const cells = new Map<string, Circle[]>()
  for (const o of items) {
    const key = Math.floor(o.x / 8) + ',' + Math.floor(o.z / 8)
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key)!.push(o)
  }
  return (x: number, z: number) => {
    if (!clearGround(x, z)) return false
    const cx = Math.floor(x / 8),
      cz = Math.floor(z / 8)
    if (
      (x - artCircle.x) ** 2 + (z - artCircle.z) ** 2 < (artCircle.r + 0.31) ** 2 ||
      (x - trafficCircle.x) ** 2 + (z - trafficCircle.z) ** 2 < (trafficCircle.r + 0.31) ** 2
    )
      return false
    const panels = beds.get(cx + ',' + cz)
    if (
      panels?.some((p) => {
        const a = x - p.x,
          b = z - p.z
        return (
          Math.abs(a * p.dx + b * p.dz) < p.length * 0.5 + 0.31 &&
          Math.abs(b * p.dx - a * p.dz) < p.width * 0.5 + 0.31
        )
      })
    )
      return false
    for (let i = cx - 1; i <= cx + 1; i++)
      for (let j = cz - 1; j <= cz + 1; j++) {
        const props = cells.get(i + ',' + j)
        if (props?.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < o.radius ** 2)) return false
      }
    return true
  }
}
