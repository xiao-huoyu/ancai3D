// When a jump happens and how high it goes. This file knows nothing about models, so the
// first-person view can use it while the character is hidden.
//
//   hop.press(speed)       once for each key press
//   hop.update(dt, y)      once a frame, `y` is the height of the ground under the walker
export type Stage = 'ready' | 'load' | 'air' | 'land'
/** From standing with both feet, or from one foot while walking and running. */
export type Kind = 'stand' | 'stride'
export const gravity = 9.81

/**
 * `load` is crouching and pushing off, of which `push` is the way up. `spring` is the upward speed at
 * take-off in m/s, `land` how long the knees need to take up the landing and stand again. After `again`
 * the next press counts.
 */
export const plans = {
  stand: { load: 0.52, push: 0.23, spring: 2.15, land: 0.62, again: 0.3 },
  stride: { load: 0.34, push: 0.17, spring: 1.9, land: 0.5, again: 0.28 },
}
/** Below this speed, in m/s, a jump starts from both feet and lands on the same spot. */
export const standingBelow = 0.45

/** Cubic from height `a` with speed `va` to height `b` with speed `vb`, in `T` seconds. */
export function arc(t: number, T: number, a: number, va: number, b: number, vb: number) {
  const s = Math.min(1, Math.max(0, t / T)), r = 1 - s
  return r * r * ((1 + 2 * s) * a + s * T * va) + s * s * ((1 + 2 * r) * b - r * T * vb)
}

export class Hop {
  stage: Stage = 'ready'
  kind: Kind = 'stand'
  /** Seconds since the stage began, and how long it lasts. */
  time = 0
  length = 0
  /** Length of the stage before this one. */
  before = 0
  /** Ground speed to keep until touch-down, in m/s. */
  speed = 0
  /** Counts the jumps. */
  count = 0
  /** How much lower the body's centre is at touch-down than at take-off, in metres. */
  fold = 0.035
  /** Set by the character on screen: how long until a foot can push off. */
  lead?: (kind: Kind) => number
  /** Set by whoever moves the walker: how much of a way of `far` metres straight ahead is free of walls and railings. */
  room?: (far: number) => number
  /** Set by whoever moves the walker: height of the ground it will be over `t` seconds from now. Times the flight onto a slope or a step. */
  ahead?: (t: number) => number
  /** Set by whoever moves the walker: the way it goes, as a walker's yaw, while the jump decides that and not the keys. */
  heading?: number
  private barred = false
  /** Height of the ground at take-off and now, and how fast it rises under the walker, in m/s. */
  private from = 0
  private ground = 0
  private climb = 0
  /** Upward speed at take-off: that of the push, and on a slope or in front of a step that of the way there as well. */
  private lift = 0
  /** Where the eye was, and how fast it moved, when the crouch began. */
  private eye0 = 0
  private rate0 = 0
  private rate = 0
  private height = 0

  /** Both feet are off the ground. */
  get airborne() { return this.stage === 'air' }
  /** Walker keeps speed and heading: nobody can steer in the air, or turn round while pushing off. */
  get steady() { return this.stage === 'load' || this.stage === 'air' }
  /** How far the eye is above or below its walking height, in metres. */
  get eye() { return this.height }
  /** No jumps while this is set, such as on the bicycle. */
  get locked() { return this.barred }
  set locked(value: boolean) {
    this.barred = value
    if (value) this.cancel()
  }

  /** One key press at a ground speed in m/s. Returns whether a jump begins. In the air, and until the landing is taken up, nothing happens. */
  press(speed = 0) {
    if (this.barred || this.steady || (this.stage === 'land' && this.time < plans[this.kind].again)) return false
    this.kind = speed < standingBelow ? 'stand' : 'stride'
    this.speed = this.kind === 'stand' ? 0 : speed
    this.fold = 0.035
    this.enter('load', this.lead?.(this.kind) ?? plans[this.kind].load)
    this.eye0 = this.height
    this.rate0 = this.rate
    this.count++
    return true
  }
  /** Forget the jump, such as when mounting the bicycle, taking off to fly or after a teleport. */
  cancel() {
    this.stage = 'ready'
    this.time = this.length = this.before = this.height = this.rate = 0
    this.heading = undefined
  }
  update(dt: number, ground = 0) {
    // A kerb passes underneath within one frame. That is not a slope.
    const climb = dt > 0 ? (ground - this.ground) / dt : 0
    if (Math.abs(climb) < 3) this.climb = climb
    this.ground = ground
    if (this.stage === 'ready') { this.height = this.rate = 0; return }
    this.time += dt
    if (this.stage === 'load' && this.time >= this.length) {
      this.from = ground
      this.lift = Math.max(0.4, plans[this.kind].spring + Math.max(this.climb, this.slope(ground)))
      this.enter('air', 0, this.time - this.length)
      this.length = this.flight()
    }
    if (this.stage === 'air') {
      // The way ahead was known at take-off. If something held the walker up since, the ground that is there counts.
      const due = this.until(ground)
      if (!this.ahead || this.time >= Math.min(due, this.length)) this.length = due
      if (this.time >= this.length) this.enter('land', plans[this.kind].land, this.time - this.length)
    }
    if (this.stage === 'land' && this.time >= this.length) this.enter('ready', 0)
    const height = this.look()
    if (dt > 0) this.rate = (height - this.height) / dt
    this.height = height
  }
  /** Height of the body's centre over its height at take-off, `t` seconds into the flight. Free fall, nothing else. */
  rise(t: number) { return this.lift * t - (gravity / 2) * t * t }
  /** How far the ground has dropped since take-off. */
  get below() { return this.from - this.ground }

  /** How fast the ground rises, at most, to where a jump over level ground would end. Whoever sees a step ahead jumps that much higher. */
  private slope(ground: number) {
    const T = (2 * plans[this.kind].spring) / gravity
    return this.ahead ? Math.min(2, (this.ahead(T) - ground) / T) : -Infinity
  }
  private enter(stage: Stage, length: number, time = 0) {
    this.before = this.length
    this.stage = stage
    this.length = length
    this.time = time
  }
  /** How long the body takes to come down onto its legs over ground of this height: longer off a step, shorter onto one. */
  private until(ground: number) {
    const { lift } = this
    return Math.max(0.06, (lift + Math.sqrt(Math.max(0, lift * lift + 2 * gravity * (this.fold + this.from - ground)))) / gravity)
  }
  /** Set by the character on screen at take-off, from how its leg will land. */
  settle(fold: number) {
    this.fold = fold
    this.length = this.flight()
  }
  /** Seconds from take-off to touch-down along the way ahead. */
  private flight() {
    const { ahead, time } = this, down = (t: number) => t >= this.until(ahead!(t - time)), h = 0.02
    if (!ahead) return this.until(this.ground)
    let t = Math.max(time, this.lift / gravity)
    while (t < 1 && !down(t)) t += h
    for (let k = 0, a = t - h; k < 7; k++) {
      const middle = (a + t) / 2
      if (down(middle)) t = middle
      else a = middle
    }
    return t
  }
  private look() {
    const { time: t, length: T, fold } = this, { push, spring } = plans[this.kind], down = 0.09, tall = 0.09, deep = 0.1
    if (this.stage === 'load') {
      const low = Math.max(T - push, T * 0.5)
      return t < low ? arc(t, low, this.eye0, this.rate0, -down, 0) : arc(t - low, T - low, -down, 0, tall, spring)
    }
    if (this.stage === 'air') return tall + this.rise(t) + this.below
    if (this.stage === 'land') return t < 0.16 ? arc(t, 0.16, tall - fold, this.lift - gravity * this.before - this.climb, -deep, 0) : arc(t - 0.16, T - 0.16, -deep, 0, 0, 0)
    return 0
  }
}
