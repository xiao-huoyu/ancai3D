import * as THREE from 'three'
import type { RideInput } from '../riders/cycling'
import type { Walking } from './jump-walk'
import type { Walker } from './walker'

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const toward = (a: number, b: number, d: number) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d))

/** Metres per second when pedalling at ease, and with Shift or the stick pushed right out. One turn of the pedals covers 4.25 m. */
export const cruise = 4.5, sprint = 7
/** Pushed backwards with the feet. */
const backwards = 0.7
/** The supplied bicycle: distance between its axles, and how far its bar turns while riding. */
const wheelbase = 1.12, lock = 0.55
/** How hard a rider leans into a corner, in m/s². It sets how tight a turn is at speed. */
const grip = 2.3
/** Places along the bicycle that need as much room as a walker, in metres ahead of its middle. */
const room = [0.54, 0, -0.54]
/** More than this between the two axles is a stair, not a ramp. */
const step = 0.1

/**
 * Puts the walker on the bicycle without a change inside `Walker`: this wraps its `update`, `input` and `reset`.
 * W pedals, S brakes, and pushes back once it stands. A and D turn the bar and the view follows. With W alone the
 * rider turns to where the view looks, as on foot. Without a key it coasts, and the view is free.
 */
export class RideWalk {
  /** The person asked for the bicycle. Getting off takes until it has stopped. */
  wanted = false
  /** The bicycle is on screen. Until then the walker stays on foot. */
  ready = false
  riding = false
  /** Metres per second, negative when pushed back, and the way it faces, as a walker's yaw. */
  speed = 0
  heading = 0
  /** Hand this to `RiderAvatar.ride`. */
  readonly input: RideInput = { coast: true, steer: 0 }
  private bar = 0
  private still = 0
  private led = 0
  private quiet = false
  /** A way round something: the heading to turn to, and metres left to shuffle to the right. */
  private round?: { yaw: number; aside: number }

  private readonly fits: (x: number, z: number, yaw: number) => boolean

  constructor(
    private readonly walker: Walking & Pick<Walker, 'yaw' | 'bodyYaw' | 'speed' | 'heading' | 'halt'>,
    canWalk: (x: number, z: number) => boolean,
    heightAt?: (x: number, z: number) => number,
    private readonly refused?: () => void,
  ) {
    const walk = walker.update.bind(walker), input = walker.input.bind(walker), put = walker.reset.bind(walker)
    this.fits = (x, z, yaw) => {
      const s = Math.sin(yaw), c = Math.cos(yaw), [front, , rear] = room
      for (const d of room) if (!canWalk(x + s * d, z - c * d)) return false
      return !heightAt || Math.abs(heightAt(x + s * front, z - c * front) - heightAt(x + s * rear, z - c * rear)) < step
    }
    walker.input = () => (this.quiet ? { x: 0, z: 0, run: false } : input())
    walker.reset = (spawn) => {
      put(spawn)
      this.halt()
      if (this.riding && !this.settle(spawn.yaw)) this.heading = walker.bodyYaw = spawn.yaw
    }
    walker.update = (dt) => {
      if (this.wanted && this.ready && !this.riding) this.mount()
      if (!this.riding) return walk(dt)
      if (dt > 0) this.roll(dt, input())
      // The walker itself stands still. It only sets the height and the camera.
      this.quiet = true
      walk(dt)
      this.quiet = false
      walker.speed = Math.abs(this.speed)
      walker.bodyYaw = this.heading
      if (!this.wanted && Math.abs(this.speed) < 0.3) {
        this.halt()
        this.riding = false
      }
    }
  }
  /** Stop at once, such as before a flight. */
  halt() {
    this.speed = this.bar = this.still = this.led = 0
    this.round = undefined
    this.input.steer = 0
  }
  /** Is there room for the bicycle where the walker stands, or a step away? */
  get fitting() {
    return !!this.clear(this.walker.bodyYaw)
  }
  /**
   * Room for both wheels: as few steps away as possible, and as close to `yaw` as possible. Nobody can end up
   * behind a fence, because a walker keeps 36 cm to either side of it.
   */
  private clear(yaw: number) {
    const { x, z } = this.walker.position
    for (const away of [0, 0.2, 0.4, 0.6])
      for (let a = 0; a < Math.PI; a += 0.2)
        for (const side of a ? [1, -1] : [1])
          for (let way = 0; way < (away ? 8 : 1); way++) {
            const u = x + away * Math.sin((way * Math.PI) / 4), w = z + away * Math.cos((way * Math.PI) / 4)
            if (this.fits(u, w, yaw + a * side)) return { x: u, z: w, yaw: yaw + a * side }
          }
  }
  private settle(yaw: number) {
    const { walker } = this, room = this.clear(yaw)
    if (!room) return false
    walker.position.x = room.x
    walker.position.z = room.z
    this.heading = walker.bodyYaw = room.yaw
    return true
  }
  private mount() {
    if (!this.settle(this.walker.bodyYaw)) {
      this.wanted = false
      this.refused?.()
      return
    }
    this.walker.halt()
    this.halt()
    this.riding = true
  }
  private roll(dt: number, { x, z, run }: ReturnType<Walker['input']>) {
    const { walker, wanted } = this
    const push = wanted ? clamp(-z, -1, 1) : 0
    // The middle of the stick is quiet, so that a thumb can hold a straight line.
    const keys = wanted ? Math.sign(x) * clamp((Math.abs(x) - 0.12) / 0.88, 0, 1) : 0
    const off = wrap(walker.heading - this.heading)

    // --- speed
    let v = this.speed
    const drag = 0.25 + 0.03 * v * v
    const slow = keys ? 1 - 0.38 * Math.abs(keys) : lerp(1, 0.45, smoothstep(Math.abs(off), 0.5, 1.6))
    const goal = Math.max(0, push) * (run ? sprint : cruise) * slow
    if (!wanted) v = toward(v, 0, 4.5 * dt)
    else if (push > 0) v = v < goal ? Math.min(goal, v + (v < 0 ? 3 : 1.3) * dt) : Math.max(goal, v - (slow < 1 ? 2 : drag) * dt)
    else if (push < 0) {
      // Braked to a stop. After a moment the feet push it back.
      this.still = v ? 0 : this.still + dt
      if (v > 0) v = Math.max(0, v + push * 3 * dt)
      else if (v < 0 || this.still > 0.35) v = Math.max(backwards * push, v - 0.8 * dt)
    } else v = toward(v, 0, drag * dt)
    this.input.coast = push <= 0 || v > goal + 0.15

    // --- the bar. Just after the keys let go of it the view still follows, so nothing swings back.
    this.led = keys ? 0.5 : Math.max(0, this.led - dt)
    const wish = this.led ? keys : push > 0 ? clamp(this.gap(off) * 1.6, -1, 1) : 0
    const most = Math.min(lock, Math.atan((grip * wheelbase) / Math.max(v * v, 0.01)))
    this.bar = clamp(damp(this.bar, wish * most, 7, dt), -lock, lock)
    // The solver counts to the left.
    this.input.steer = -this.bar

    // --- along the ground, in steps that cannot jump over a post
    const { position } = walker, before = this.heading, steps = Math.max(1, Math.ceil((Math.abs(v) * dt) / 0.2))
    this.speed = v
    if (!push || !wanted) this.round = undefined
    if (this.round) this.shuffle(dt, this.round)
    else
      for (let i = 0; i < steps; i++) {
        const d = (v * dt) / steps, yaw = this.heading + (d * Math.tan(this.bar)) / wheelbase
        const ahead = (a: number) => this.fits(position.x + Math.sin(a) * d, position.z - Math.cos(a) * d, a)
        if (ahead(yaw)) this.heading = yaw
        else if (!ahead(this.heading)) {
          // Held up by a wall, a hedge or a post.
          this.speed = toward(clamp(v, -1, 1), 0, 14 * dt)
          if (push) this.round = this.detour(push, keys || off)
          break
        }
        position.x += Math.sin(this.heading) * d
        position.z -= Math.cos(this.heading) * d
      }
    if (this.led) {
      // Behind the rider again after a look around.
      walker.yaw += wrap(this.heading - before) - off * (1 - Math.exp(-1.2 * dt))
    }
  }
  /** How far to turn towards the view. Along a wall the bicycle keeps straight on until there is a gap. */
  private gap(off: number) {
    const { x, z } = this.walker.position
    const open = (turn: number) => {
      const yaw = this.heading + clamp(turn, -0.5, 0.5)
      return this.fits(x + Math.sin(yaw) * 0.7, z - Math.cos(yaw) * 0.7, yaw)
    }
    if (Math.abs(off) < 0.02 || open(off)) return off
    // Nearly turning round, the other side will do as well.
    return Math.abs(off) > 1.8 && open(-off) ? -off : 0
  }
  /**
   * The smallest change that clears the next 30 cm: first a turn on the spot, then also a step to the side.
   * Both have to be free all the way, or the rider would try the same thing again and again.
   */
  private detour(push: number, side: number) {
    const { x, z } = this.walker.position, first = side < 0 ? -1 : 1, way = push < 0 ? -1 : 1
    for (const by of [0, 0.05, 0.12, 0.2]) {
      const tries = [first, -first].flatMap((turn) => (by ? [by * turn, -by * turn] : [0]).map((aside) => ({ turn, aside, shut: false })))
      for (let a = 0; a < 1.5; a += 0.1)
        for (const it of tries) {
          if (it.shut) continue
          const yaw = this.heading + a * it.turn, s = Math.sin(yaw), c = Math.cos(yaw)
          const free = (d: number) => this.fits(x + c * it.aside + s * d * way, z + s * it.aside - c * d * way, yaw)
          it.shut = !free(0)
          if ((a || by) && [0, 0.02, 0.1, 0.2, 0.3].every(free)) return { yaw, aside: it.aside }
        }
    }
  }
  /** Nearly standing, the rider turns the bicycle under them and steps aside with it. */
  private shuffle(dt: number, round: { yaw: number; aside: number }) {
    const { position } = this.walker, left = wrap(round.yaw - this.heading)
    const turn = clamp(left, -2.2 * dt, 2.2 * dt), slide = clamp(round.aside, -0.5 * dt, 0.5 * dt)
    const yaw = this.heading + turn, x = position.x + Math.cos(yaw) * slide, z = position.z + Math.sin(yaw) * slide
    this.speed = 0
    this.bar = 0
    if (this.fits(x, z, yaw)) {
      this.heading = yaw
      position.x = x
      position.z = z
      round.aside -= slide
      if (turn !== left || round.aside) return
    }
    this.round = undefined
  }
}
