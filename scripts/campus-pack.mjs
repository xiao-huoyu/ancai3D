import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { createServer, normalizePath } from 'vite'
import { markedAssetJson } from './provenance/pack.mjs'
import { guideDictionary } from './provenance/layout.mjs'

// Run the same projection, placement and replacement rules as the local review
// tools. This server has no listener and never loads the production plugin.
export async function readCampus() {
  const server = await createServer({
    configFile: false,
    cacheDir: 'node_modules/.vite-campus-pack',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
  })
  try {
    const campus = await server.ssrLoadModule('/src/data/campus.ts')
    const planting = await server.ssrLoadModule('/src/data/planting.ts')
    return { ...campus, ...planting }
  } finally {
    await server.close()
  }
}

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
// The tour slug is stable across edits to a name, site or visiting order.
export const placeCode = (id) => 'ancai3D-P' + hash('ancai3D 项目/雪落安财/地点/' + id).slice(0, 8).toUpperCase()

// Fixed binary schema, little endian. Only explicit rendering fields go in.
// Paired reader in src/data/unpack.ts. Bump the header on a schema change.
export function packCampus(c) {
  const parts = [Buffer.from('ancai3D\x01')]
  function number(method, width, value) {
    assert(Number.isFinite(value), 'Invalid rendering value')
    const bytes = Buffer.allocUnsafe(width)
    bytes[method](value)
    parts.push(bytes)
  }
  const u8 = (v) => number('writeUInt8', 1, v)
  const u16 = (v) => number('writeUInt16LE', 2, v)
  const u32 = (v) => number('writeUInt32LE', 4, v)
  const metre = (v) => number('writeDoubleLE', 8, v)
  function string(value) {
    assert.equal(typeof value, 'string')
    const bytes = Buffer.from(value, 'utf8')
    u16(bytes.length)
    parts.push(bytes)
  }
  function list(rows, write) {
    u16(rows.length)
    rows.forEach(write)
  }
  function point([x, z]) {
    metre(x)
    metre(z)
  }
  const shape = (ring) => list(ring, point)
  const codes = new Map(c.places.map(({ id }) => [id, placeCode(id)]))
  assert.equal(new Set(codes.values()).size, c.places.length, 'Duplicate place code')
  list(c.places, (p) => {
    const site = c.siteOf(p)
    string(codes.get(p.id))
    string(p.id)
    string(p.title)
    string(p.category)
    list(p.aliases.filter((a) => !p.title.includes(a)), string)
    // Scene offsets in millimetres. Never ship an unused anchor (e.g. the clinic).
    for (const axis of ['x', 'z']) {
      const mm = Math.round(site[axis] * 1000)
      assert.equal(mm / 1000, site[axis], 'Place needs finer precision: ' + p.id)
      number('writeInt32LE', 4, mm)
    }
    const usesDimensions = site === p && !c.mapped.some((b) => b.placeId === p.id)
    list((usesDimensions && p.size_hint) || [], metre)
  })
  for (const polygon of [c.boundary, c.lake, c.stadium, c.parking]) shape(polygon)
  list(c.roads, ({ path, width }) => {
    shape(path)
    u8(width)
  })
  list(c.pitches, ({ ring, tags }) => {
    shape(ring)
    u8(Number(tags.sport === 'tennis'))
  })
  list(c.mapped, (b) => {
    string(b.id) // Local mesh key, never the OSM object ID.
    string(codes.get(b.placeId))
    string(b.name.split('(')[0])
    shape(b.ring)
    shape(b.hole ?? [])
    metre(b.height)
    u8(b.floors)
    string(b.kind)
  })
  for (const { x, z, r } of [c.artCircle, c.trafficCircle, c.islandWell]) {
    point([x, z])
    metre(r)
  }
  list(c.hedges, ({ line, width, height, color }) => {
    shape(line)
    metre(width)
    metre(height)
    u32(color)
  })
  const props = c.planCampus()
  const kinds = guideDictionary(new Set(props.map((p) => p.kind)))
  list(kinds, string)
  list(props, (p) => {
    u8(kinds.indexOf(p.kind))
    point([p.x, p.z])
    metre(p.size)
    metre(p.yaw)
    metre(p.radius)
    const seed = !p.crown && (p.kind === 'fir' || p.kind === 'pine')
    u8((p.crown ? 1 : 0) | (p.well ? 2 : 0) | (p.elevation ? 4 : 0) | (seed ? 8 : 0))
    if (p.crown) metre(p.crown)
    if (p.well) metre(p.well)
    if (p.elevation) metre(p.elevation)
    if (seed) u16(p.key) // Width variation in props.ts uses this numeric seed.
  })
  return Buffer.concat(parts)
}

const virtual = 'virtual:campus-bytes'
export function campusPack({ inline = false } = {}) {
  let packed
  return {
    name: 'campus-render-data',
    apply: 'build',
    enforce: 'pre',
    resolveId(id) {
      if (id === virtual) return '\0' + virtual
    },
    async load(id) {
      const path = normalizePath(id).split('?')[0]
      if (/\/src\/data\/(field-assets|field-lod|south-models|plume)\.json$/.test(path))
        return markedAssetJson(path)
      if (/\/src\/data\/(survey|planting)\.ts$/.test(path))
        return "export * from './unpack'"
      if (/\/data\/(campus-mvp-data|osm-inside-summary|campus-planting-base)\.json$|\/src\/data\/survey-/.test(path))
        this.error('Private data import in build: ' + path)
      if (id !== '\0' + virtual) return
      packed = packCampus(await readCampus())
      if (inline)
        return 'export default Uint8Array.from(atob("' + packed.toString('base64') + '"), c => c.charCodeAt(0))'
      const fileName = 'assets/campus-' + hash(packed).slice(0, 8) + '.bin'
      this.emitFile({ type: 'asset', fileName, source: packed })
      return `
        const response = await fetch(${JSON.stringify('./' + fileName)})
        if (!response.ok) throw Error('校园数据加载失败')
        export default new Uint8Array(await response.arrayBuffer())
      `
    },
    generateBundle(_options, output) {
      if (!packed) this.error('Missing packed campus data')
      const forbidden = /sourceMappingURL=|geometry_latlon|origin_wgs84|osm_building_mapping|pending_audit|official_map|osm_polygon|32\.907473|117\.4188|way\/\d{6}|北缘蓝标|待核|大疆|快递服务中心|ceremony-inside|south-west-grove/
      for (const file of Object.values(output)) {
        const content = file.type === 'chunk' ? file.code : Buffer.from(file.source).toString()
        const match = content.match(forbidden)
        if (file.fileName.endsWith('.map') || match)
          this.error('Private survey data or source map in ' + file.fileName + ' (' + (match?.[0] ?? '.map') + ')')
      }
      if (forbidden.test(packed.toString())) this.error('Private survey data in campus package')
    },
  }
}
