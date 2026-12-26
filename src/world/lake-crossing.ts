import { bridgeStops, bridgeY, crossing as b, planters, waterY } from '../data/minghu'
import { night } from '../data/scenery'
import { randomSeed } from '../engine/random'
import { Surface, type Point, type WorldKit } from './kit'

// A closed cross-section between arbitrary endpoints. End faces are buried
// in the next branch / post, so they need no triangles.
export function spindle(k: WorldKit, a: Point, c: Point, r: number, t: number, tint: number, sides = 5) {
  const x = c[0] - a[0], y = c[1] - a[1], z = c[2] - a[2]
  const d = Math.hypot(x, y, z), l = Math.hypot(x, z)
  const u = l > 1e-5 ? z / l : 1, v = l > 1e-5 ? -x / l : 0
  function at(p: Point, radius: number, j: number): Point {
    const angle = (Math.PI * 2 * j) / sides, i = Math.cos(angle) * radius, h = Math.sin(angle) * radius / d
    return [p[0] + u * i + v * y * h, p[1] + (z * u - x * v) * h, p[2] + v * i - u * y * h]
  }
  for (let j = 0; j < sides; j++) k.quad(at(a, r, j), at(a, r, j + 1), at(c, t, j + 1), at(c, t, j), tint)
}

// 0344: low coping and staked, pollarded stems along both edges of the
// centre aisle. No cutout photographs, no flowering summer planters.
function pollard(k: WorldKit, x: number, z: number, seed: number, mobile: boolean) {
  const rand = randomSeed(Math.imul(seed, 0x458e87)), y = bridgeY(z) + .122
  const h = .48 + .32 * rand(), bend = (rand() - .5) * .442, lean = (rand() - .5) * .35
  const foot: Point = [x, y, z], elbow: Point = [x + .24 * bend, y + h * .64, z + lean * .23]
  const crown: Point = [x + bend, y + h, z + lean]
  const wood = seed % 3 ? 0x473a30 : 0x594635
  spindle(k, foot, elbow, .069, .047, wood, mobile ? 3 : 6)
  spindle(k, elbow, crown, .049, .059, wood, mobile ? 3 : 6)
  // Leaning props tied below the fork. A fork often runs along, not across,
  // the verge. Each cut end has its own position and diameter.
  const stake: Point = [x + .094, y - .024, z - .248]
  spindle(k, stake, [elbow[0] + .048, elbow[1] + .134, elbow[2] + .054], .017, .014, 0xae8b59, mobile ? 3 : 5)
  if (!mobile) {
    spindle(k, [x - .075, y, z + .215], [elbow[0] - .045, elbow[1] + .066, elbow[2] - .022], .014, .014, 0xa49071)
    k.cylinder(elbow[0], elbow[1], elbow[2], .087, .086, .06, 7, seed % 2 ? 0x6e8086 : 0x4c5955)
    k.pebble(crown[0], crown[1], crown[2], .092, .084, .098, wood)
  }
  const count = 3 + Math.floor(rand() * 3), tilt = (rand() - .5) * .46, start = rand() * 3.142
  for (let i = 0; i < count; i++) {
    const angle = start + rand() * .93 + i * 2 * Math.PI / count
    const dx = tilt + (.25 + .226 * rand()) * Math.cos(angle), dz = (.27 + .45 * rand()) * Math.sin(angle)
    const joint: Point = [crown[0] + dx * .48, y + h + .065 + .13 * rand(), crown[2] + dz * .49]
    const tip: Point = [crown[0] + dx, y + h + .21 + .29 * rand(), crown[2] + dz]
    const side: Point = [joint[0] - .169 * Math.sin(angle), joint[1] + .091 + rand() * .182, joint[2] + .14 * Math.cos(angle)]
    if (mobile) {
      spindle(k, crown, tip, .041, .009, wood, 3)
      k.triangle(crown, side, [crown[0] + .046, crown[1] - .04, crown[2]], wood)
      continue
    }
    spindle(k, crown, joint, .042, .027, wood)
    spindle(k, joint, tip, .028, .012, wood, 4)
    spindle(k, joint, side, .021, .008, 0x524334, 4)
    const thin = randomSeed(seed * 561 + i * 7)
    for (let j = 0; j < 8; j++) {
      const base = j % 3 === 0 ? side : j % 3 === 1 ? joint : tip
      const bud: Point = [base[0] + thin() * .26 - .13, base[1] + .018 + thin() * .154, base[2] + .31 * thin() - .16]
      spindle(k, base, bud, .011, .0045, wood, 3)
      if (thin() < .36) k.pebble(bud[0], bud[1], bud[2], .021, .018, .029, 0x704533)
    }
  }
}

const rail = 0xc2c6c7, iron = 0x8b969e, ledge = 0x928e84
function railing(k: WorldKit, s: number, mobile: boolean) {
  const x = s * (b.half - .17), a = 166.15, end = 232.36
  const point = (z: number, h: number, dx = 0): Point => [x + dx * s, bridgeY(z) + h, z]
  const span = (from: number, to: number, h: number, size: number, c: number, dx = 0) => {
    if (mobile) k.beam(point(from, h, dx), point(to, h, dx), size * 1.86, c)
    else spindle(k, point(from, h, dx), point(to, h, dx), size, size, c, 8)
  }
  const panels = 32
  for (let j = 0; j <= panels; j++) {
    const z = a + (end - a) * j / panels, y = bridgeY(z)
    k.box(x, y + .5, z, .102, .974, .109, 0xabb4bc)
    if (!mobile) {
      k.box(x, y + .09, z, .139, .145, .159, iron)
      k.box(x, y + .973, z, .133, .076, .133, rail)
    }
    // Sloping neck supports the raised, outboard round handrail.
    k.beam(point(z, .936), point(z + .16, 1.147, .057), .072, rail, .081)
    if (j === panels) break
    const q = a + (end - a) * (j + 1) / panels
    if (j % 4 === 0) {
      const stop = a + (end - a) * (j + 4) / panels
      span(z, stop, .148, .041, iron)
      span(z, stop, .952, .042, rail)
      span(z + .148, stop + .148, 1.152, .047, 0xd4d4d0, .057)
    }
    for (let i = 1; i < 14; i++) {
      const v = z + (q - z) * i / 14
      if (mobile) {
        // The mobile guard retains every picket. Crossed faces give the
        // narrow bars a silhouette at oblique angles as well as broadside.
        const r = .017
        k.quad(point(v - r, .15), point(v + r, .15), point(v + r, .95), point(v - r, .95), rail)
        k.quad(point(v, .15, -r), point(v, .15, r), point(v, .95, r), point(v, .95, -r), iron)
      } else k.box(x, bridgeY(v) + .55, v, .029, .802, .032, i % 4 === 0 ? 0xaab5bc : rail)
    }
  }
}

// Viewed at 0341 f35–87, the fascia stands on a long stem. Three shallow
// openings are visible just above the water, beneath two horizontal runs.
function substructure(k: WorldKit, s: number, mobile: boolean) {
  const x = s * 7.48
  const lip = (a: number, c: number, top: number, bottom: number, dx: number, color: number) => {
    k.quad([x + dx * s, top, a], [x + dx * s, top, c], [x + dx * s, bottom, c], [x + dx * s, bottom, a], color, Surface.QuayStone)
  }
  const soffit = -.55, bottom = waterY - .16
  const center = [191, 199.5, 208], half = 2.57
  let last = 171
  for (const m of center) {
    lip(last, m - half, soffit, bottom, 0, 0xb8ad99)
    last = m + half
    const n = mobile ? 8 : 16
    for (let j = 0; j < n; j++) {
      const l = 2 * j / n - 1, r = 2 * (j + 1) / n - 1, a = m + l * half, c = m + r * half
      const crown = (u: number) => waterY - .065 + .655 * (1 - u * u)
      const h = crown(l), y = crown(r)
      k.quad([x, soffit, a], [x, soffit, c], [x, y, c], [x, h, a], 0xb8ad99, Surface.QuayStone)
      k.quad([x, h, a], [x, y, c], [0, y, c], [0, h, a], 0x443b33)
      if (!mobile) k.quad([x + s * .013, h, a], [x + s * .013, y, c], [x + s * .013, y + .075, c], [x + s * .013, h + .075, a], 0x968470)
    }
  }
  lip(last, 227.2, soffit, bottom, 0, 0xb8ad99)
  k.box(x, -.495, 199.1, .48, .176, 56.2, 0x7f7769, 0, 0, 0, Surface.QuayStone)
  for (const y of [-.753, -.61]) k.box(x + s * .097, y, 199.1, .09, .062, 56.2, 0x5f4934)
  for (let i = 0; i < 30; i++) {
    const z = 171.4 + i * 1.89
    k.box(x - s * .076, -.286, z, .28, .319, .193, 0x997f66)
    if (!mobile) k.box(x + s * .149, -.68, z, .066, .265, .035, 0x4e4a42)
  }
  // Side-mounted lamps are independent piers. The dark grid and cap stay
  // opaque at night. Only the four cream panes glow.
  for (let j = 0; j < 6; j++) {
    const u = 11.25 * s, z = 177 + 8.8 * j
    k.box(u, waterY + .025, z, .846, .365, .846, 0x736e5c, 0, 0, 0, Surface.QuayStone)
    k.box(u, -.64, z, .366, 1.51, .366, 0x4c5c69)
    k.box(u, 1.43, z, .362, 2.75, .362, night ? 0xeec787 : 0xe7dbb9, 0, 0, 0, night)
    for (const h of [.077, .733, 1.409, 2.085, 2.79])
      k.box(u, h, z, .402, .04, .408, 0x525554)
    for (const i of [-1, 1]) for (const v of [-1, 1]) {
      if (!mobile) k.box(u + .18 * i, 1.42, z + .18 * v, .024, 2.717, .024, 0x3b474e)
      else k.quad([u + .159 * i, .075, z + .183 * v], [u + .183 * i, .075, z + .159 * v], [u + .183 * i, 2.81, z + .159 * v], [u + .159 * i, 2.81, z + .183 * v], 0x3d4548)
    }
    k.box(u, 2.889, z, .411, .199, .415, 0x475562)
    if (!mobile) k.box(u, 2.999, z, .449, .03, .449, 0x849198)
  }
}

function verges(k: WorldKit, s: number, mobile: boolean) {
  const x = s * b.divider
  const slab = (l: number, r: number, z: number, q: number, height: number, color: number, material: Surface) => {
    const h = bridgeY(z) + height, y = bridgeY(q) + height
    k.quad([x + l, h, z], [x + l, y, q], [x + r, y, q], [x + r, h, z], color, material)
  }
  const curb = (a: number, c: number, l: number, r: number) => {
    slab(l, r, a, c, .152, 0xa09f98, Surface.LakePaving)
    for (const u of [l, r]) {
      const h = bridgeY(a), y = bridgeY(c)
      k.quad([x + u, h + .014, a], [x + u, y + .014, c], [x + u, y + .152, c], [x + u, h + .152, a], 0x868580, Surface.QuayStone)
    }
  }
  for (const [a, c] of planters) {
    for (let i = 0; i < 21; i++) {
      const z = a + (c - a) * i / 21, q = a + (c - a) * (i + 1) / 21
      for (const t of [-1, 1]) curb(z, q, t * .688, t * .544)
      slab(-.548, .548, z, q, .129, 0x958360, Surface.DormantGrass)
      // Slots recessed into rectangular cast drain frames along both paths.
      const offset = .994 * s
      for (const u of [x + offset, x - offset]) {
        if (i % 2 !== 0) continue
        const v = z + .69, h = bridgeY(v) + .029
        k.quad([u - .155, h, v - .24], [u - .155, h, v + .24], [u + .155, h, v + .24], [u + .155, h, v - .24], 0x393939)
        for (let j = -4; j <= 4; j++) {
          const w = v + j * .05
          k.quad([u - .139, h + .002, w - .009], [u - .139, h + .002, w + .009], [u + .139, h + .002, w + .009], [u + .139, h + .002, w - .009], 0x80796f)
        }
      }
    }
    for (const v of [a, c]) {
      const z = v === a ? a + .07 : c - .07
      k.box(x, bridgeY(z) + .08, z, 1.09, .14, .149, 0x97968e)
    }
    for (let i = 0; i < 19; i++) {
      const v = a + 1.04 + i * 3.535
      pollard(k, x + .061 * Math.sin(i * 3.77), v, 427 + i * 3 + s, mobile)
      if (i % 4 === 0) {
        const z = v + 1.34, y = bridgeY(z) + .122
        k.cylinder(x, y + .257, z, .087, .093, .522, mobile ? 5 : 9, 0x4a5150)
        k.cylinder(x, y + .617, z, .084, .084, .215, mobile ? 5 : 9, night ? 0xffdda8 : 0xd8d5ca, 0, 0, 0, night)
        for (const dy of [.523, .593, .663, .736])
          k.cylinder(x, y + dy, z, .094, .094, .029, mobile ? 4 : 9, 0x3e4547)
      }
    }
  }
}

export function centreBridge(k: WorldKit, mobile: boolean) {
  k.place(b.x, 0, 0)
  for (let i = 0; i < 36; i++) {
    const z = b.north + (b.south - b.north) * i / 36, q = b.north + (b.south - b.north) * (i + 1) / 36
    const h = bridgeY(z) + .014, y = bridgeY(q) + .014
    // All three traffic aisles share the same rise. The photo shows colour
    // bands *within* the paving, not separate out-of-plane paving stones.
    for (const [l, r] of [[-b.half, -4.1], [-4.1, 4.1], [4.1, b.half]]) {
      k.quad([l, h, z], [l, y, q], [r, y, q], [r, h, z], l === -4.1 ? 0x999b9c : 0xb0aeaa, Surface.LakePaving)
    }
    for (const x of [-b.half, b.half]) {
      k.quad([x, h, z], [x, y, q], [x, y - .401, q], [x, h - .401, z], ledge, Surface.QuayStone)
      if (!mobile) k.quad([x, h - .401, z], [x, y - .401, q], [x * .925, y - .401, q], [x * .925, h - .401, z], 0x625c54)
    }
  }
  k.box(0, -.264, 199.05, 15.36, .055, 56.5, 0x514b41)
  for (const s of [-1, 1]) {
    railing(k, s, mobile)
    substructure(k, s, mobile)
    verges(k, s, mobile)
  }
  k.place()
  for (const [x, z] of bridgeStops) {
    k.cylinder(x, .045, z, .25, .282, .088, mobile ? 8 : 16, 0x85898f, 0, 0, 0, Surface.Granite)
    k.cylinder(x, .109, z, .186, .231, .068, mobile ? 8 : 16, 0xaaa69e)
    // Silicate speckles break up the grey stone even at eye height.
    if (!mobile) k.cylinder(x, .085, z, .235, .25, .03, 18, 0xb0acaa)
    if (mobile) k.sphere(x, .328, z, .238, .238, .238, 0xa2a4a6, Surface.Granite)
    else {
      // Cut one continuous meridian from the stepped base to the crown.
      const ring = (j: number, a: number): Point => {
        const phi = -.99 + 2.561 * (j / 18), u = a * Math.PI / 18
        const r = .238 * Math.cos(phi)
        return [x + r * Math.cos(u), .328 + .238 * Math.sin(phi), z + r * Math.sin(u)]
      }
      for (let j = 0; j < 18; j++)for (let t = 0; t < 36; t++) {
        if (j === 17) k.triangle(ring(j, t), ring(j, t + 1), [x, .566, z], 0xa0a1a2, Surface.Granite)
        else k.quad(ring(j, t), ring(j, t + 1), ring(j + 1, t + 1), ring(j + 1, t), 0xa0a1a2, Surface.Granite)
      }
    }
  }
}
