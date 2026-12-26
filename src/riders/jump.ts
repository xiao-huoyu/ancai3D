import * as THREE from 'three'
import data from './jump-data.json' with { type: 'json' }
import { figure, sides, type Body, type Figure, type Side } from './body'
import { copyFigure, hang, sampleGait, type Gait } from './gait'
import { arc, gravity, plans, type Kind, type Stage } from './hop'

// The body through a jump: averaged CMU motion capture for trunk, arms and legs, rebuilt on each
// character. On the ground the pelvis sinks and rises over planted shoes. In the air the whole
// body is moved so that its centre of mass falls freely and keeps its horizontal speed.
const { clamp, lerp, smoothstep, smootherstep } = THREE.MathUtils
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0)
const V = () => new THREE.Vector3()
const q = new THREE.Quaternion(), v = V(), c = V(), h = V(), limbs = [V(), V()], first = [V(), V()], spot = { y: 0, z: 0 }

export interface Moment { stage: Stage; kind: Kind; time: number; length: number; foot: Side }
interface Table { steps: number[]; seconds: number[]; hips: number[][]; chest: number[][]; head: number[][]; upper: number[][]; fore: number[][]; wide: number[][] }
const stand = data.stand as Table & { leg: number[][]; pitch: number[][] }
const leap = data.leap as Table & { trail: number[][]; lead: number[][] }
/** How much of the captured leap shows over the running cycle beneath it. The legs were a dancer's, so they are toned down most. */
const taste = { trunk: 0.6, arms: 0.85, trail: 0.5, lead: 0.55 }
/** In a slow jump the trailing leg just hangs, so it takes this much of the captured kick instead. */
const trailing = 0.1
/** How far the pelvis sinks before the push and after touch-down, in leg lengths. */
const deep = { stand: [0.145, 0.165], stride: [0.095, 0.09] }
/** Metres added to the room between hand and hip while walking, for clothes that spread in a crouch. */
const clear = 0.012
/** Seconds from touch-down to the lowest point, and until the trailing leg has rejoined the walk. */
const absorb = 0.16, rejoin = 0.26
/** Out of a walk or run the ball of the foot lands first: how far the shoe is tipped, in radians, and seconds until the heel is down. */
const ball = { tip: 0.36, down: 0.1 }
/** A leg is this straight, of its full length, when its shoe leaves the ground, and when it comes down out of a walk or run. */
const straight = 0.985, ready = 0.975

/** Captured rows at a fractional step, through a cubic. */
function pick(rows: number[][], x: number, out: number[]) {
  const n = rows.length - 1, at = clamp(x, 0, n), i = Math.min(n - 1, Math.floor(at)), u = at - i
  const a = rows[Math.max(0, i - 1)], b = rows[i], d = rows[i + 1], e = rows[Math.min(n, i + 2)]
  for (let k = 0; k < b.length; k++) out[k] = 0.5 * (2 * b[k] + (d[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * u * u + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * u * u * u)
  return out
}
function step(m: Moment, { steps: [a, b, n], seconds }: Table) {
  if (m.stage === 'load') return Math.max(0, a * (1 - (m.length - m.time) / seconds[0]))
  if (m.stage === 'air') return a + b * Math.min(1, m.time / m.length)
  return a + b + Math.min(n, (n * m.time) / seconds[2])
}
/** How far the capture has taken over from standing, walking or running. */
function share(m: Moment, quick: number) {
  if (m.stage === 'air') return 1
  if (m.stage === 'ready') return 0
  if (m.kind === 'stand') return m.stage === 'load' ? smoothstep(m.time, 0, 0.22) : 1 - smootherstep(m.time, 0.16, m.length)
  return m.stage === 'load' ? smoothstep(m.time, Math.max(0, m.length - 0.36), m.length - 0.03) : 1 - smootherstep(m.time, 0.04 * quick, 0.44 * quick)
}
const row = [0, 0, 0], up = [0, 0], fore = [0, 0], wide = [0, 0]
const turned = (r: number[], w: number) => {
  const a = Math.hypot(r[0], r[1], r[2]) || 1
  return q.setFromAxisAngle(v.set(r[0] / a, r[1] / a, r[2] / a), a * w)
}
/** Tip and splay of a shoe that is turned out first and tipped second. */
const tipOf = (foot: THREE.Quaternion) => 2 * Math.atan2(foot.x, foot.w)
const splayOf = (foot: THREE.Quaternion) => 2 * Math.atan2(foot.y, foot.w)
const lay = (foot: THREE.Quaternion, splay: number, tip: number) => foot.setFromAxisAngle(Y, splay).multiply(q.setFromAxisAngle(X, tip))
const bend = (tip: number) => clamp(tip, 0, 1)

interface Leg {
  /** Ankle from the hip joint and from the ground point, tip of the shoe, and how fast they move. */
  at: THREE.Vector3; rate: THREE.Vector3; spot: THREE.Vector3; pace: THREE.Vector3; tip: number; spin: number
  toe: number; splay: number
  /** What a change of stage left over between the pose as it was and the one that takes over. */
  over: THREE.Vector3; overRate: THREE.Vector3; overTip: number; overSpin: number
  /** What brings the shoe onto its place at touch-down. */
  aim: THREE.Vector3; aimTip: number
}
const leg = (): Leg => ({ at: V(), rate: V(), spot: V(), pace: V(), tip: 0, spin: 0, toe: 0, splay: 0, over: V(), overRate: V(), overTip: 0, overSpin: 0, aim: V(), aimTip: 0 })
const fade = (out: THREE.Vector3, l: Leg, t: number, T: number) => {
  out.x += arc(t, T, l.over.x, l.overRate.x, 0, 0)
  out.y += arc(t, T, l.over.y, l.overRate.y, 0, 0)
  out.z += arc(t, T, l.over.z, l.overRate.z, 0, 0)
}

export class Jump {
  /** Which foot pushes off when walking or running. */
  foot: Side = 0
  /** Gait phase at the press, at take-off and at touch-down, and its rate at the press. */
  from = 0
  to = 0
  next = 0
  flow = 0
  /** Pelvis height that leaves the pushing leg almost straight at take-off. */
  peak = 0
  /** Below 1 when the steps after a landing come so fast that trunk and trailing leg have to be back sooner. */
  quick = 1
  /** Share of the captured trailing leg. */
  private trail = taste.trail
  /** Centre of mass from the walker's ground point, at take-off and at touch-down. */
  readonly start = V()
  readonly end = V()
  /** Where the ankles come down, from the ground point at touch-down. */
  readonly goal = [V(), V()]
  private readonly body: Body
  private readonly legs = [leg(), leg()]
  private readonly own = figure()
  /** Pelvis height and its rate, now and when the stage began. */
  private y = 0
  private climb = 0
  private y0 = 0
  private climb0 = 0
  /** Centre of mass ahead of the ground point: now, at the press, in quiet standing and over the balls of the feet. */
  private ahead = 0
  private ahead0 = 0
  private readonly rest: number
  private readonly balls: number
  private readonly crest: number
  /** Speed of the pelvis at take-off that lets the centre of mass leave at the planned one. */
  private readonly climbs = { stand: 0, stride: 0 }
  private since = 0
  private known = false

  constructor(body: Body, still: Figure, run: Gait) {
    this.body = body
    const { own } = this
    body.pose(copyFigure(own, still))
    this.rest = body.centre(c).z
    this.balls = still.ankle[0].z + 0.72 * body.shoe.ball
    // On the balls of both feet with the legs almost straight, just before letting go.
    const m: Moment = { stage: 'load', kind: 'stand', time: 1, length: 1, foot: 0 }
    this.shape(own, m)
    this.roll(own, m)
    for (let i = 0; i < 4; i++) {
      own.pelvis.y = this.tallest(own, 0)
      this.balance(own, this.balls, 1)
    }
    this.crest = own.pelvis.y
    for (const kind of ['stand', 'stride'] as const) {
      const T = (2 * plans[kind].spring) / gravity
      const over = (u: number) => {
        if (kind === 'stand') copyFigure(own, still)
        else sampleGait(own, run, run.planted + u * (0.5 - run.planted))
        this.hang(own, { stage: 'air', kind, time: u * T, length: T, foot: 0 })
        body.pose(own)
        return body.centre(c).y - own.pelvis.y
      }
      this.climbs[kind] = plans[kind].spring - (over(0.08) - over(0)) / (0.08 * T)
    }
  }

  private hip(f: Figure, s: Side, out: THREE.Vector3) {
    const { joints, legs } = this.body
    return out.copy(joints[legs[s].a].rest).sub(joints[0].rest).applyQuaternion(f.hips).add(f.pelvis)
  }
  /** Pelvis height at which this leg is almost straight over its ankle. */
  tallest(f: Figure, s: Side, a = f.ankle[s], share = straight) {
    const hip = this.hip(f, s, h), dx = a.x - hip.x, dz = a.z - hip.z
    return a.y + Math.sqrt(Math.max(0.05, (share * this.body.leg) ** 2 - dx * dx - dz * dz)) - hip.y + f.pelvis.y
  }

  // --- trunk and arms, the same way in every stage
  shape(f: Figure, m: Moment) {
    const both = m.kind === 'stand', table: Table = both ? stand : leap, x = step(m, table), w = share(m, this.quick), swap = !both && m.foot === 1
    if (w <= 0) return
    for (const [part, rows] of [[f.hips, table.hips], [f.chest, table.chest], [f.head, table.head]] as const) {
      pick(rows, x, row)
      if (swap) { row[1] *= -1; row[2] *= -1 }
      // Standing captures are measured from quiet standing, leaps from upright.
      if (both) part.premultiply(turned(row, w))
      else part.slerp(turned(row, 1), w * taste.trunk)
    }
    pick(table.upper, x, up); pick(table.fore, x, fore); pick(table.wide, x, wide)
    // The arms hang from the trunk as it is now.
    const { body } = this, hip = body.joints[body.legs[0].a].rest
    body.trunk(f)
    for (const s of sides) {
      const i = swap ? 1 - s : s, sign = s ? -1 : 1, k = both ? w : w * taste.arms, a = f.upper[s], b = f.fore[s], { la, lb } = body.arms[s], from = body.armRoot(s)
      const out = a.x * sign + 0.3 * w * Math.sin(Math.max(0, wide[i])), bent = lerp(Math.atan2(b.z, -b.y), fore[i], k)
      hang(a, lerp(Math.atan2(a.z, -a.y), up[i], k), out, 1, sign)
      // A raised forearm points a little inward, but only ahead of the body. Beside it the hand passes clear of the clothes.
      const front = lerp(b.x * sign, -0.14, k * smoothstep(bent, 0.7, 1.5))
      const wrist = (body.flank('Hips', sign * hip.x, hip.y, c).x - from.x) * sign + body.hang.wrist + clear - hip.x, beside = lerp(b.x * sign, wrist / lb - (la / lb) * a.x * sign, w)
      hang(b, bent, lerp(Math.max(front, beside), front, smoothstep(from.z + la * a.z + lb * Math.sin(bent) - f.pelvis.z, 0.1, 0.28)), 1, sign)
    }
    f.curl = lerp(f.curl, 0.5, w)
    // The tail is pressed down by the push and the landing, and floats while falling.
    const { time: t, length: T } = m, low = -0.04, high = 0.26
    const tail = m.stage === 'load' ? low * smoothstep(t, T - 0.2, T)
      : m.stage === 'air' ? lerp(low, high, smoothstep(t / T, 0.15, 1))
      : high * (1 - smoothstep(t, 0, 0.17)) - 0.08 * Math.sin(Math.PI * clamp((t - 0.09) / 0.3, 0, 1))
    f.hair = lerp(f.hair, tail, w)
  }

  // --- on the ground
  /** The press: remember how the pelvis moves, to begin the crouch from there. */
  press(speed: number) {
    this.trail = lerp(trailing, taste.trail, smoothstep(speed, 1, 2.6))
    this.y0 = this.y
    this.climb0 = this.climb
    this.ahead0 = this.ahead
  }
  /** Pelvis height while crouching, pushing and landing. `base` is its height without the jump. */
  height(m: Moment, base: number) {
    const L = this.body.leg, [crouch, land] = deep[m.kind]
    if (m.stage === 'load') {
      const push = Math.min(plans[m.kind].push, m.length / 2), low = m.length - push, bottom = this.body.joints[0].rest.y - crouch * L
      return m.time < low ? arc(m.time, low, this.y0, this.climb0, bottom, 0) : arc(m.time - low, push, bottom, 0, m.kind === 'stand' ? this.crest : this.peak, this.climbs[m.kind])
    }
    return base - (m.time < absorb ? arc(m.time, absorb, this.y0, this.climb0, land * L, 0) : arc(m.time - absorb, m.length - absorb, land * L, 0, 0, 0))
  }
  /** Both shoes roll onto the ball before take-off and back onto the heel after touch-down. */
  roll(f: Figure, m: Moment) {
    const tip = pick(stand.pitch, step(m, stand), row)[0]
    if (Math.abs(tip) < 1e-4) return
    for (const s of sides) this.tiptoe(f, s, tip)
  }
  /** Tip a shoe that stands on the ground, about the place where it would lie flat. */
  private tiptoe(f: Figure, s: Side, tip: number) {
    const { body } = this, toe = bend(tip), splay = splayOf(f.foot[s]), rolled = this.rolled(tipOf(f.foot[s]), f.toe[s]) - this.rolled(tip, toe)
    f.ankle[s].x += Math.sin(splay) * rolled
    f.ankle[s].z += Math.cos(splay) * rolled
    f.ankle[s].y = -body.solePoint(body.lowest(tip, toe), tip, toe, spot).y
    lay(f.foot[s], splay, tip)
    f.toe[s] = toe
  }
  /** How far the touching point of a tipped shoe is ahead of where it is, from the ankle, when the shoe lies flat. */
  private rolled(tip: number, toe: number) {
    const { body } = this, i = body.lowest(tip, toe)
    return body.solePoint(i, tip, toe, spot).z - body.solePoint(i, 0, 0, spot).z
  }
  /** The shoe that lands out of a walk or run comes down on its ball, then the heel follows. */
  plant(f: Figure, m: Moment) {
    const s = (1 - m.foot) as Side, w = Math.max(0, 1 - m.time / ball.down) ** 2
    if (w > 0) this.tiptoe(f, s, lerp(tipOf(f.foot[s]), ball.tip, w))
  }
  /** The free leg drives up during a push from one foot. `swing` is how far it has left the ground. */
  drive(f: Figure, m: Moment, swing: number) {
    const s = (1 - m.foot) as Side, w = share(m, 1) * swing
    if (w <= 0) return
    const tip = this.limb(f, m, s, limbs[s])
    f.ankle[s].lerp(limbs[s].add(this.hip(f, s, h)), w)
    lay(f.foot[s], splayOf(f.foot[s]), lerp(tipOf(f.foot[s]), tip, w))
  }
  /** The leg that pushed off swings back into the walk or run after touch-down. */
  follow(f: Figure, m: Moment) {
    const l = this.legs[m.foot], foot = f.foot[m.foot], T = rejoin * this.quick
    if (m.time >= T) return
    fade(f.ankle[m.foot], l, m.time, T)
    lay(foot, splayOf(foot), tipOf(foot) + arc(m.time, T, l.overTip, l.overSpin, 0, 0))
  }
  /** How far ahead the centre of mass should be over two planted feet: over the balls to push, then back over the middle. */
  poise(m: Moment) {
    return m.stage === 'load' ? lerp(this.ahead0, this.balls, smootherstep(m.time, 0.05, m.length)) : lerp(this.end.z, this.rest, smootherstep(m.time, 0.02, m.length * 0.85))
  }
  /** Solve the pose with the hips moved back or forth until the body balances there. */
  balance(f: Figure, z: number, share: number) {
    const { body } = this
    body.pose(f)
    if (share <= 0) return
    for (let i = 0; i < 2; i++) {
      f.pelvis.z += (z - body.centre(c).z) * 1.2 * share
      body.pose(f)
    }
  }

  // --- in the air
  /** Ankle from the hip joint by the capture, over the pose `f` before the trunk is shaped. Returns the tip of the shoe. */
  private limb(f: Figure, m: Moment, s: Side, out: THREE.Vector3) {
    const L = this.body.leg
    out.copy(f.ankle[s]).sub(this.hip(f, s, h))
    if (m.kind === 'stand') {
      pick(stand.leg, step(m, stand), row)
      out.y = row[0] * L
      out.z = row[1] * L
      return pick(stand.pitch, step(m, stand), row)[0]
    }
    const lead = s !== m.foot, w = lead ? taste.lead : this.trail
    pick(lead ? leap.lead : leap.trail, step(m, leap), row)
    out.y = lerp(out.y, row[0] * L, w)
    out.z = lerp(out.z, row[1] * L, w)
    return lerp(tipOf(f.foot[s]), row[2], w)
  }
  private hang(f: Figure, m: Moment) {
    const u = m.time / m.length, close = smoothstep(u, 0.25, 1), T = 0.65 * m.length, tips = sides.map((s) => this.limb(f, m, s, limbs[s])), splays = sides.map((s) => splayOf(f.foot[s]))
    this.shape(f, m)
    for (const s of sides) {
      const l = this.legs[s], ankle = f.ankle[s].copy(limbs[s])
      fade(ankle, l, m.time, T)
      ankle.addScaledVector(l.aim, close)
      // The knee comes close to straight as the shoe lets go, but never locks.
      const far = ankle.length() / this.body.leg, most = 0.97, give = 0.024
      if (far > most) ankle.multiplyScalar((most + give * (1 - Math.exp((most - far) / give))) / far)
      ankle.add(this.hip(f, s, h))
      const tip = tips[s] + arc(m.time, T, l.overTip, l.overSpin, 0, 0) + l.aimTip * close
      lay(f.foot[s], splays[s] + l.splay * (1 - smoothstep(u, 0, 0.8)), tip)
      f.toe[s] = l.toe * (1 - smoothstep(m.time, 0, 0.12)) + bend(tip) * smoothstep(u, 0.8, 1) * (m.kind === 'stand' || s !== m.foot ? 1 : 0)
    }
  }
  /**
   * Take-off. `under` gives the pose beneath the jump at a share of the flight. Returns how much lower the body's
   * centre is at touch-down: `fold` with both feet, otherwise what the leg that lands needs.
   */
  leave(f: Figure, kind: Kind, T: number, fold: number, under: (out: Figure, u: number) => Figure) {
    const { body, legs, own } = this, m: Moment = { stage: 'air', kind, time: 0, length: T, foot: this.foot }
    body.centre(this.start)
    const tips = [0, 0]
    for (const u of [0, 0.05]) {
      m.time = u * T
      under(own, u)
      for (const s of sides) {
        const l = legs[s], tip = this.limb(own, m, s, limbs[s])
        if (!u) {
          l.at.copy(f.ankle[s]).sub(this.hip(f, s, h))
          l.over.copy(l.at).sub(limbs[s])
          l.overTip = tipOf(f.foot[s]) - tip
          l.toe = f.toe[s]
          l.splay = splayOf(f.foot[s]) - splayOf(own.foot[s])
          first[s].copy(limbs[s])
          tips[s] = tip
        } else {
          l.overRate.copy(limbs[s]).sub(first[s]).divideScalar(-m.time).add(l.rate)
          l.overSpin = l.spin - (tip - tips[s]) / m.time
        }
      }
    }
    // Where the shoes have to be when the body has come down, and how the legs must reach for it.
    m.time = T
    for (const l of legs) { l.aim.set(0, 0, 0); l.aimTip = 0 }
    under(own, 1)
    const { goal } = this, landing = kind === 'stand' ? sides : [(1 - this.foot) as Side], tipGoal = [0, 0]
    for (const s of sides) goal[s].copy(own.ankle[s])
    if (kind === 'stand') this.roll(own, { ...m, stage: 'land', time: 0 })
    else this.plant(own, { ...m, stage: 'land', time: 0 })
    for (const s of landing) {
      const tip = (tipGoal[s] = tipOf(own.foot[s])), toe = bend(tip)
      goal[s].copy(own.ankle[s]).setY(-body.solePoint(body.lowest(tip, toe), tip, toe, spot).y)
    }
    for (let i = 0; i < 5; i++) {
      this.hang(under(own, 1), m)
      body.pose(own)
      body.centre(this.end)
      if (kind === 'stand') v.set(0, this.start.y - fold - this.end.y, this.balls - this.end.z)
      else v.set(0, this.tallest(own, landing[0], goal[landing[0]], ready) - own.pelvis.y, 0)
      this.end.add(v)
      for (const s of landing) {
        legs[s].aim.add(goal[s]).sub(own.ankle[s]).sub(v)
        legs[s].aimTip += tipGoal[s] - tipOf(own.foot[s])
      }
    }
    return this.start.y - this.end.y
  }
  /** One instant of the flight. `rise` is the height of the body's centre over take-off, from the ground below now. */
  fly(f: Figure, m: Moment, rise: number) {
    const { body } = this
    this.hang(f, m)
    body.pose(f)
    v.copy(this.start).lerp(this.end, m.time / m.length)
    v.y = this.start.y + rise
    v.sub(body.centre(c))
    f.pelvis.add(v)
    for (const s of sides) f.ankle[s].add(v)
    body.shift(v)
  }
  /** Touch-down. `now` and `soon` are the poses that take over, `dt` apart. */
  touch(f: Figure, kind: Kind, now: Figure, soon: Figure, dt: number) {
    this.y0 = now.pelvis.y - f.pelvis.y
    this.climb0 = (soon.pelvis.y - now.pelvis.y) / dt - this.climb
    if (kind === 'stand') return
    const l = this.legs[this.foot], s = this.foot, tip = tipOf(now.foot[s])
    l.over.copy(f.ankle[s]).sub(now.ankle[s])
    l.overRate.copy(soon.ankle[s]).sub(now.ankle[s]).divideScalar(-dt).add(l.pace)
    l.overTip = tipOf(f.foot[s]) - tip
    l.overSpin = l.spin - (tipOf(soon.foot[s]) - tip) / dt
  }
  /** Forget how the body moved. */
  reset() { this.known = false }
  /** The ground has just become this much lower, all at once. */
  ledge(by: number) {
    this.y += by
    for (const l of this.legs) l.spot.y += by
  }
  /** After every solved pose: how fast the pelvis and the legs are moving. */
  watch(f: Figure, dt: number) {
    this.since += dt
    if (this.known && this.since < 0.004) return
    // The first pose after a reset has nothing to compare with.
    const T = this.known ? this.since : Infinity
    this.since = 0
    this.known = true
    this.climb = (f.pelvis.y - this.y) / T
    this.y = f.pelvis.y
    this.ahead = this.body.centre(c).z
    for (const s of sides) {
      const l = this.legs[s], tip = tipOf(f.foot[s])
      v.copy(f.ankle[s]).sub(this.hip(f, s, h))
      l.rate.copy(v).sub(l.at).divideScalar(T)
      l.at.copy(v)
      l.pace.copy(f.ankle[s]).sub(l.spot).divideScalar(T)
      l.spot.copy(f.ankle[s])
      l.spin = (tip - l.tip) / T
      l.tip = tip
    }
  }
}
