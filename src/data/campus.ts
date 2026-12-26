import { edges, bounds, rectangle, separation, type Polygon, type XZ } from './geometry'
import { projectPart } from './authorship'
import { artsHall } from './arts'
import { places, byId, mapped, stadium, lake, type Place, type Building } from './survey'
export * from './survey'

// Keep both raw anchors for audit. The hospital is a service in Office 2 per
// BB2026SQCGZ335 (2026-12-02), not an extra building in the gap next door.
// No surveyed entrance has been provided.
export const siteOf = (place: Place) => (place.id === 'hospital' ? byId.office_2 : place)

export const gates = places
  .filter((p) => p.category === '校门')
  .map((p) => ({
    ...p,
    credit: projectPart(p.id),
    angle: p.id === 'south_gate' ? 0 : p.id === 'west_gate' ? -Math.PI / 2 : Math.PI / 2,
    width: p.id === 'south_gate' ? p.size_hint![0] : p.size_hint![2],
    height: p.size_hint![1],
  }))
export const south = byId.south_gate
// Ordinary arrival and reset. The guided route has its own south-gate start.
export const startPlace = byId.west_gate
export type Gate = (typeof gates)[number]
export function gateWorld(g: Gate, u: number, v: number): XZ {
  return [
    g.x + u * Math.cos(g.angle) + v * Math.sin(g.angle),
    g.z + v * Math.cos(g.angle) - u * Math.sin(g.angle),
  ]
}
export const westArc = (u: number) => 1.53 * (u / 12) ** 2 - 0.96
export const wingArc = (u: number) => westArc(u) + 2.72
export const westStep = 2.83
export const westBeds = [-29.8, -42.8, -56.7, -71.3, -86.5]
// Local, approximate measurements share one definition with the walking model.
export const westLodge = { u: 28.35, v: -0.7, w: 7.25, d: 6.4 }
export const westRow = [-6.29, -3.12, 0, 3.12, 6.29].map((u, i) => ({
  u,
  v: -11.6,
  radius: [1.12, 1.07, 1.15, 1.09, 1.13][i],
}))
export const westLamps = [-1, 1].flatMap((side) =>
  [17.3, 39.2, 59.5, 97.5, 115, 134, 167.4, 193, 218.6, 244.2, 269.8, 295.4].map((v, i) => ({
    s: side,
    u: side * (i < 6 ? 15.24 : 22.69),
    v: -v,
  })),
)
export const porticoXs = [11.39, 14.09, 16.79]
export const porticoZs = [-4.6, -1.37, 1.86, 5.09]
export const screenHalf = 12.6

// Independent layouts for the three gates. All coordinates are local to their
// ENU pin, in metres. Side lanes remain open where the masonry ends.
export const pillars = gates.flatMap((g) => {
  type Part = 'arc' | 'wing' | 'frame' | 'booth'
  const place = (u: number, v: number, part: Part, radius: number) => ({
    g,
    u,
    v,
    part,
    radius,
    point: gateWorld(g, u, v),
  })
  const result: ReturnType<typeof place>[] = []
  for (const s of [-1, 1]) {
    if (g.id === 'west_gate') {
      for (let i = 0; i < 4; i++) {
        const u = s * (i + 0.5) * westStep
        result.push(place(u, westArc(u), 'arc', 0.43))
      }
      for (const u of [8.25, 12.46]) result.push(place(s * u, wingArc(u), 'wing', 0.37))
      for (const dz of [-1.94, 1.94]) result.push(place(s * 20.67, 0.7 + dz, 'booth', 0.33))
      for (const u of porticoXs) for (const v of porticoZs) result.push(place(s * u, v, 'frame', 0.34))
    } else {
      for (const v of [-1.64, 1.64])
        result.push(place(s * (g.id === 'south_gate' ? 17.02 : 8.8), v, 'booth', 0.29))
    }
  }
  return result
})
export function fenceStart(g: Gate) {
  return g.id === 'west_gate' ? 31.94 : g.id === 'south_gate' ? 30.06 : 9.64
}

const gym = mapped.find((b) => b.id === 'gym')!

function procedural(p: Place, ring: Polygon, kind: Building['kind'], floors: number, suffix = ''): Building {
  return {
    id: p.id + suffix,
    placeId: p.id,
    name: p.title + suffix,
    ring,
    kind,
    floors,
    height: p.size_hint![1],
    area: bounds(ring),
  }
}
function generate(p: Place): Building[] {
  if (
    siteOf(p) !== p ||
    mapped.some((b) => b.placeId === p.id) ||
    !p.size_hint ||
    ['景观广场', '体育', '校门'].includes(p.category)
  )
    return []
  const [w, , d] = p.size_hint
  if (p.id === 'nanyuan_dorm') {
    return Array.from({ length: 6 }, (_, i) =>
      procedural(
        p,
        rectangle(p.x + (i % 2 ? 1 : -1) * w * 0.27, p.z + (Math.floor(i / 2) - 1) * d * 0.38, w * 0.39, 15),
        'dorm',
        6,
        String(i + 1) + '栋',
      ),
    )
  }
  if (p.id === 'qingchun_market') {
    return Array.from({ length: 8 }, (_, i) =>
      procedural(
        p,
        rectangle(p.x + (i % 2 ? 1 : -1) * w * 0.34, p.z + (Math.floor(i / 2) - 1.5) * d * 0.24, 10, 31),
        'shop',
        1,
        '',
      ),
    ).map((b, i) => ({ ...b, id: b.id + '-' + i }))
  }
  if (p.id === 'hongde') {
    // P on the campus board. The west and east bars and two links enclose
    // a stepped court. Coordinates are relative estimates, not GPS fixes.
    const body = procedural(p, rectangle(p.x, p.z, w, d), 'academic', 5)
    const court: Polygon = [
      [-8,-25],[8,-25],[8,-9],[14,-9],[14,9],[8,9],[8,25],[-8,25],[-8,9],[-14,9],[-14,-9],[-8,-9],
    ]
    body.hole = court.map(([x,z]) => [p.x+x, p.z+z])
    return [body]
  }
  if (p.id === 'mingde') {
    // Stepped wings around the north and south entrances. Only the procedural
    // footprint changes, inside the original 90 × 34 m hint.
    const half: Polygon = [
      [0, -2.7],
      [5.8, -2.7],
      [5.8, 1],
      [7.2, 1],
      [7.2, -2],
      [19.88, -2],
      [19.88, 3],
      [22.62, 3],
      [22.62, -17],
      [45, -17],
      [45, 17],
      [22.62, 17],
      [22.62, 13],
      [19.88, 13],
      [19.88, 17],
      [7.2, 17],
      [7.2, 14],
      [5.8, 14],
      [5.8, 17],
      [0, 17],
    ]
    const ring = half.concat(
      half
        .slice(1, -1)
        .reverse()
        .map(([u, v]): XZ => [-u, v]),
    )
    return [
      procedural(
        p,
        ring.map(([u, v]) => [u + p.x, v + p.z]),
        'academic',
        7,
      ),
    ]
  }
  if (['duxing', 'guangxue', 'shensi'].includes(p.id)) {
    const recessed: Polygon = [
      [-27, -18],
      [27, -18],
      [27, 18],
      [-27, 18],
      [-27, 6.7],
      [-23.5, 6.7],
      [-23.5, -6.7],
      [-27, -6.7],
    ]
    const ring: Polygon =
      p.id === 'duxing' ? recessed.map(([u, v]) => [p.x + u, p.z + v]) : rectangle(p.x, p.z, w, d)
    const teaching = procedural(p, ring, 'academic', p.id === 'duxing' ? 5 : 6)
    teaching.hole = rectangle(p.x + (p.id === 'duxing' ? 0 : 2.2), p.z, p.id === 'duxing' ? 30 : 33, 14)
    return [teaching]
  }
  if (p.id === 'office_1' || p.id === 'qiuzhen') {
    // The notch in the north face of Qiuzhen and the forecourt of Office 1
    // are open to pedestrians. Share these outlines with picking and shadows.
    const ring: Polygon =
      p.id === 'office_1'
        ? [
            [-23, -17],
            [23, -17],
            [23, -7],
            [-9, -7],
            [-9, 7],
            [23, 7],
            [23, 17],
            [-16, 17],
            [-16, 16.72],
            ...Array.from({length: 13}, (_,i) => {
              const t = (12-i)*Math.PI/24
              return [-16-7*Math.cos(t), 10.051+6.657*Math.sin(t)] as XZ
            }),
          ]
        : [
            [-34, -28],
            [-9, -28],
            [-9, -13],
            [2, -13],
            [2, -28],
            [34, -28],
            [34, 28],
            [-5, 28],
            [-5, 18],
            [-9, 18],
            [-9, 28],
            [-34, 28],
          ]
    return [
      procedural(
        p,
        ring.map(([u, v]) => [u + p.x, v + p.z]),
        'academic',
        p.id === 'office_1' ? 4 : 5,
      ),
    ]
  }
  return [
    procedural(
      p,
      rectangle(p.x, p.z, w, d),
      p.id === 'library' ? 'library' : 'academic',
      p.id === 'library' ? 8 : p.id === 'bowen' ? 6 : 5,
    ),
  ]
}
export const buildings = [...mapped, ...places.flatMap(generate)].map((b) => ({
  ...b,
  credit: projectPart(b.id),
}))
export const gymSouth = edges(gym.ring).find((e) => e.nz > 0.92 && e.w > 60)!
export const gymPorch = { depth: 6.5, rise: 4.14, run: 9.68, stairX: 13.94, width: 12.18 }
export const libraryPorch = { edge: 38.54, rise: 3.64, width: 13.5, run: 7.52, depth: 4.6 }
// South-facing grass shoulders on the library platform. The same radii
// bound plantings, shadows and walking clearance.
export const libraryApron = {
  innerZ: 29.35,
  outerR: 46.89,
  angle: 0.79,
  start: 0.247,
  bridgeEnd: 33.36,
  run: 8.14,
}
export const axisPlinth = { x: -115, z: byId.library.z, radius: 4.25 }
export const gymWest = edges(gym.ring).filter((e) => e.nx < -0.92 && e.w > 39)
export const gymTerraces = edges(gym.ring).filter((e) => e.nx > 0.92 && e.w > 39)
// Choose the actual south-facing wall, even on the skewed and stepped OSM footprints.
// Rendering and the walking collision test share this same local portico frame.
export function portico(b: Building) {
  const { area: a, ring } = b
  const width = Math.min(a.w * 0.7, 11)
  const fixed = (x: number, z: number, yaw: number) => ({ x, z, yaw, width, awningW: 10.5 })
  if (b.id === 'hongde') return fixed(a.maxX, a.z + 19, Math.PI / 2)
  if (b.id === 'office_1') return fixed(a.x, a.minZ, Math.PI)
  if (b.id === 'qiuzhen') return fixed(a.x + 14.5, a.minZ, Math.PI)
  if (b.id === 'duxing') return fixed(a.minX + 3.5, a.z, -Math.PI / 2)
  if (b.id === 'guangxue') return fixed(a.x, a.minZ, Math.PI)
  // The glass hall stands back between two towers (photo 0351).
  if (b.placeId === 'yishu') return fixed(artsHall.x, artsHall.z, 0)
  if (b.placeId === 'nanyuan_canteen') {
    const edge = edges(ring).find((e) => e.nx < -0.95 && e.w > 30)!
    return fixed(edge.x, edge.z, edge.yaw)
  }
  let x = a.x,
    z = a.maxZ,
    yaw = 0,
    score = Infinity
  for (const [i, [u, v]] of ring.entries()) {
    const [s, t] = ring[(i + 1) % ring.length]
    const dx = s - u,
      dz = t - v
    if (Math.abs(dx) < width || Math.abs(dz) > Math.abs(dx) * 0.55) continue
    const midX = Math.max(Math.min(u, s) + width / 2, Math.min(a.x, Math.max(u, s) - width / 2))
    const midZ = v + ((midX - u) * dz) / dx
    const candidate = Math.abs(midX - a.x) + (a.maxZ - midZ) * 1.75
    if (candidate >= score) continue
    x = midX
    z = midZ
    yaw = -Math.atan(dz / dx)
    score = candidate
  }
  return { x, z, yaw, width, awningW: Math.min(width + 1.4, 10.5) }
}
export const entrances = buildings
  .filter(
    (b) =>
      b.kind !== 'shop' &&
      b.kind !== 'gym' &&
      b.id !== 'hongde' &&
      b.id !== 'mingde' &&
      b.id !== 'library' &&
      b.placeId !== 'nanyuan_canteen',
  )
  .map((b) => ({ ...portico(b), id: b.placeId }))
const east = byId.east_stadium
export const tracks = [
  bounds(stadium),
  { x: east.x, z: east.z, w: east.size_hint![0], d: east.size_hint![2] },
]
// At the south corners of Mingde the exterior stairs run across the
// frontage, from a landing next to the wing towards the central entrance.
export const mingdeSteps = [-1, 1].map((s) => ({
  s,
  x: byId.mingde.x + s * 22.5,
  z: byId.mingde.z + 21.26,
  run: 5.32,
  width: 2.39,
  rise: 2.12,
}))
export const flagBase = { x: byId.ceremony_plaza.x, z: 380, w: 9.2, d: 6.4 }
export const stands = { x: tracks[0].x - tracks[0].w * 0.46, z: tracks[0].z, length: 98, depth: 9.36 }
export const lakeAudit = buildings.map((b) => ({ id: b.id, metres: separation(b.ring, lake) }))
for (const { id, metres } of lakeAudit) {
  if (metres < (id === 'duxing' ? 12 : 0.01)) throw Error(id + ' 与明湖间距不足，请核对源数据')
}

export interface Pose {
  x: number
  z: number
  yaw: number
  pitch: number
}
// Viewpoints are offsets to stand outside the building, never adjustments to the survey points.
const viewpoints: Record<string, [number, number, number?]> = {
  south_gate: [0, 21, 0.053],
  west_gate: [-24, 18.75, .094],
  boxue_plaza: [-13, 0, .117],
  riyue_bridge: [0, 7.5, .046],
  east_gate: [21, 0, 0.107],
  ceremony_plaza: [0, 46, 0.044],
  mingde: [0, 65, 0.17],
  minghu: [4.1, 49.9, 0.023],
  library: [0, 83, 0.22],
  guangxue: [0, -63, 0.176],
  shensi: [0, 60, 0.18],
  bowen: [0, 61, 0.187],
  beiyuan_dorm: [-38, 70, 0.18],
  nanyuan_dorm: [-19, 73, 0.184],
  west_stadium: [0, 92, 0.025],
  east_stadium: [0, 76, 0.03],
  east_basketball: [0, 88, 0.02],
  west_tennis: [0, 34, 0.03],
  gym: [4.6, 115, 0.187],
  nanyuan_canteen: [-85, -23, 0.117],
  beiyuan_canteen: [-17, 102, 0.119],
  boya: [0, 76, 0.183],
  yishu: [0, 71, 0.18],
  qiuzhen: [7, -68, 0.19],
  hongde: [73, -27, 0.2],
  duxing: [-60, 35, 0.155],
  office_1: [1.62, -52, 0.192],
  office_2: [0, 45, 0.228],
  hospital: [-4.5, 30, 0.121],
  qingchun_market: [0, 37, 0.045],
}
export function viewpoint(p: Place, portrait = false): Pose {
  const [dx, dz, pitch = 0.18] = viewpoints[p.id] ?? [0, (p.size_hint?.[2] || 20) / 2 + 33]
  // The market blocks the longer portrait offset used at the other gates.
  // Align with the open lane between the south wing and the gatehouse.
  if (p.id === 'west_gate') {
    const u = portrait ? 24.7 : dz
    return { x: p.x + dx, z: p.z + u, yaw: Math.atan2(-dx, u - 18.74), pitch }
  }
  const k = portrait && p.category === '校门' ? 1.48 : 1
  const site = siteOf(p)
  const aim = p.id === 'nanyuan_dorm' ? -24 : p.id === 'beiyuan_dorm' ? -34 : 0
  return {
    x: site.x + dx * k,
    z: site.z + dz * k,
    yaw:
      p.id === 'minghu'
        ? 0
        : Math.atan2(aim - dx, p.id === 'hospital' ? dz - 15 : p.id === 'gym' ? dz - 61 : dz),
    pitch: pitch / k,
  }
}
