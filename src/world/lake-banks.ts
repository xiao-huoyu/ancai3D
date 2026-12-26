import { eastLink, eastY, eastHalf, islandRim, island, waterY } from '../data/minghu'
import { randomSeed } from '../engine/random'
import type { Polygon, XZ } from '../data/geometry'
import { Surface, type Point, type WorldKit } from './kit'
import { leafyCluster } from './sprays'

// The west arm is a low, vegetated shore, not a continuous granite box.
// Use a shared bevel at each shoreline bend. Rise and width are inferred,
// without moving control points of the survey or any specimen tree.
export function marginWidth([x, z]: XZ) {
  if (x >= 3 && x <= 76) return 0
  if (x > 76 && z > 174 && x < 130) return 0
  if (x >= -9 && z >= 223) return 0
  if (x > 77 && x < 87 && z > 152) return 0
  return 2.22 + .58 * Math.sin(x * .558 + z * .082) + .42 * Math.sin(z * .42)
}
export function littoral(k: WorldKit, ring: Polygon, mobile: boolean, isle = false) {
  const r = isle ? islandRim : ring, len = r.length, y = isle ? island.h : 0
  const dir = (i: number, j: number): XZ => {
    const [a, b] = r[i], [x, z] = r[j], l = Math.hypot(x - a, z - b)
    return [(z - b) / l, (a - x) / l]
  }
  const offset = r.map((p, i): XZ => {
    const [a, b] = dir((i + len - 1) % len, i), [c, d] = dir(i, (i + 1) % len)
    const w = isle ? 1.32 + .38 * Math.sin(i * 2.24) : marginWidth(p)
    const scale = w / Math.max(1.14, 1 + a * c + b * d)
    return [(a + c) * scale, (b + d) * scale]
  })
  const rock = randomSeed(isle ? 1953 : 2157)
  for (let i = 0; i < len; i++) {
    const j = (i + 1) % len
    const [x, z] = r[i], [u, v] = r[j], l = Math.hypot(x - u, z - v)
    if (!isle && !marginWidth(r[i]) && !marginWidth(r[j])) continue
    const p = (s: number, w: number, h: number): Point => [x + s * (u - x) + w * (offset[i][0] * (1 - s) + s * offset[j][0]), h,
    z + s * (v - z) + w * (offset[i][1] * (1 - s) + s * offset[j][1])]
    const crown = y + .003, toe = waterY - .18, wet = waterY + .43
    // The bevel falls away just past the last walkable strip. A damp,
    // irregular toe provides a contact line at shallow viewing angles.
    k.quad(p(0, 0, crown), p(1, 0, crown), p(1, .72, wet), p(0, .72, wet), isle ? 0x686744 : 0x847551, Surface.DormantGrass)
    k.quad(p(0, .72, wet), p(1, .72, wet), p(1, 1, toe), p(0, 1, toe), 0x695d48, Surface.QuayStone)
    const count = Math.ceil(l / (mobile ? 1.46 : .73))
    for (let m = 0; m < count; m++) {
      const s = (m + .13 + .74 * rock()) / count, w = .46 + rock() * .53
      const [a, , b] = p(s, w, 0)
      if (!isle && (a > 7 && a < 74 || Math.abs(a - 141) < 2.5 || (b < 191 && a < -51 && Math.abs(b - a - 246) < 3))) continue
      if ((a < -37 && b > 215) || (a > 154 && b > 148) || (isle && a > -36)) {
        const h = waterY + .11 + (1 - w) * .92, size = .26 + .51 * rock()
        const shape = [0x847f69, 0x786a55, 0x918575, 0x756955, 0x827765][Math.floor(rock() * 5)]
        if (!mobile) k.pebble(a, h, b, size * 1.09, size * .64, size * .93, shape)
        else {
          const top: Point = [a + .04, h + size * .65, b + .06]
          const at = (t: number): Point => [a + size * 1.48 * Math.cos(t), h - .29, b + size * 1.12 * Math.sin(t)]
          for (let f = 0; f < 5; f++)k.triangle(at(1.257 * f), at(1.257 * (f + 1)), top, shape)
        }
      }
      if (!mobile && rock() < .65) {
        const [c, , d] = p(s, .38, 0)
        const tone = rock() < .45 ? 0xac9365 : 0x918154
        for (let f = 0; f < 22; f++) {
          const dx = rock() - .5, dz = rock() - .5
          const h = y + (.43 + .48 * rock()) * (wet - y)
          const w = .022 + .016 * rock()
          k.triangle([c + dx, h, d + dz], [c + dx + w, h, d + dz + w * .4], [c + dx * 1.44, h + .32 + .64 * rock(), d + dz * 1.34], tone, Surface.Reed)
        }
      }
    }
    if (isle && !(x < -32 && z < 202 && z > 191)) {
      for (let j = 0; j < (mobile ? 2 : 5); j++) {
        const [x, , z] = p((j + .32) / (mobile ? 2 : 5), .08, 0)
        const bush = 1.13 + .39 * Math.sin(1.26 * i + j * 1.9)
        leafyCluster(k, x, y - .33, z, bush, bush * (.68 + .25 * rock()), i + j * 1.52, j % 2 ? 0xb6b384 : 0x9b9b61, Surface.Leaves, mobile ? 2 : 3)
      }
    }
  }
}

// A thin pedestrian connection behind the east garden, with the small pond
// to its east. Only a low, unadorned edge can be supported by the aerial.
export function easternPath(k: WorldKit) {
  const [[x, z], [u, v]] = eastLink
  const point = (f: number, w: number, h: number): Point => [x + (u - x) * f + w, h, z + (v - z) * f]
  const count = 36
  for (let i = 0; i < count; i++) {
    const a = i / count, b = (i + 1) / count, h = eastY(z + (v - z) * a) + .011, y = eastY(z + (v - z) * b) + .011
    const g = eastHalf
    k.quad(point(a, -g, h), point(a, g, h), point(b, g, y), point(b, -g, y), i % 3 ? 0xaea698 : 0xc5baaa, Surface.LakePaving)
    for (const s of [-1, 1]) {
      k.quad(point(a, s * g, h), point(b, s * g, y), point(b, s * g, waterY - .12), point(a, s * g, waterY - .12), 0x8a7d6e, Surface.QuayStone)
      k.quad(point(a, s * g, h + .009), point(b, s * g, y + .009), point(b, s * (g - .155), y + .009), point(a, s * (g - .155), h + .009), 0x796e5f)
    }
  }
}
