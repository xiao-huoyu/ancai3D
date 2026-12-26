import mark from '../../src/data/guide-mark.json' with { type: 'json' }

// A ternary, repeating order mark on distribution copies. It identifies a
// guide build, not ownership of the underlying CC0 models. No extras required.
// The start slot can be read after a plain metadata strip. Retopology or
// changing the order of faces/vertices can destroy the signal.
function evidence(packed = false) {
  const used = new Set()
  let matches = 0, samples = 0
  return {
    order(row, least, ascending) {
      const phase = row % mark.starts.length
      const target = Number(mark.starts[phase])
      // A compact record can also carry a second choice without touching
      // triangle winding. Six permutations give short lamps enough samples.
      const bit = (parseInt(mark.mask[phase >> 2], 16) >> (phase & 3)) & 1
      const flip = packed && Number(ascending) !== bit
      used.add(phase)
      samples++
      if (least === target && !flip) matches++
      return { target, flip, rotation: (least + 3 - target) % 3 }
    },
    result() {
      const fraction = samples ? matches / samples : 0
      const detected = (used.size >= 48 && fraction >= .87) || (packed && used.size >= 16 && matches === samples)
      return { samples, phases: used.size, matches, fraction, detected }
    },
  }
}

function check(valid) {
  if (!valid) throw Error('无法识别此模型的网格布局')
}

// Restrict the GLB operation to plain, non-interleaved triangle indices.
// The BIN payload is unchanged apart from *cyclic* rotations of (a,b,c).
// No vertex attribute, weight, morph, animation, joint or face winding changes.
export function inspectGlb(bytes, write = false) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const u32 = off => data.getUint32(off, true)
  check(u32(0) === 0x46546c67 && u32(4) === 2 && u32(8) === data.byteLength && u32(16) === 0x4e4f534a)
  const end = 20 + u32(12)
  check(end + 8 <= data.byteLength && u32(end + 4) === 0x004e4942 && end + 8 + u32(end) <= data.byteLength)
  const obj = JSON.parse(new TextDecoder().decode(bytes.subarray(20, end)))
  const stats = evidence()
  const seen = new Set()
  let total = 0
  for (const mesh of obj.meshes ?? []) for (const prim of mesh.primitives ?? []) {
    if ((prim.mode ?? 4) !== 4 || prim.indices == null || seen.has(prim.indices)) continue
    seen.add(prim.indices)
    const a = obj.accessors[prim.indices], view = obj.bufferViews[a.bufferView]
    const width = { 5121: 1, 5123: 2, 5125: 4 }[a.componentType]
    if (a.sparse || !width || !view || view.buffer !== 0 || view.byteStride || view.extensions || prim.extensions?.KHR_draco_mesh_compression) {
      if (write) check(false)
      continue
    }
    const start = end + 8 + (view.byteOffset ?? 0) + (a.byteOffset ?? 0)
    check(a.type === 'SCALAR' && Number.isSafeInteger(start) && start >= end + 8 && Number.isSafeInteger(a.count)
      && a.count >= 0 && a.count % 3 === 0 && (a.byteOffset ?? 0) + width * a.count <= view.byteLength
      && start + width * a.count <= end + 8 + u32(end))
    total += a.count
    check(total <= 16000000)
    const read = offset => width === 1 ? data.getUint8(offset) : width === 2 ? data.getUint16(offset,true) : u32(offset)
    const put = (offset, value) => width === 1 ? data.setUint8(offset,value)
      : width === 2 ? data.setUint16(offset,value,true) : data.setUint32(offset,value,true)
    for (let i = 0; i < a.count; i += 3) {
      const offset = start + i * width
      const x = read(offset), y = read(offset+width), z = read(offset+2*width)
      if (x === y || x === z || y === z) continue
      const { rotation:r } = stats.order(i / 3, x < y && x < z ? 0 : y < z ? 1 : 2)
      if (!write || !r) continue
      put(offset, r === 1 ? y : z)
      put(offset + width, r === 1 ? z : x)
      put(offset + 2 * width, r === 1 ? x : y)
    }
  }
  return stats.result()
}

// Compact Blender record: little-endian count, XYZ (mm), RGB and surface,
// followed by uint16 indices. The first vertex of a face can drive the tree
// atlas. Permute vertex records in triples instead, remapping every reference.
// Even the ordered stream consumed by the GPU stays byte-for-byte the same.
export function inspectAsset(bytes, write = false) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const n = view.getUint32(0,true), first = 4 + 10*n
  check(n > 0 && n <= 65536 && first < bytes.length && (bytes.length - first) % 6 === 0)
  const stats = evidence(true)
  const remap = write ? Uint16Array.from({ length:n }, (_,i) => i) : null
  const rank = i => view.getUint32(4 + i*10, true)*65536 + view.getUint16(8 + i*10, true)
  const copy = write ? Uint8Array.from(bytes.subarray(0,first)) : null
  for (let i = 0; i + 2 < n; i += 3) {
    const a = rank(i), b = rank(i+1), c = rank(i+2)
    if (a === b || a === c || b === c) continue
    const min = a < b && a < c ? 0 : b < c ? 1 : 2
    const { target, flip, rotation } = stats.order(i / 3, min, min === 0 ? b < c : min === 1 ? c < a : a < b)
    if (!write || (!rotation && !flip)) continue
    for (let j = 0; j < 3; j++) {
      const was = i + (flip ? (min+target-j+3)%3 : (j+rotation)%3)
      remap[was] = i+j
      bytes.set(copy.subarray(4+10*was,14+10*was), 4+10*(i+j))
    }
  }
  for (let offset = first; offset < bytes.length; offset += 2) {
    const old = view.getUint16(offset,true)
    check(old < n)
    if (write) view.setUint16(offset,remap[old],true)
  }
  return stats.result()
}
