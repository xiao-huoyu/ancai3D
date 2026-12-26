import bytes from 'virtual:campus-bytes'
import { bounds } from './geometry'

// Production counterpart of scripts/campus-pack.mjs. No fallback to the survey.
const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
const decoder = new TextDecoder('utf-8', { fatal: true })
let offset = 0
function take(length: number) {
  const start = offset
  offset += length
  if (offset > bytes.length) throw Error('校园数据不完整')
  return start
}
const u8 = () => data.getUint8(take(1))
const u16 = () => data.getUint16(take(2), true)
const u32 = () => data.getUint32(take(4), true)
const mm = () => data.getInt32(take(4), true) / 1000
const metre = () => data.getFloat64(take(8), true)
const string = (length = u16()) => decoder.decode(bytes.subarray(take(length), offset))
const list = <T>(read: () => T) => Array.from({ length: u16() }, () => read())
const point = (): [number, number] => [metre(), metre()]
const shape = () => list(point)

if (string(8) !== 'ancai3D\x01') throw Error('校园数据版本不匹配')
export const places = list(() => {
  const code = string(), id = string(), name = string(), category = string()
  const aliases = list(string)
  const x = mm(), z = mm(), size = list(metre)
  return { code, id, name, title: name, category, aliases, x, z, size_hint: size.length ? size : undefined }
})
export const byId = Object.fromEntries(places.map((p) => [p.id, p]))
const slugs = new Map(places.map((p) => [p.code, p.id]))
export const pending = []
export const boundary = shape(), lake = shape(), stadium = shape(), parking = shape()
export const roads = list(() => ({ path: shape(), width: u8() }))
export const pitches = list(() => ({ ring: shape(), tags: { sport: u8() ? 'tennis' : 'basketball' } }))
export const mapped = list(() => {
  const id = string(), placeId = slugs.get(string()), name = string()
  const ring = shape(), inner = shape()
  if (!placeId) throw Error('楼体编号不匹配')
  return {
    id, placeId, name, ring, hole: inner.length ? inner : undefined,
    height: metre(), floors: u8(), kind: string(), area: bounds(ring),
  }
})
const circle = () => ({ x: metre(), z: metre(), r: metre() })
export const artCircle = circle(), trafficCircle = circle(), islandWell = circle()
export const hedges = list(() => ({ line: shape(), width: metre(), height: metre(), color: u32() }))
const kinds = list(string)
const props = list(() => {
  const kind = kinds[u8()], x = metre(), z = metre(), size = metre(), yaw = metre(), radius = metre()
  const flags = u8()
  return {
    kind, x, z, size, yaw, radius,
    crown: flags & 1 ? metre() : undefined,
    well: flags & 2 ? metre() : undefined,
    elevation: flags & 4 ? metre() : undefined,
    key: flags & 8 ? u16() : undefined,
  }
})
if (offset !== bytes.length) throw Error('校园数据长度不匹配')
export const planCampus = () => props.map((p) => ({ ...p }))
