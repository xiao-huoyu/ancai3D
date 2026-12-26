import { crossing, quay as q, quayNodes, quayZ, quaySeats, waterOpening, waterY } from '../data/minghu'
import type { Polygon } from '../data/geometry'
import { randomSeed } from '../engine/random'
import { night } from '../data/scenery'
import { Surface as S, type Point, type WorldKit } from './kit'
import { littoral, marginWidth } from './lake-banks'
import { spindle } from './lake-crossing'

const grey = 0x525860, sand = 0xa3a29e, iron = 0x36322d, silver = 0xbfc6cf, cedar = 0x974c43
const outer = (s: number, u: number, offset: number, y: number): Point => [40 + s * u, y, quayZ(u) - offset]
const floor = q.floor
const stepRise = -floor / q.steps
const bottom = waterY - .16

// M1 trees remain on their original pins. The two on the west have a slatted
// seat and squared stone plinth in 0340 f48–126. Keep the planting soil open.
function landing(k: WorldKit) {
  const stone = S.LakePaving, level = .012
  // The photo shows the scored paving right up to the wall. Meet the
  // stepped return at each end and continue the central aisle to the deck.
  for (let s = -1; s <= 1; s += 2) {
    for (let i = 1; i < quayNodes.length; i++) {
      const a = quayNodes[i - 1], b = quayNodes[i]
      const north = (u: number): Point => [40 + s * u, level, 146.49 + .00397 * u * u]
      k.quad(north(a), outer(s, a, q.depth, level), outer(s, b, q.depth, level), north(b), 0xb8b6ac, stone)
    }
    // Landing beyond the top step. Keep clear of the water on both sides.
    const x = 40 + s * q.end, z = quayZ(q.end)
    k.quad([x, level, z], [x, level, z - q.depth - .64], [x + .97 * s, level, z - q.depth - .64], [x + 1.83 * s, level, z - 1.01], 0xaaa598, stone)
  }
  const w = crossing.half
  k.quad([40 - w, level, 146.74], [40 - w, level, 165], [40 + w, level, 165], [40 + w, level, 146.74], 0xb6b3aa, stone)
  for (const [x, z, w] of [[27.6, 157.1, 2.89], [22.4, 155.8, 2.89], [16.7, 154.1, 4.276],
  [52.4, 157.1, 2.334], [57.6, 155.8, 2.334], [63.3, 154.1, 4.276]]) {
    const a = x - w * .5, b = x + w * .5, d = z - w * .5, e = z + w * .5
    k.quad([a, .027, d], [a, .027, e], [b, .027, e], [b, .027, d], 0x787050, S.DormantGrass)
  }
}
function seatRings(k: WorldKit, mobile: boolean) {
  for (const [x, z] of quaySeats) {
    for (let j = 0; j < 4; j++) {
      k.place(x, 0, z, j * Math.PI * .5)
      k.box(-.191, .169, 1.375, 2.773, .351, .364, 0x948e83, 0, 0, 0, S.Granite)
      k.box(-.212, .351, 1.398, 2.772, .059, .404, 0x473a31)
      const count = mobile ? 1 : 5
      for (let i = 0; i < count; i++) {
        k.box(-.222, .402, 1.407 + .463 * ((i + .5) / count - .5), 2.835, .058, .463 / count - .008,
          i % 2 ? 0x9a7260 : 0x976956, 0, 0, 0, S.Deck)
      }
    }
    k.place(x, 0, z)
    k.cylinder(0, .783, 0, .204, .299, 1.398, mobile ? 7 : 14, 0xd4d2c3, 0, 0, 0, S.Bark)
  }
  k.place()
}

// The former surface was a strip of wood at grade. The same samples now
// define a cut in the terrain, a stone wall and a deck below the plaza.
function retaining(k: WorldKit, a: Point, b: Point, side: Point, far: Point) {
  const edge = (p: Point, end: Point, t: number, y: number): Point => [p[0] + (end[0] - p[0]) * t, y, p[2] + (end[2] - p[2]) * t]
  const ledges = [floor - .05, -.467, -.038, .401]
  for (let i = 0; i < 3; i++) {
    const t = i / 3, u = (i + 1) / 3, top = ledges[i + 1]
    const left = (y: number, d = t) => edge(a, side, d, y), right = (y: number, d = t) => edge(b, far, d, y)
    k.quad(left(ledges[i]), right(ledges[i]), right(top - .104), left(top - .104), grey, S.QuayStone)
    k.quad(left(top - .104), right(top - .104), right(top), left(top), sand, S.QuayStone)
    k.quad(left(top), right(top), right(top, u), left(top, u), 0x928f89, S.QuayStone)
  }
  k.quad(edge(a, side, 1, .401), edge(b, far, 1, .401), edge(b, far, 1, -.025), edge(a, side, 1, -.025), grey, S.QuayStone)
}
function wallBench(k: WorldKit, s: number, u: number, mobile: boolean) {
  const [x, y, z] = outer(s, u, q.back - .237, floor)
  const tilt = -Math.atan((quayZ(u + .22) - quayZ(u - .22)) / .44 * s)
  k.place(x, y, z, tilt)
  for (const i of [-1, 1]) k.box(.721 * i, .196, 0, .082, .393, .392, 0x7f7771)
  k.box(0, .354, 0, 1.51, .041, .397, 0x51483e)
  for (let j = -2; j <= 2; j++)k.box(0, .404, j * .079, 1.478, .059, .071, 0x905637, 0, 0, 0, S.Deck)
  // The middle wall face is one tread behind the bench. Sink the
  // fitting into that granite face so it cannot float above the slats.
  const face = -.237 - (q.depth - q.back) / 3 + .032
  k.sphere(-.253, .641, face, .161, .151, .108, 0x888d90)
  k.sphere(-.253, .594, face + .041, .119, .085, .084, night ? 0xb39a6f : 0xafb0a5, night)
  if (!mobile) k.box(-.253, .644, face + .034, .312, .014, .137, 0x4c4f52)
  k.place()
}

function cables(k: WorldKit, s: number, mobile: boolean) {
  const count = 8, start = crossing.half + .14, end = q.first - .124
  for (let j = 0; j <= count; j++) {
    const t = start + (end - start) * j / count
    const [x, y, z] = outer(s, t, .135, floor)
    k.box(x, y + .334, z, .148, .749, .159, 0x503c30)
    k.box(x, y + .72, z, .162, .028, .173, 0x615247)
    if (j === count) break
    for (const h of [.341, .64]) {
      const at = (i: number): Point => outer(s, t + (end - start) * i / count, .135, floor + h - 4 * i * (1 - i) * (h > .5 ? .17 : .213))
      const n = mobile ? 5 : 17
      for (let i = 0; i < n; i++) {
        const a = at(i / n), b = at((i + 1) / n)
        if (mobile) k.quad(a, b, [b[0], b[1] + .024, b[2]], [a[0], a[1] + .024, a[2]], iron)
        else {
          // Alternating flat and edge-on links. Use an open-centred loop for
          // the broadside links so the cable does not read as a solid rail.
          const v = i % 2 === 0 ? .021 : .009, d = i % 2 === 0 ? .006 : .019
          const link = (t: number, dy: number): Point => [
            a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]) + dy * v, a[2] + t * (b[2] - a[2]) + dy * d]
          const loop = [link(-.09, 0), link(.1, 1), link(.9, 1), link(1.09, 0), link(.90, -1), link(.1, -1)]
          for (let f = 0; f < 6; f++)spindle(k, loop[f], loop[(f + 1) % 6], .0068, .0068, iron, 3)
        }
      }
    }
  }
}

// White pipe railing along the descending steps, with five fine horizontal
// runs. The post feet are placed on individual planks, not on an average plane.
function stairRail(k: WorldKit, s: number, mobile: boolean) {
  const run = q.first + q.steps * q.run
  const rail = (a: Point, b: Point, r: number) => {
    if (mobile) k.beam(a, b, r * 1.84, silver)
    else spindle(k, a, b, r, r, silver, 7)
  }
  const nodes = [
    [q.first - .14, floor], [q.first + 1.86 * q.run, floor + 2 * stepRise],
    [q.first + 3.86 * q.run, floor + 4 * stepRise], [run - .14, 0], [q.end, 0]
  ]
  for (let i = 0; i < nodes.length; i++) {
    const [u, y] = nodes[i], p = (h: number) => outer(s, u, .135, y + h)
    const [x, , z] = p(0)
    k.box(x, y + .035, z, .158, .076, .156, 0x656569)
    k.box(x, y + .548, z, .07, 1.088, .07, silver)
    if (!i) continue
    const [v, t] = nodes[i - 1]
    for (let j = 0; j < 6; j++) {
      const height = .163 + .181 * j
      rail(outer(s, v, .135, t + height), p(height), j === 5 ? .041 : .016)
    }
  }
}

function terrace(k: WorldKit, s: number, mobile: boolean) {
  const u0 = crossing.half
  const faceY = (u: number) => floor + stepRise * Math.min(q.steps, Math.max(0, Math.floor((u - q.first) / q.run + .0001) + 1))
  for (let i = 1; i < quayNodes.length; i++) {
    const a = quayNodes[i - 1], c = quayNodes[i], h = faceY(a)
    const p = (d: number, y = h) => outer(s, a, d, y), r = (d: number, y = h) => outer(s, c, d, y)
    // Raised stair nosings and vertical risers meet exactly across the width.
    if (a >= q.first && a < q.first + q.steps * q.run - .001) {
      k.quad(p(0, h - stepRise), p(0), p(q.back), p(q.back, h - stepRise), 0x612e2c, S.Deck)
      const strip = (d: number) => outer(s, a + .051, d, h + .009)
      k.quad(p(0, h + .009), strip(0), strip(q.back), p(q.back, h + .009), 0xa6a6a2)
    }
    k.quad(p(0), p(q.back), r(q.back), r(0), cedar, S.Deck)
    if (a >= q.first && a < q.first + q.run * q.steps - .001) {
      // Aluminium anti-slip strip wrapping the front lip.
      k.quad(p(0, h - .023), p(q.back, h - .023), p(q.back, h + .009), p(0, h + .009), silver)
    }
    k.quad(p(0), r(0), r(0, h - .19), p(0, h - .19), 0x662d29, S.Deck)
    k.quad(p(.118, h - .18), r(.118, h - .18), r(.118, bottom), p(.118, bottom), 0x483937, S.QuayStone)
    if (i % 2 === 0 || a < q.first) {
      const [x, , z] = p(.13)
      k.box(x, (h + bottom) * .5 - .062, z, .168, h - bottom - .128, .183, 0x4e483a)
    }
    // The back wall remains level as the stairs rise, meeting the high
    // landing at its top riser. The opening towards the plaza stays clear.
    retaining(k, p(q.back), r(q.back), p(q.depth), r(q.depth))
    if (a < q.first) {
      const [x, y, z] = p(1.26)
      k.cylinder(x, y + .009, z, .089, .089, .016, mobile ? 6 : 12, 0x4d4a49)
      k.cylinder(x, y + .019, z, .064, .064, .009, mobile ? 6 : 12, night ? 0xdfc994 : 0xa3a6a2, 0, 0, 0, night)
    }
  }
  // End grain of the wall, towards the stairs.
  for (let i = 0; i < 3; i++) {
    const a = outer(s, q.end, q.back + (q.depth - q.back) * i / 3, -.017)
    const b = outer(s, q.end, q.back + (q.depth - q.back) * (i + 1) / 3, -.017)
    const h = [-.467, -.038, .401][i]
    if (h > 0) k.quad(a, b, [b[0], h, b[2]], [a[0], h, a[2]], grey, S.QuayStone)
  }
  const edge = (d: number, y = floor) => outer(s, u0, d, y)
  const end = (d: number, y = floor) => outer(s, u0 + 1.64, d, y)
  // Abutment return beside the lower deck. A dropped wall below the high
  // walk closes the entire cut, including the small triangular corner.
  k.quad(edge(0, bottom), edge(0, .015), edge(q.depth, .015), edge(q.depth, bottom), grey, S.QuayStone)
  retaining(k, end(q.back), end(.13), edge(q.depth), edge(.13))
  for (let i = 0; i < 3; i++) {
    const a = u0 + i * 1.64 / 3, b = a + 1.64 / 3, h = [.401, -.038, -.467][i]
    const e = (u: number, y: number) => outer(s, u, .13, y)
    k.quad(e(a, floor), e(b, floor), e(b, h), e(a, h), grey, S.QuayStone)
  }
  for (const u of [12.04, 17.54, 22.48]) wallBench(k, s, u, mobile)
  const [x, y, z] = outer(s, 24.1, q.back - .003, floor + .247)
  k.sphere(x, y, z, .159, .151, .107, 0x8a8f93)
  k.sphere(x, y - .044, z + .044, .13, .079, .089, night ? 0xe1c28b : 0xa5a6a4, night)
  k.box(x, y, z + .041, .318, .018, .155, 0x4b5054, 0, .298 * s)
  cables(k, s, mobile)
  stairRail(k, s, mobile)
}

function reeds(k: WorldKit, mobile: boolean) {
  const rnd = randomSeed(341)
  for (let i = 0; i < 82; i++) {
    const near = i < 60, t = rnd()
    const x = near ? 5.2 + t * 8.4 : 67 + t * 4.62
    const z = (near ? 164.3 + 3.88 * t : 168.45 + .55 * t) + rnd() * (near ? 2.65 : 1.63)
    const h = .47 + .81 * rnd(), shade = rnd() > .5 ? 0x695037 : 0x88714e
    const count = mobile ? 5 : 39
    const r = randomSeed(3431 + i)
    for (let j = 0; j < count; j++) {
      const a = r() - .5, b = r() - .5, y = waterY - .07, height = h * (.45 + .7 * r())
      const base: Point = [x + a * .47, y, z + b * .41]
      const top: Point = [x + a * .97 + .1, y + height, z + b * .81]
      const w = (mobile ? .047 : .017) * (.53 + .82 * r())
      const right: Point = [base[0] + w, y, base[2] + w * b * 2]
      const mid: Point = [base[0] + a * .2, y + .62 * height, base[2] + b * .19]
      if (mobile) k.triangle(base, right, top, shade, S.Reed)
      else {
        const p: Point = [mid[0] + .012, mid[1], mid[2] + .005]
        k.quad(base, right, p, mid, shade, S.Reed)
        k.triangle(mid, p, top, shade, S.Reed)
        if (r() < .21) spindle(k, [top[0] - .027, top[1] - .08, top[2] - .011], top, .021, .011, 0xa48662, 3)
      }
    }
  }
}

export function banks(k: WorldKit, ring: Polygon, mobile: boolean) {
  k.place()
  const opening = waterOpening(ring)
  littoral(k, opening, mobile)
  for (let i = 0; i < opening.length; i++) {
    const [x, z] = opening[i], [a, b] = opening[(i + 1) % opening.length]
    const u = (x + a) / 2, v = (z + b) / 2
    const inner = u >= 10 && u <= 70 && v > 157 && v < 174
    if (inner && u > 10 && u < 70 && Math.abs(u - 40) > 7.901 && (x === a || v > 160)) continue
    const shore = (h: number, t: number): Point => [x + t * (a - x), h, z + t * (b - z)]
    k.quad(shore(bottom, 0), shore(bottom, 1), shore(.012, 1), shore(.012, 0), 0x867e6e, S.QuayStone)
    if (marginWidth([x, z]) || marginWidth([a, b]) || inner || (u > 28 && u < 53 && v > 215 && v < 230) || (u < -48 && u > -67 && v > 178 && v < 201)) continue
    const angle = -Math.atan2(b - z, a - x)
    k.box(u, .042, v, Math.hypot(a - x, b - z) + .034, .116, .339, 0xadaba2, 0, angle, 0, S.QuayStone)
  }
  // Close the south abutment below the gap in the continuous bank curb.
  k.box(40, -.068, 226.5, 15.8, .24, .39, 0x8f8c84)
  k.box(40, -.084, 171.68, 15.8, .26, .43, 0x8f8c84)
  landing(k)
  seatRings(k, mobile)
  reeds(k, mobile)
  for (const s of [-1, 1]) terrace(k, s, mobile)
}
