import * as THREE from 'three'
import { sides, type Body, type Figure } from './body'

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils
const side = new THREE.Vector3(), ahead = new THREE.Vector3(), way = { turn: 0, tip: 0 }, spot = { y: 0, z: 0 }
/** Pieces of the way from one place to the next in which a shoe looks out for edges. */
export const parts = 8

/** Height of the ground in the world, as it is drawn: treads for a flight of stairs. */
export type Ground = (x: number, z: number) => number

/** One shoe as it moves over level ground. */
export interface Step {
  /** It rests on the ground. */
  down: boolean
  /** Part of the way to its next place, only for a shoe that is being put down while standing. */
  way?: number
  /** Ankle at its next place, in the world, as if the shoe stood flat there. */
  x: number
  z: number
  /** Height of the ground under the body when the shoe comes down out of a jump. */
  level?: number
  /** Height of the sole over level ground now, in a jump at touch-down, and as a rule at each eighth of the way. */
  high: number
  clear: number[]
}
interface Shoe {
  /** Height in the world that it stands on or passes over, and the height it will stand on. */
  h: number; on: number
  down: boolean
  /** Where it stood last, and its ankle as it left. */
  x: number; z: number; from: number; u: number; w: number
  /** How far it was above the ground of the body when it took off, and how much higher it is now to clear an edge. */
  over: number; tuck: number
  /** On its way to stand beside the other one, not on a walking step. */
  settles: boolean
}

/**
 * Fits a pose made for level ground to stairs and slopes. Every shoe stands on the ground below
 * itself, clears the edges between two places, and the hips sink as far as the lower leg needs.
 * Where the ground is level it changes nothing.
 */
export class Footing {
  private readonly shoes: Shoe[] = sides.map(() => ({ h: 0, on: 0, down: false, x: 0, z: 0, from: 0, u: 0, w: 0, over: 0, tuck: 0, settles: false }))
  private known = false
  private flying = false
  private sink = 0
  private readonly body: Body
  readonly ground: Ground
  /** Points of the sole at the heel, the middle, the ball and the tip. */
  private readonly marks: number[]
  constructor(body: Body, ground: Ground) {
    this.body = body
    this.ground = ground
    const { heel, ball, tip, sole } = body.shoe
    this.marks = [heel, 0.04, ball, tip].map((d) => sole.reduce((m, p, i) => (Math.abs(p[0] - d) < Math.abs(sole[m][0] - d) ? i : m), 0))
  }
  reset() {
    this.known = this.flying = false
    this.sink = 0
  }
  /** Highest ground under a shoe that stands flat. */
  private under(x: number, z: number, hx: number, hz: number) {
    const { heel, ball, tip } = this.body.shoe
    let top = -Infinity
    for (const d of [heel, 0.04, ball, tip]) top = Math.max(top, this.ground(x + hx * d, z + hz * d))
    return top
  }
  /**
   * How far ahead of its next place, or behind it, a shoe comes down to have its middle and ball on one tread
   * and its toe clear of the riser. `last` is where the frame before wanted it. That counts more the further
   * the shoe is on its way, from 0 to 1. `y` is the height of the ground under the body, `run` 0 for walking, 1 for running.
   */
  shift(x: number, z: number, hx: number, hz: number, y: number, last: number, way: number, run: number) {
    const { heel, ball, tip } = this.body.shoe, tall = (d: number) => this.ground(x + hx * d, z + hz * d)
    // No edge is near: it stays where the walk or run puts it.
    let best = 0, least = Infinity, edge = false
    for (let i = -2, h = tall(0); i <= 4 && !edge; i++) edge = Math.abs(tall(i * 0.1) - h) > 0.004
    if (!edge) return 0
    for (let i = -6; i <= 7; i++) {
      const by = i === 7 ? last : i * 0.025, h = tall(by + ball), toe = tall(by + tip) - h
      if (Math.abs(by) > 0.2 || Math.abs(tall(by + 0.04) - h) > 0.025 || toe > 0.025) continue
      // Better not with the heel or the toe over an edge, and rather closer than further where it goes down.
      const cost = Math.abs(by) + (h < y - 0.03 ? Math.max(0, by) : 0) + (toe < -0.025 ? 0.03 : 0) + (tall(by + heel) < h - 0.025 ? 0.06 - 0.04 * run : 0) - (i === 7 ? 0.03 + 0.4 * way * way : 0)
      if (cost < least) {
        best = by
        least = cost
      }
    }
    return best
  }
  private leave(shoe: Shoe, x: number, z: number, h: number) {
    Object.assign(shoe, { x, z, from: h, u: x, w: z })
    return h
  }
  /** `flight` is how much of a jump has gone by, from 0 to 1. `y` is the height of the ground that the pose stands on. */
  fit(dt: number, f: Figure, x: number, y: number, z: number, yaw: number, speed: number, steps: readonly Step[], flight?: number) {
    const { body, shoes } = this, c = Math.cos(yaw), n = Math.sin(yaw), air = flight !== undefined
    const most = (3 + 1.2 * speed) * dt
    for (const s of sides) {
      const shoe = shoes[s], step = steps[s], a = f.ankle[s]
      const { turn, tip } = pointing(f.foot[s]), hx = Math.sin(yaw + turn), hz = Math.cos(yaw + turn)
      const wx = x + a.x * c + a.z * n, wz = z - a.x * n + a.z * c
      if (step.down) {
        if (!shoe.down || !this.known) shoe.on = this.under(step.x, step.z, hx, hz)
        if (!this.known) shoe.h = shoe.on
        Object.assign(shoe, { x: step.x, z: step.z, u: wx, w: wz, from: shoe.on })
        shoe.h = toward(shoe.h, shoe.on, most)
      } else if (!this.known) shoe.h = this.leave(shoe, wx, wz, this.under(wx, wz, hx, hz))
      else if (air) {
        if (!this.flying) shoe.over = shoe.h - y
        // Just behind a wall or a railing there may be quite other ground.
        const { level = y } = step, end = clamp(this.under(step.x, step.z, hx, hz), level - 0.3, level + 0.3), line = y + lerp(shoe.over, end - y, smoothstep(flight, 0, 1))
        // The knee comes up for every edge that the shoe would cut on its way down.
        const toe = f.toe[s], high = a.y + body.solePoint(body.lowest(tip, toe), tip, toe, spot).y
        let tuck = 0
        for (const k of this.marks) {
          const { y: up, z: far } = body.solePoint(k, tip, toe, spot)
          for (let i = 0; i < parts; i++) {
            const u = i / parts, px = lerp(wx, step.x, u), pz = lerp(wz, step.z, u), late = Math.hypot(px - wx, pz - wz) / Math.max(1, speed)
            tuck = Math.max(tuck, (this.ground(px + hx * far, pz + hz * far) - lerp(line, end, u) - a.y - up + (high - step.high) * u * u) * Math.max(0, 1 - late / 0.14))
          }
        }
        shoe.tuck = damp(this.flying ? shoe.tuck : 0, 1.1 * tuck, 30, dt)
        shoe.h = line + shoe.tuck
        this.leave(shoe, wx, wz, shoe.h)
      } else {
        if (!shoe.down && shoe.settles !== (step.way !== undefined)) this.leave(shoe, wx, wz, shoe.h)
        // Straight to the next place, and as much higher as the edges in between ask for.
        const dx = step.x - shoe.x, dz = step.z - shoe.z, far = Math.max(1e-4, dx * dx + dz * dz)
        const along = (u: number, w: number) => clamp(((u - shoe.x) * dx + (w - shoe.z) * dz) / far, 0, 1)
        const begin = step.way === undefined ? along(shoe.u, shoe.w) : 0, way = Math.max(begin, step.way ?? along(wx, wz))
        const tops = [[begin, shoe.from]]
        for (let i = 1; i <= parts; i++) if (i / parts > begin) {
          const left = i / parts < way ? 1 : (1 - i / parts) / (1 - way + 1e-6), high = Math.max(step.clear[i], step.high * left)
          tops.push([i / parts, this.under(shoe.x + (dx * i) / parts, shoe.z + (dz * i) / parts, hx, hz) - (i < parts ? Math.max(0, high - 0.012) : 0)])
        }
        let line = way < 1 ? -Infinity : tops[tops.length - 1][1]
        for (const [p, low] of tops) for (const [q, high] of tops) if (p <= way && q > way) line = Math.max(line, lerp(low, high, (way - p) / (q - p)))
        shoe.h = toward(shoe.h, line, most)
      }
      shoe.down = step.down
      shoe.settles = step.way !== undefined
    }
    this.known = true
    this.flying = air
    if (!this.sink && shoes.every((shoe) => Math.abs(shoe.h - y) < 1e-6)) return
    const { pelvis, ankle } = f, keep = [pelvis.y, ankle[0].y, ankle[1].y]
    let want = 0
    for (const s of sides) {
      ankle[s].y += shoes[s].h - y
      want = Math.max(want, body.short(f, s) * (air ? smoothstep(flight, 0.4, 0.9) : steps[s].down ? 1 : near(steps[s], shoes[s], x + ankle[s].x * c + ankle[s].z * n, z - ankle[s].x * n + ankle[s].z * c)))
    }
    want = Math.min(want, 0.13)
    this.sink = damp(this.sink, want, want > this.sink ? 28 : 8, dt)
    if (this.sink < 1e-5) this.sink = 0
    pelvis.y -= this.sink
    for (const s of sides) {
      // A shoe that is still out of reach comes up early, as at the end of a long step.
      ankle[s].y += Math.max(0, body.short(f, s))
      // One that swings high above a lower tread need not start from the upper one.
      if (!steps[s].down) ankle[s].y -= clamp(body.folded(f, s), 0, Math.max(0, shoes[s].h - y))
    }
    body.pose(f)
    pelvis.y = keep[0]
    for (const s of sides) ankle[s].y = keep[1 + s]
  }
}
/** Heading and tip of a shoe, also of one that a swinging leg has tipped past the vertical. The answer is overwritten by the next call. */
export function pointing(foot: THREE.Quaternion) {
  side.set(1, 0, 0).applyQuaternion(foot)
  ahead.set(0, 0, 1).applyQuaternion(foot)
  way.turn = Math.atan2(-side.z, side.x)
  way.tip = Math.atan2(-ahead.y, ahead.x * Math.sin(way.turn) + ahead.z * Math.cos(way.turn))
  return way
}
function toward(a: number, b: number, d: number) { return a < b ? Math.min(b, a + d) : Math.max(b, a - d) }
/** 1 for a shoe that is about to come down, 0 for one in the middle of its way. */
function near(step: Step, shoe: { x: number; z: number }, x: number, z: number) {
  const all = Math.hypot(step.x - shoe.x, step.z - shoe.z)
  return all < 0.02 ? 1 : smoothstep(1 - Math.hypot(step.x - x, step.z - z) / all, 0.5, 0.95)
}
