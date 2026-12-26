export type XZ = [number, number]
export type Polygon = XZ[]

export function rectangle(x: number, z: number, width: number, depth: number): Polygon {
  const w = width / 2,
    d = depth / 2
  return [
    [x - w, z - d],
    [x + w, z - d],
    [x + w, z + d],
    [x - w, z + d],
  ]
}

export function bounds(poly: Polygon) {
  const xs = poly.map(([x]) => x),
    zs = poly.map(([, z]) => z)
  const minX = Math.min(...xs),
    maxX = Math.max(...xs)
  const minZ = Math.min(...zs),
    maxZ = Math.max(...zs)
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    x: (minX + maxX) / 2,
    z: (minZ + maxZ) / 2,
    w: maxX - minX,
    d: maxZ - minZ,
  }
}

export function contains(poly: Polygon, x: number, z: number) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i],
      [c, d] = poly[j]
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) inside = !inside
  }
  return inside
}

export function segmentDistance(x: number, z: number, [a, b]: XZ, [c, d]: XZ) {
  const dx = c - a,
    dz = d - b
  const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(x - a - dx * t, z - b - dz * t)
}

export function edgeDistance(poly: Polygon, x: number, z: number, closed = true) {
  let distance = Infinity
  for (let i = closed ? 0 : 1, j = closed ? poly.length - 1 : 0; i < poly.length; j = i++) {
    distance = Math.min(distance, segmentDistance(x, z, poly[j], poly[i]))
  }
  return distance
}

function side(a: XZ, b: XZ, p: XZ) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
}

/** Test both edge crossings and full containment, including concave outlines. */
export function separation(a: Polygon, b: Polygon) {
  if (contains(a, ...b[0]) || contains(b, ...a[0])) return 0
  let distance = Infinity
  for (let i = 0; i < a.length; i++) {
    const p = a[i],
      q = a[(i + 1) % a.length]
    for (let j = 0; j < b.length; j++) {
      const r = b[j],
        s = b[(j + 1) % b.length]
      if (side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0) return 0
      distance = Math.min(distance, segmentDistance(...p, r, s), segmentDistance(...r, p, q))
    }
  }
  return distance
}

/** Work in each wall's own coordinates, even for slanted OSM edges. Local +Z is outside. */
export function edges(path: Polygon, inner = false) {
  const winding =
    Math.sign(
      path.reduce((s, [x, z], i) => {
        const [u, v] = path[(i + 1) % path.length]
        return s + x * v - z * u
      }, 0),
    ) * (inner ? -1 : 1)
  return path
    .map(([x, z], i) => {
      const [u, v] = path[(i + 1) % path.length]
      const w = Math.hypot(u - x, v - z)
      const nx = ((v - z) * winding) / w,
        nz = ((x - u) * winding) / w
      return { x: (x + u) / 2, z: (z + v) / 2, w, yaw: Math.atan2(nx, nz), nx, nz }
    })
    .filter((e) => e.w > 0.35)
}
