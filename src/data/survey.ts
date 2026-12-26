// Local survey and authoring inputs. Production receives a packed rendering subset.
import campus from '../../data/campus-mvp-data.json' with { type: 'json' }
import osm from '../../data/osm-inside-summary.json' with { type: 'json' }
import { bounds, type Polygon, type XZ } from './geometry'

export const coordinates = campus.meta.coordinate_system
const { origin_wgs84, scale } = coordinates

// Coordinates in located_landmarks are already ENU metres. Only convert raw OSM coordinates.
export function project([lat, lng]: number[]): XZ {
  return [
    (lng - origin_wgs84.lng) * scale.kx_meters_per_deg_lng,
    -(lat - origin_wgs84.lat) * scale.kz_meters_per_deg_lat,
  ]
}
function outline(points: number[][]) {
  const ring = points.map(project)
  if (ring.length > 1 && ring[0][0] === ring.at(-1)![0] && ring[0][1] === ring.at(-1)![1]) ring.pop()
  return ring
}
export const boundary = outline(osm.campus.polygon_latlon)
export const features = osm.inside.map((f) => ({
  id: f.osm,
  tags: f.tags,
  center: project(f.center_latlon),
  path: f.geometry_latlon.map(project),
  ring: outline(f.geometry_latlon),
  hole: f.inner_latlon ? outline(f.inner_latlon) : undefined,
}))
export const roads = features
  .filter((f) => f.tags.highway)
  .map(({ id, path }) => ({
    id,
    path,
    width: ['way/244495986', 'way/968963040', 'way/135586758', 'way/135586756'].includes(id) ? 10 : 6,
  }))
export const lake = features.find((f) => f.tags.natural === 'water')!.ring
export const stadium = features.find((f) => f.tags.leisure === 'stadium')!.ring
export const pitches = features.filter((f) => f.tags.leisure === 'pitch')
export const parking = features.find((f) => f.tags.amenity === 'parking')!.ring
// Evidence is useful for field checks without inventing map pins or merging venues.
const leads: Record<string, string> = {
  南苑报告厅: '活动预告写南苑四楼，待核楼名和楼层索引',
  西广场: '西门内侧有广场，名称与范围待核',
  快递服务中心: '南门有快递驿站报道，待核是否同一处',
}
export const pending = campus.pending_audit.map((p) => ({ ...p, reason: leads[p.name] ?? p.reason }))
export const mapping: Record<string, string> = campus.osm_building_mapping
export type Place = Omit<(typeof campus.located_landmarks)[number], 'aliases'> & {
  aliases: string[]
  title: string
  x: number
  z: number
}

// Choose a visiting order independently of the source file's order.
const order = [
  'south_gate',
  'ceremony_plaza',
  'mingde',
  'minghu',
  'library',
  'shensi',
  'guangxue',
  'boya',
  'bowen',
  'yishu',
  'qiuzhen',
  'duxing',
  'office_1',
  'office_2',
  'nanyuan_dorm',
  'beiyuan_dorm',
  'beiyuan_canteen',
  'nanyuan_canteen',
  'gym',
  'west_stadium',
  'east_stadium',
  'east_basketball',
  'west_tennis',
  'hospital',
  'east_gate',
  'west_gate',
  'qingchun_market',
  'hongde',
  'boxue_plaza',
  'riyue_bridge',
]
export const places: Place[] = campus.located_landmarks
  .map((p) => ({
    ...p,
    name: p.id === 'hospital' ? '校医院' : p.name,
    aliases: p.id === 'south_gate' ? [...p.aliases, '东校区大门', '南大门'] : p.aliases,
    title: p.name.split('（')[0],
    x: p.pos[0],
    z: p.pos[1],
  }))
  .sort((a, b) => (order.indexOf(a.id) + 1 || 999) - (order.indexOf(b.id) + 1 || 999))
export const byId: Record<string, Place> = Object.fromEntries(places.map((p) => [p.id, p]))

export interface Building {
  id: string
  placeId: string
  name: string
  ring: Polygon
  hole?: Polygon
  osm?: string
  height: number
  floors: number
  kind: 'dorm' | 'academic' | 'gym' | 'canteen' | 'library' | 'shop'
  area: ReturnType<typeof bounds>
}

export const mapped: Building[] = features
  .filter((f) => f.tags.building)
  .map(({ id, ring, hole }, i) => {
    const entry = places.find((p) => p.osm_building_idx === i + 1)
    const kind = !entry ? 'dorm' : entry.category === '食堂' ? 'canteen' : 'academic'
    return {
      id: 'osm-' + (i + 1),
      placeId: entry?.id ?? 'beiyuan_dorm',
      name: mapping[i + 1],
      ring,
      hole,
      osm: id,
      height: entry?.size_hint?.[1] ?? (kind === 'dorm' ? 18 : 14),
      floors:
        kind === 'dorm' || entry?.id === 'boya'
          ? 6
          : kind === 'canteen'
            ? entry?.id === 'nanyuan_canteen'
              ? 4
              : 3
            : 5,
      kind,
      area: bounds(ring),
    }
  })
const gym = features.find((f) => f.tags.leisure === 'sports_centre')!
mapped.push({
  id: 'gym',
  placeId: 'gym',
  name: byId.gym.name,
  ring: gym.ring,
  osm: gym.id,
  height: 17,
  floors: 3,
  kind: 'gym',
  area: bounds(gym.ring),
})

export { hedges, type Hedge } from './survey-beds'
export { planCampus } from './survey-props'
