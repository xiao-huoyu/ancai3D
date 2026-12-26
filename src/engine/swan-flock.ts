import { SWAN_BERTH, SWAN_SPACING, swanGroups, waterChart } from '../data/swans'

const TAU = Math.PI * 2
const wrap = (a: number) => a - TAU * Math.round(a / TAU)
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
const ease = (t: number) => t * t * (3 - 2 * t)

export interface Swan {
  group: number
  x: number
  z: number
  /** 0 = towards +Z (south), counter-clockwise seen from above like Object3D.rotation.y. */
  heading: number
  speed: number
  turn: number
  /** Fixed individual traits. */
  size: number
  pace: number
  seed: number
  /** Neck: 0 relaxed S, 1 stretched up. `look` turns the head, `dip` lowers the bill to the water. */
  neck: number
  look: number
  dip: number
  stroke: number
}

// Quasi-periodic, bounded and different for every bird. No random calls in
// the loop, so the same elapsed time always gives the same scene.
function sway(t: number, seed: number) {
  return 0.52 * Math.sin(t + seed * 7.13) + 0.31 * Math.sin(t * 1.71 + seed * 3.9) + 0.17 * Math.sin(t * 3.07 + seed * 11.7)
}

export function createFlock() {
  const depth = waterChart()
  const swans: Swan[] = []
  swanGroups.forEach((g, group) => {
    for (let i = 0; i < g.birds; i++) {
      const seed = swans.length * 0.618 + 0.21, a = i * 2.4 + group * 1.3
      let x = g.home[0] + Math.cos(a) * 2.1 * Math.min(1, i), z = g.home[1] + Math.sin(a) * 2.1 * Math.min(1, i)
      for (let k = 0; k < 400 && depth(x, z) < SWAN_BERTH + 0.4; k++) {
        const [u, v] = slope(x, z)
        x += u * 0.2
        z += v * 0.2
      }
      swans.push({
        group, x, z, heading: wrap(seed * 5.3), speed: 0.12, turn: 0,
        size: 0.94 + 0.13 * ((seed * 3.77) % 1), pace: 0.84 + 0.33 * ((seed * 5.19) % 1), seed,
        neck: 0.5, look: 0, dip: 0, stroke: seed * 9,
      })
    }
  })

  function slope(x: number, z: number): [number, number] {
    const e = 0.45
    const u = depth(x + e, z) - depth(x - e, z), v = depth(x, z + e) - depth(x, z - e), l = Math.hypot(u, v)
    return l > 1e-5 ? [u / l, v / l] : [0, 0]
  }

  let clock = 0
  const step = 1 / 30
  function tick() {
    clock += step
    swans.forEach((s, i) => {
      const g = swanGroups[s.group]
      const leader = swans.find((o) => o.group === s.group)!
      const [fx, fz] = [Math.sin(s.heading), Math.cos(s.heading)]
      // Where the bird would like to go.
      let ax: number, az: number, wish: number
      const t = clock * 0.045 * s.pace
      if (s === leader) {
        const a = s.heading + 0.58 * sway(clock * 0.105 * s.pace, s.seed)
        ax = Math.sin(a)
        az = Math.cos(a)
        const hx = g.home[0] - s.x, hz = g.home[1] - s.z, far = Math.hypot(hx, hz)
        const pull = ease(clamp((far - g.range * 0.55) / (g.range * 0.75), 0, 1)) * 1.7
        ax += (hx / (far || 1)) * pull
        az += (hz / (far || 1)) * pull
        // Long unhurried passages with rests in between.
        wish = 0.27 + 0.19 * sway(t * 1.6, s.seed + 2.2)
      } else {
        const side = i % 2 ? 1 : -1
        const back = 1.75 + 0.75 * sway(t * 2.3, s.seed), wide = side * (1.65 + 0.55 * sway(t * 1.7, s.seed + 5))
        const c = Math.cos(leader.heading), n = Math.sin(leader.heading)
        const tx = leader.x - n * back + c * wide - s.x, tz = leader.z - c * back - n * wide - s.z
        const far = Math.hypot(tx, tz)
        const close = clamp(far / 1.6, 0, 1)
        const a = s.heading + 0.55 * sway(clock * 0.12 * s.pace, s.seed)
        ax = (tx / (far || 1)) * close * 1.35 + Math.sin(a) * (1.15 - close * 0.8)
        az = (tz / (far || 1)) * close * 1.35 + Math.cos(a) * (1.15 - close * 0.8)
        const ahead = (tx * fx + tz * fz) / (far || 1)
        wish = clamp(leader.speed * 0.8 + 0.17 * (far - 0.7) * (0.35 + 0.65 * Math.max(0, ahead)), 0.05, 0.52)
      }
      // Banks, piers, decks, the island and reeds: look ahead, then bear away.
      const here = depth(s.x, s.z)
      const reach = 1.1 + s.speed * 4.2
      const front = depth(s.x + fx * reach, s.z + fz * reach)
      const room = Math.min(here, front)
      const need = clamp((3.1 - room) / 2.3, 0, 1)
      if (need > 0) {
        const [u, v] = slope(s.x + fx * reach * 0.6, s.z + fz * reach * 0.6)
        const push = need * need * 5.2
        ax += u * push
        az += v * push
        wish *= 1 - 0.62 * need * Math.max(0, -(u * fx + v * fz))
      }
      // Every other bird, from any group.
      for (const o of swans) {
        if (o === s) continue
        const dx = s.x - o.x, dz = s.z - o.z, d = Math.hypot(dx, dz)
        if (d > 3.2) continue
        const w = clamp((3.2 - d) / 1.9, 0, 1), push = w * w * (o.group === s.group ? 2.5 : 4.2)
        ax += (dx / (d || 1)) * push
        az += (dz / (d || 1)) * push
        if (-(dx * fx + dz * fz) / (d || 1) > 0.4) wish *= 1 - 0.75 * w
      }
      // Birds turn by paddling, faster under way than at rest.
      const error = wrap(Math.atan2(ax, az) - s.heading)
      const limit = 0.11 + 0.46 * clamp(s.speed / 0.35, 0, 1)
      const turn = clamp(error * (0.42 + 0.5 * need), -limit, limit)
      s.turn += (turn - s.turn) * step * 1.7
      wish *= s.pace * (1 - 0.45 * Math.min(1, Math.abs(error) / 1.6))
      // A dipping bird lets itself drift.
      const phase = (clock / (47 + 23 * ((s.seed * 2.9) % 1)) + s.seed) % 1
      const dipping = phase > 0.93 && need < 0.2 ? ease(clamp(Math.min(phase - 0.93, 1 - phase) / 0.02, 0, 1)) : 0
      s.dip += (dipping - s.dip) * step * 2.4
      wish = clamp(wish * (1 - 0.8 * s.dip), 0.025, 0.52)
      s.speed += clamp(wish - s.speed, -0.16 * step, 0.11 * step)
      s.heading = wrap(s.heading + s.turn * step)
      s.x += Math.sin(s.heading) * s.speed * step
      s.z += Math.cos(s.heading) * s.speed * step
      s.stroke += step * (1.1 + s.speed * 9)
      s.neck += (0.5 + 0.5 * sway(clock * 0.16, s.seed + 1.4) - s.neck) * step * 0.9
      s.look += (0.62 * sway(clock * 0.31, s.seed + 4.1) + clamp(s.turn * 0.9, -0.4, 0.4) - s.look) * step * 2
    })
    // The steering above keeps comfortable distances. These two rules are
    // the guarantee: a slow sideways drift, never a jump.
    for (let i = 0; i < swans.length; i++) for (let j = i + 1; j < swans.length; j++) {
      const a = swans[i], b = swans[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1
      const gap = SWAN_SPACING + 0.22 - d
      if (gap <= 0) continue
      const m = Math.min(gap / 2, 0.24 * step) / d
      a.x -= dx * m
      a.z -= dz * m
      b.x += dx * m
      b.z += dz * m
    }
    for (const s of swans) {
      const gap = SWAN_BERTH + 0.12 - depth(s.x, s.z)
      if (gap <= 0) continue
      const [u, v] = slope(s.x, s.z), m = Math.min(gap, 0.5 * step)
      s.x += u * m
      s.z += v * m
    }
  }

  // Let the parties drift apart from their start before anyone sees them.
  for (let i = 0; i < 900; i++) tick()

  let last: number | undefined
  return {
    swans,
    depth,
    get clock() { return clock },
    /** Advance to a page time in seconds. Gaps from a hidden tab are dropped. */
    advance(now: number) {
      const span = last === undefined ? 0 : now - last
      if (last === undefined || span < 0) {
        last = now
        return false
      }
      if (span > 1.2) last = now - 0.1
      let moved = false
      while (now - last! >= step) {
        last! += step
        tick()
        moved = true
      }
      return moved
    },
    /** Fraction of a step since the last tick, to keep motion smooth on fast displays. */
    lag(now: number) { return last === undefined ? 0 : clamp(now - last, 0, step) },
  }
}

export type Flock = ReturnType<typeof createFlock>
