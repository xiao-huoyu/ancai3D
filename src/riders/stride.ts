import * as THREE from 'three'
import { buildGait, idle, sampleGait, trackOf, type Gait } from './gait'
import { figure, mix, sides, type Body, type Figure, type Side } from './body'
import { Footing, parts, pointing, type Ground, type Step } from './footing'
import { arc, plans, type Hop, type Kind } from './hop'
import { Jump, type Moment } from './jump'

// Walking, running and standing from one ground speed. The gaits share a phase,
// step length follows speed, and a small per-foot offset holds the supporting
// shoe still while the body turns, brakes or changes gait above it. A `Hop`, when there is
// one, says when to jump. The steps then lead into the push and out of the landing.
const { clamp, damp, lerp, smoothstep } = THREE.MathUtils
const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1)
const q = new THREE.Quaternion(), v = new THREE.Vector3(), spot = { y: 0, z: 0 }
/** Walk becomes run above the first speed and returns to walk below the second. */
export const runAt = 2.05, walkAt = 1.75

interface Foot {
  /** World offset from the animated place, in metres and radians. */
  x: number; z: number; turn: number
  /** Height of the sole over the ground. */
  y: number
  down: boolean
  /** The touching point of the sole, its index and place in the world. */
  point: number; px: number; pz: number; heading: number
  /** How much further the leg would have to reach, and seconds since an early release, or -1. */
  need: number; free: number
  /** Where it means to come down next, and how far from its usual place that is, to miss the edge of a step. */
  goX: number; goZ: number; aimX: number; aimZ: number
  /** Progress of a settling step while standing, or -1. */
  step: number; fromX: number; fromZ: number; fromTurn: number; fromY: number
}
const foot = (): Foot => ({ x: 0, z: 0, turn: 0, y: 0, down: true, point: 0, px: 0, pz: 0, heading: 0, need: 0, free: -1, goX: 0, goZ: 0, aimX: 0, aimZ: 0, step: -1, fromX: 0, fromZ: 0, fromTurn: 0, fromY: 0 })
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export class Stride {
  readonly walk: Gait
  readonly run: Gait
  phase = 0
  /** 0 standing, 1 travelling. */
  move = 0
  /** 0 walking, 1 running. */
  pace = 0
  private running = false
  private speed = 0
  private push = 0
  private bank = 0
  private drop = 0
  /** How far each hand moves out for the leg beside it, in metres. */
  private readonly room = [0, 0]
  private short = 0.7
  private long = 0.8
  private wantShort = 0.7
  private wantLong = 0.8
  private time = 0
  private lastYaw?: number
  private known = false
  private readonly at = new THREE.Vector3()
  private readonly feet: [Foot, Foot] = [foot(), foot()]
  private readonly still = figure()
  private readonly fast = figure()
  readonly out = figure()
  readonly jump: Jump
  private readonly body: Body
  private timing?: Hop
  /** The jump as of the last frame, and a landing that a new press has interrupted. */
  private now: Moment = { ...quiet }
  private echo: Moment = { ...quiet }
  /** Number of the last jump that was noticed, and whether it was seen from its beginning. */
  private jumps = -1
  private follows = false
  /** Seconds one cycle takes at the moment. */
  private cycle = 1
  /** How much shorter, in metres, the step after a landing is, up to a phase. */
  private hurry = 0
  private until = 0
  /** How far the ground lay below the take-off as of the last frame. */
  private below = 0
  /** Length of one cycle in metres, and how much of it is a run. */
  private span = 1
  private blend = 0
  private footing?: Footing
  /** How steep the path is: 0 level, 1 a flight of stairs. */
  private steep = 0
  private readonly steps: Step[] = sides.map(() => ({ down: true, x: 0, z: 0, high: 0, clear: [] }))
  private lifts?: number[][]
  constructor(body: Body) {
    this.body = body
    this.walk = buildGait('walk', body)
    this.run = buildGait('run', body)
    this.jump = new Jump(body, idle(this.still, body, 0), this.run)
  }
  /** Height of the ground in the world under a shoe, where the path only follows it roughly, as on stairs. Without it all is level. */
  get ground() { return this.footing?.ground }
  set ground(ground: Ground | undefined) {
    this.footing = ground && new Footing(this.body, ground)
    this.lifts ??= [this.walk, this.run].map((g) => this.lift(g))
    this.steep = 0
  }
  get hop() { return this.timing }
  set hop(hop: Hop | undefined) {
    if (this.timing) this.timing.lead = undefined
    this.timing = hop
    this.jumps = -1
    if (hop) hop.lead = (kind) => this.ready(kind)
  }
  /** Walking, jumping, or a foot is on its way to where it will stand. */
  get busy() { return this.move > 0 || this.now.stage !== 'ready' || this.feet.some((f) => f.step >= 0) }
  /** Forget where the feet were, after a teleport or when leaving the bicycle. */
  reset() {
    this.lastYaw = undefined
    this.move = this.pace = this.speed = this.push = this.bank = this.drop = 0
    this.running = this.known = this.follows = false
    this.jump.reset()
    this.footing?.reset()
    this.steep = 0
    this.room.fill(0)
    this.hurry = 0
    this.feet.forEach((f) => Object.assign(f, foot()))
    this.now = { ...quiet }
    this.echo = { ...quiet }
  }
  /** `yaw` turns +Z onto the heading. `x` and `z` are the ground point under the pelvis, `y` its height, which only matters with a `ground`. */
  update(dt: number, x: number, z: number, yaw: number, y = 0) {
    const { footing } = this
    if (footing && this.now.stage !== 'air') {
      const go = 0.5 * Math.min(1, this.speed), rise = footing.ground(x + Math.sin(yaw) * go, z + Math.cos(yaw) * go) - y
      this.steep = damp(this.steep, clamp(Math.abs(rise) / 0.15, 0, 1), 7, dt)
    }
    this.travel(dt, x, z, yaw)
    if (!footing) return
    this.look(x, y, z, yaw)
    const { now } = this
    footing.fit(dt, this.out, x, y, z, yaw, Math.abs(this.speed), this.steps, now.stage === 'air' ? now.time / now.length : undefined)
  }
  private travel(dt: number, x: number, z: number, yaw: number) {
    const { hop, jump, now, at } = this
    const fresh = this.lastYaw === undefined || Math.hypot(x - at.x, z - at.z) > 1.5
    if (fresh) {
      this.reset()
      this.lastYaw = yaw
      at.set(x, 0, z)
    }
    const next = hop?.stage ?? 'ready', before = now.stage, below = next === 'air' || next === 'land' ? hop!.below : 0
    // A kerb or a step passes underneath within one frame. That is no movement of the body.
    if (before === 'air' && Math.abs(below - this.below) > 0.02 + 1.5 * dt) jump.ledge(below - this.below)
    this.below = below
    const begins = hop && next === 'load' && hop.count !== this.jumps
    if (begins) {
      this.jumps = hop.count
      this.follows = !fresh && hop.time < dt + 0.05
    }
    if (hop && next !== 'ready' && !this.follows) {
      // Shown in the middle of a jump, without a pose to jump out of. Then this person only goes up and down with it.
      this.advance(dt, x, z, yaw, quiet)
      if (next === 'air') raise(this.out, this.body, Math.max(0, hop.rise(hop.time) + hop.below))
      return
    }
    if (begins) {
      if (before === 'land') this.echo = { ...now }
      jump.press(hop.speed)
    } else if (hop && ((next === 'air' && before === 'load') || (next === 'land' && before === 'air'))) {
      // The push or the flight ended within this frame. Finish it exactly, then go on.
      const rest = Math.min(hop.time, dt), u = dt > 0 ? 1 - rest / dt : 1
      this.advance(dt - rest, lerp(at.x, x, u), lerp(at.z, z, u), this.lastYaw! + wrap(yaw - this.lastYaw!) * u, { ...now, time: hop.before, length: hop.before })
      if (next === 'air') this.leave(hop)
      else this.touch()
      dt = rest
    }
    this.advance(dt, x, z, yaw, hop && next !== 'ready' ? { stage: next, kind: hop.kind, time: hop.time, length: hop.length, foot: jump.foot } : quiet)
  }
  /** A press: choose the foot that pushes off, and tell how long that takes. */
  private ready(kind: Kind) {
    if (kind === 'stand') return plans.stand.load
    const { jump, run, phase, cycle } = this, off = run.planted
    let left = off - (((phase % 0.5) + 0.5) % 0.5)
    // Too late for this foot, and in a sprint for the one after it as well.
    while (left * cycle < 0.18) left += 0.5
    jump.from = phase
    jump.flow = 1 / cycle
    jump.to = phase + left
    jump.next = jump.to - off + 0.5
    jump.foot = (Math.round((jump.to - off) * 2) & 1) as Side
    return Math.min(left * cycle, 0.46)
  }
  /** Both feet let go. From here to touch-down the legs follow the jump, not the ground. */
  private leave(hop: Hop) {
    const { jump, now, out } = this
    this.move = now.kind === 'stand' ? 0 : 1
    const go = this.move, pace = now.kind === 'stand' ? 0 : 1
    this.reach(this.speed)
    this.short = this.wantShort
    this.long = this.wantLong
    hop.settle(jump.leave(out, now.kind, hop.length, hop.fold, (o, u) => this.under(o, lerp(jump.to, jump.next, u), pace, go)))
    for (const f of this.feet) Object.assign(f, foot(), { down: false })
    this.known = false
    this.drop = 0
  }
  private touch() {
    const { jump, now, out, feet } = this, dt = 0.01, single = now.kind === 'stride', go = this.move
    // Up to about 5 m/s there is time for all of the landing. A sprint takes its next step before.
    jump.quick = single ? clamp(this.cycle / 0.56, 0.6, 1) : 1
    if (single) {
      // The shoe lands closer to the body than a walking step would put it, so the next step comes sooner.
      this.phase = jump.next
      this.until = jump.next + 0.5
      this.hurry = 0.75 * Math.max(0, trackOf(this.walk, 0, 0) * this.short - trackOf(this.run, 0, 0) * this.long) * (1 - smoothstep(this.pace, 0, 1))
    }
    const pose = this.under(scratch, this.phase, +single, go), soon = this.under(later, this.phase + dt / this.cycle, +single, go)
    jump.touch(out, now.kind, pose, soon, dt)
    if (!single) for (const f of feet) f.down = true
    this.known = false
  }
  /** Step lengths, as shares of the authored ones, that suit a speed. Stairs and slopes take shorter steps. */
  private reach(speed: number) {
    const { walk, run } = this, less = 1 - 0.2 * this.steep
    this.wantShort = clamp(Math.pow((Math.max(speed, 0.05) * walk.period) / walk.stride, 0.55), 0.38, 1.14) * less
    this.wantLong = clamp(Math.pow((Math.max(speed, 0.05) * run.period) / run.stride, 0.62), 0.6, 1.5) * less
  }
  /** How high the sole of a swinging shoe is at each part of its way. */
  private lift(g: Gait) {
    const { body } = this, out = Array.from({ length: parts + 1 }, () => 0)
    for (let i = 0, last = [0, 0]; i <= 40; i++) {
      const p = lerp(g.contact, 1, i / 40), { ankle: [a], foot: [q], toe } = sampleGait(scratch, g, p)
      v.copy(Z).applyQuaternion(q)
      const pitch = Math.asin(clamp(-v.y, -1, 1)), now = [((a.z - trackOf(g, 0, 0)) / g.stride + p) * parts, a.y + body.solePoint(body.lowest(pitch, toe[0]), pitch, toe[0], spot).y]
      for (let k = Math.max(0, Math.ceil(last[0])); i && k <= Math.min(parts, now[0]); k++) out[k] = lerp(last[1], now[1], (k - last[0]) / (now[0] - last[0]))
      last = now
    }
    return out
  }
  /** Where each shoe stands, or where it will come down next. */
  private look(x: number, y: number, z: number, yaw: number) {
    const { feet, now, jump, body, steps } = this, c = Math.cos(yaw), n = Math.sin(yaw), air = now.stage === 'air', { sole } = body.shoe
    for (const s of sides) {
      const f = feet[s], step = steps[s]
      step.down = f.down && !air
      step.way = undefined
      if (step.down) {
        step.x = f.px - Math.sin(f.heading) * sole[f.point][0]
        step.z = f.pz - Math.cos(f.heading) * sole[f.point][0]
        continue
      }
      let o = this.still, on = 0, left = 0
      if (air) {
        const single = now.kind === 'stride'
        o = this.under(later, single ? jump.next : this.phase, +single, this.move)
        o.ankle[s].copy(jump.goal[s])
        on = this.speed * (now.length - now.time)
        on = this.timing?.room?.(on) ?? on
        step.level = this.timing?.ahead?.(now.length - now.time)
      } else if (f.step >= 0) step.way = smoothstep(f.step, 0, 1)
      else {
        left = 1 - ((((this.phase + s * 0.5) % 1) + 1) % 1)
        o = this.under(later, this.phase + left, this.blend, smoothstep(this.move, 0, 1))
        on = left * this.span
      }
      // As if the shoe stood flat on the point that touches first.
      const { turn, tip } = pointing(o.foot[s]), i = body.lowest(tip, o.toe[s]), off = body.solePoint(i, tip, o.toe[s], spot).z - sole[i][0]
      const a = o.ankle[s].x + Math.sin(turn) * off, b = o.ankle[s].z + Math.cos(turn) * off + on
      step.x = x + a * c + b * n
      step.z = z - a * n + b * c
      f.aimX = f.aimZ = 0
      // At touch-down the leg that pushed off is still in the air.
      step.high = !air ? f.y : now.kind === 'stride' && s === now.foot ? Math.max(0, o.ankle[s].y + body.solePoint(i, tip, o.toe[s], spot).y) : 0
      for (let i = 0; i <= parts; i++) step.clear[i] = f.step >= 0 ? 0 : lerp(this.lifts![0][i], this.lifts![1][i], this.blend)
      if (air || f.step >= 0) continue
      const hx = Math.sin(yaw + turn), hz = Math.cos(yaw + turn)
      const by = this.footing!.shift(step.x, step.z, hx, hz, y, (f.goX - step.x) * hx + (f.goZ - step.z) * hz, clamp(1.6 - 2 * left, 0, 1), this.blend)
      f.goX = step.x += f.aimX = by * hx
      f.goZ = step.z += f.aimZ = by * hz
    }
  }
  /** Standing, walking and running mixed, before any foot is held. */
  private under(out: Figure, phase: number, pace: number, go: number) {
    const { walk, run, short, long, still, fast } = this
    sampleGait(out, walk, phase, short)
    if (pace > 0) mix(out, sampleGait(fast, run, phase, long), pace)
    // Shorter steps swing less, bounce less and lift the arms less.
    const calm = 1 - clamp(lerp(short, 1, pace), 0, 1)
    if (go < 1 || calm > 0) mix(out, still, 1 - go * (1 - calm * 0.55))
    if (calm > 0 && go > 0) {
      // Keep the authored foot tracks: only the body is calmed.
      sampleGait(fast, walk, phase, short)
      if (pace > 0) mix(fast, sampleGait(other, run, phase, long), pace)
      for (const s of sides) {
        out.ankle[s].copy(still.ankle[s]).lerp(fast.ankle[s], go)
        out.foot[s].copy(still.foot[s]).slerp(fast.foot[s], go)
        out.toe[s] = fast.toe[s] * go
      }
      out.pelvis.y = Math.min(out.pelvis.y, lerp(still.pelvis.y, fast.pelvis.y, go) + 0.004)
    }
    return out
  }
  private advance(dt: number, x: number, z: number, yaw: number, m: Moment) {
    const { body, out, feet, walk, run, jump, still } = this
    this.now = { ...m }
    const jumping = m.stage !== 'ready', flying = m.stage === 'air', loading = m.stage === 'load', both = jumping && m.kind === 'stand', single = jumping && !both
    dt = Math.max(dt, 1e-4)
    this.time += dt
    const dx = x - this.at.x, dz = z - this.at.z, along = dx * Math.sin(yaw) + dz * Math.cos(yaw)
    const turned = wrap(yaw - this.lastYaw!)
    const now = along / dt, before = this.speed
    this.speed = damp(this.speed, now, 14, dt)
    const speed = Math.abs(this.speed)
    this.push = damp(this.push, clamp((this.speed - before) / dt, -6, 6), 7, dt)
    this.bank = damp(this.bank, clamp((turned / dt) * this.speed * 0.05, -0.16, 0.16), 6, dt)
    this.at.set(x, 0, z)
    this.lastYaw = yaw

    // --- which gait, how far each step reaches
    if (speed > runAt) this.running = true
    else if (speed < walkAt) this.running = false
    this.pace = moveTo(this.pace, this.running ? 1 : 0, dt / 0.38)
    // A jump out of a walk borrows the legs of the run.
    const pace = Math.max(smoothstep(this.pace, 0, 1), !single ? 0 : loading ? smoothstep(m.time, 0, m.length * 0.75) : flying ? 1 : 1 - smoothstep(m.time, 0.1, 0.4))
    const wasStill = this.move < 0.02
    const going = speed > 0.12 && !(both && m.stage !== 'land')
    if (going && wasStill) {
      // Push off from the foot that already carries more of the body's path.
      const lead = feet[0].z * Math.cos(yaw) + feet[0].x * Math.sin(yaw) > feet[1].z * Math.cos(yaw) + feet[1].x * Math.sin(yaw) ? 0.5 : 0
      this.phase = 0.3 + lead
    }
    this.move = moveTo(this.move, going ? 1 : 0, dt / (going ? 0.26 : 0.3))
    const go = smoothstep(this.move, 0, 1)
    this.reach(speed)
    if (single && loading) {
      // The last steps before a jump are as long as the time left for them allows.
      const cycle = (speed * m.length) / (jump.to - jump.from)
      this.wantShort = clamp(cycle / walk.stride, 0.3, 1.2)
      this.wantLong = clamp(cycle / run.stride, 0.3, 1.5)
    }
    // Eased, so that a sudden change of speed lengthens the steps one by one.
    this.short = damp(this.short, this.wantShort, 7, dt)
    this.long = damp(this.long, this.wantLong, 7, dt)
    if (this.phase >= this.until) this.hurry = 0
    const stride = lerp(walk.stride * this.short, run.stride * this.long, pace) - 2 * this.hurry
    if (single && loading) this.phase = arc(m.time, m.length, jump.from, jump.flow, jump.to, (jump.to - jump.from) / m.length)
    else if (single && flying) this.phase = lerp(jump.to, jump.next, m.time / m.length)
    else {
      this.phase += along / stride
      this.cycle = stride / Math.max(speed, 0.3)
    }
    this.span = stride
    this.blend = pace
    const contact = lerp(walk.contact, run.contact, pace)

    // --- the pose before any foot is held
    idle(still, body, this.time)
    this.under(out, this.phase, pace, go)
    // Lean into acceleration and into turns, sink a little when braking.
    q.setFromAxisAngle(X, clamp(this.push * 0.028, -0.1, 0.14)).multiply(lean.setFromAxisAngle(Z, -this.bank))
    out.chest.premultiply(q)
    // The upper arms lean with the chest. The hands stay beside the hips, which do not lean.
    for (const s of sides) out.upper[s].applyQuaternion(lean)
    out.hips.premultiply(lean.setFromAxisAngle(X, clamp(this.push * 0.012, -0.05, 0.06)))
    out.pelvis.y -= clamp(-this.push * 0.006, 0, 0.03) * go
    if (flying) {
      jump.fly(out, m, this.timing!.rise(m.time) + this.timing!.below)
      jump.watch(out, dt)
      return
    }
    if (this.echo.stage !== 'ready') {
      this.echo.time += dt
      if (this.echo.time < this.echo.length) jump.shape(out, this.echo)
      else this.echo.stage = 'ready'
    }
    if (jumping) {
      const p = (((this.phase + (m.foot ? 0 : 0.5)) % 1) + 1) % 1
      if (single && loading) jump.peak = this.peak(m)
      const height = jump.height(m, out.pelvis.y)
      jump.shape(out, m)
      out.pelvis.y = height
      if (both) jump.roll(out, m)
      else if (loading) jump.drive(out, m, smoothstep(p, contact, contact + 0.14))
      else {
        jump.follow(out, m)
        jump.plant(out, m)
      }
    }

    // --- hold the supporting shoes
    const c = Math.cos(yaw), n = Math.sin(yaw)
    let short = 0
    const busy = feet[0].step >= 0 || feet[1].step >= 0
    for (const s of sides) {
      const f = feet[s], p = (((this.phase + s * 0.5) % 1) + 1) % 1
      // Leave the ground as soon as the walk begins, and finish the last step after it ends.
      const standing = (both && loading) || (going ? go < 0.06 : go < 0.55), pushing = single && loading && s === m.foot && this.phase > jump.to - run.planted
      let lift = 0
      if (standing && f.step < 0 && !f.down) Object.assign(f, { step: 0, fromX: f.x, fromZ: f.z, fromTurn: f.turn, fromY: f.y })
      if (standing) {
        const off = Math.hypot(f.x, f.z), late = Math.abs(f.turn)
        const other = feet[1 - s].step
        if (f.step < 0 && !busy && other < 0 && (off > 0.035 || late > 0.22)) {
          const o = feet[1 - s]
          // The foot that is further out goes first.
          if (s === 1 || off + late * 0.2 >= Math.hypot(o.x, o.z) + Math.abs(o.turn) * 0.2) Object.assign(f, { step: 0, fromX: f.x, fromZ: f.z, fromTurn: f.turn, fromY: 0 })
        }
        if (f.step >= 0) {
          f.step = Math.min(1, f.step + dt / 0.3)
          const u = smoothstep(f.step, 0, 1)
          f.x = f.fromX * (1 - u); f.z = f.fromZ * (1 - u); f.turn = f.fromTurn * (1 - u)
          lift = f.fromY * (1 - u) + Math.sin(Math.PI * f.step) * clamp(0.02 + Math.hypot(f.fromX, f.fromZ) * 0.22, 0.012, 0.07)
          f.down = false
          if (f.step >= 1) f.step = -1
        }
      } else f.step = -1
      // Foot pitch and heading, taken back out of the blended pose.
      v.copy(Z).applyQuaternion(out.foot[s])
      const pitch = Math.asin(clamp(-v.y, -1, 1)), splay = Math.atan2(v.x, v.z), toe = out.toe[s]
      // A shoe left too far behind by a change of gait comes up early instead of dragging the hips down.
      if (standing || pushing || p < 0.2 || p > 0.95) f.free = -1
      else if (f.free >= 0) f.free += dt
      else if (f.down && p > 0.26 && f.need > 0.004 && (feet[1 - s].down || speed > 0.9)) f.free = 0
      const touching = standing ? f.step < 0 : pushing || (f.free < 0 && p < contact - 0.012)
      const place = (i: number) => {
        body.solePoint(i, pitch, toe, spot)
        const h = splay + f.turn, lx = out.ankle[s].x + Math.sin(h) * spot.z, lz = out.ankle[s].z + Math.cos(h) * spot.z
        return [x + lx * c + lz * n + f.x, z - lx * n + lz * c + f.z]
      }
      if (touching && f.down && this.known) {
        const heading = yaw + splay + f.turn
        f.turn += wrap(f.heading - heading)
        const [ax, az] = place(f.point), ex = f.px - ax, ez = f.pz - az
        f.x += ex; f.z += ez
      } else if (!touching && !standing) {
        const left = Math.max(0.02, (1 - p) * stride / Math.max(speed, 0.4) - dt), keep = clamp(1 - (1.6 * dt) / left, 0, 1)
        f.x = f.aimX + (f.x - f.aimX) * keep; f.z = f.aimZ + (f.z - f.aimZ) * keep; f.turn *= keep
      }
      // A planted foot may only trail so far before the hip gives in.
      const far = Math.hypot(f.x, f.z), most = 0.34
      if (far > most) { f.x *= most / far; f.z *= most / far }
      f.turn = clamp(f.turn, -1.1, 1.1)
      f.point = body.lowest(pitch, toe)
      ;[f.px, f.pz] = place(f.point)
      f.heading = yaw + splay + f.turn
      f.down = touching
      // Sole height: planted shoes rest exactly on the ground, others stay above it.
      body.solePoint(f.point, pitch, toe, spot)
      const low = out.ankle[s].y + spot.y
      if (touching) out.ankle[s].y -= low
      else if (standing) out.ankle[s].y += lift - low
      else {
        lift = Math.max(0, low, f.free < 0 ? 0 : Math.max(0, low) + 0.045 * smoothstep(f.free, 0, 0.11) * (1 - smoothstep(p, contact, contact + 0.2)))
        out.ankle[s].y += lift - low
      }
      f.y = touching ? 0 : lift
      const wide = f.x * c - f.z * n
      out.ankle[s].x += wide
      out.ankle[s].z += f.x * n + f.z * c
      // A leg that stays out to the side in a turn, or lifts to settle, takes the clothes at the hip with it.
      this.room[s] = damp(this.room[s], Math.max(0, s ? -wide : wide) * 0.25 + (f.step < 0 ? 0 : 0.012), 14, dt)
      out.fore[s].x += (s ? -1 : 1) * (this.room[s] / body.arms[s].lb) * (1 - pace)
      out.fore[s].normalize()
      out.foot[s].premultiply(q.setFromAxisAngle(UP, f.turn))
      // How far the pelvis must sink for this leg to reach.
      const need = body.short(out, s)
      f.need = need
      short = Math.max(short, touching ? need : need * smoothstep(p, 0.75, 1) * go)
    }
    this.known = true
    this.drop = short > this.drop ? damp(this.drop, short, 30, dt) : damp(this.drop, Math.max(0, short), 6, dt)
    out.pelvis.y -= this.drop
    if (both) jump.balance(out, jump.poise(m), loading ? 1 : 1 - go)
    else body.pose(out)
    jump.watch(out, dt)
  }
  /** How high the pelvis can be when the pushing foot lets go, from where that foot stands or will stand. */
  private peak(m: Moment) {
    const { jump, run } = this, f = this.feet[m.foot], reach = (this.speed * m.length) / (jump.to - jump.from) / run.stride, o = sampleGait(scratch, run, jump.to, reach)
    const c = Math.cos(this.lastYaw!), n = Math.sin(this.lastYaw!)
    if (f.down && this.phase > jump.to - run.planted) o.ankle[m.foot].z += trackOf(run, this.phase, m.foot) * this.long + f.x * n + f.z * c - this.speed * (m.length - m.time) - trackOf(run, jump.to, m.foot) * reach
    jump.shape(o, { ...m, time: m.length })
    return jump.tallest(o, m.foot)
  }
}
const quiet: Moment = { stage: 'ready', kind: 'stand', time: 0, length: 0, foot: 0 }
const scratch = figure(), later = figure(), other = figure(), lean = new THREE.Quaternion()
/** Lift a finished pose off the ground as it is. */
function raise(f: Figure, b: Body, by: number) {
  v.set(0, by, 0)
  f.pelvis.add(v)
  for (const s of sides) f.ankle[s].add(v)
  b.shift(v)
}
function moveTo(a: number, b: number, d: number) { return a < b ? Math.min(b, a + d) : Math.max(b, a - d) }
