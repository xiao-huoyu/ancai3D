// IDs identify parts of this 3D guide, never a real-world address or an OSM feature.
// Keep the codes when refining a model. Allocate a new code when adding a building.
const codes: Record<string, string> = {
  'osm-1': 'B110', 'osm-23': 'B111', 'osm-24': 'B112', 'osm-25': 'B113',
  gym: 'B201', mingde: 'B202', library: 'B203', shensi: 'B204', guangxue: 'B205',
  bowen: 'B206', qiuzhen: 'B207', duxing: 'B208', office_1: 'B209', office_2: 'B210', hongde: 'B211',
  south_gate: 'G01', west_gate: 'G02', east_gate: 'G03',
}
for (let i = 2; i <= 22; i++) codes['osm-' + i] = 'B' + (310 + i)
for (let i = 1; i <= 6; i++) codes['nanyuan_dorm' + i + '栋'] = 'B' + (410 + i)
for (let i = 0; i < 8; i++) codes['qingchun_market-' + i] = 'B' + (511 + i)

export function projectPart(key: string) {
  if (!Object.hasOwn(codes, key)) throw Error('Missing project part code for ' + key)
  return Object.freeze({ id: 'ancai3D-' + codes[key], projectCredit: 'ancai3D 项目' })
}
export type ProjectPart = ReturnType<typeof projectPart>
export type PartRange = ProjectPart & { start: number; count: number }
