import { Hop } from '../riders/hop'
import type { Walker } from './walker'

/** What a jump needs from the project's `Walker`. */
export type Walking = Pick<Walker, 'position' | 'camera' | 'thirdPerson' | 'input' | 'update' | 'reset'>

/** Turns a heading towards another one, quickly but over a few frames. */
function swing(yaw: number, goal: number, dt: number) {
  const off = Math.atan2(Math.sin(goal - yaw), Math.cos(goal - yaw)), most = dt * Math.max(4, 2.5 * Math.abs(off))
  return Math.abs(off) <= most ? goal : yaw + Math.sign(off) * most
}

/**
 * Lets the walker jump without a change inside `Walker`: this wraps its `update`, `input` and `reset`.
 * While pushing off and in the air, speed and direction stay as they were, whatever happens to the keys.
 * After touch-down they come round to what the keys ask for. The same call runs the clock of the jump
 * and lifts the first-person camera with it.
 */
export class JumpWalk {
  /** Hand this to `RiderAvatar.hop`. */
  readonly hop = new Hop()
  /** As walked: metres per second over the ground, and the way it goes, as a walker's yaw. */
  private speed = 0
  private heading = 0
  /** Speed and heading come from the jump, until they agree again with the walker's own steps. */
  private leading = false
  /** After touch-down: speed still left over from the jump, and how much of the walker's own speed a corner allows. */
  private extra = 0
  private share = 1
  private flew = false
  /** Keys and stick as they were at the press. */
  private held?: ReturnType<Walker['input']>
  private seen = 0

  constructor(walker: Walking, canWalk: (x: number, z: number) => boolean, heightAt?: (x: number, z: number) => number) {
    const { hop } = this, { position, camera } = walker
    const walk = walker.update.bind(walker), input = walker.input.bind(walker), put = walker.reset.bind(walker), cancel = hop.cancel.bind(hop)
    // Whoever ends a jump early, for a flight or a ride, ends its speed too.
    hop.cancel = () => {
      cancel()
      this.leading = this.flew = false
      this.held = undefined
    }
    hop.room = (far) => {
      const a = Math.sin(this.heading), b = -Math.cos(this.heading)
      let way = 0
      for (let next = 0; way < far; way = next) {
        next = Math.min(far, way + 0.25)
        if (!canWalk(position.x + a * next, position.z + b * next)) break
      }
      return way
    }
    if (heightAt) hop.ahead = (t) => {
      const way = hop.room!(this.speed * t)
      return heightAt(position.x + Math.sin(this.heading) * way, position.z - Math.cos(this.heading) * way)
    }
    // A slow frame of a sprint must not carry anyone through a thin obstacle.
    const free = (x: number, z: number, a: number, b: number) => {
      const steps = Math.max(1, Math.ceil(Math.hypot(a, b) / 0.25))
      for (let i = 1; i <= steps; i++) if (!canWalk(x + (a * i) / steps, z + (b * i) / steps)) return false
      return true
    }
    walker.reset = (spawn) => {
      hop.cancel()
      this.speed = 0
      put(spawn)
    }
    // From the press to touch-down the walker runs on as if no key had changed, so that it lands at full speed.
    walker.input = () => this.held ?? input()
    walker.update = (dt) => {
      if (dt <= 0) return walk(dt)
      const { x, z } = position, { steady } = hop
      if (!steady) this.held = undefined
      else if (this.seen !== hop.count) {
        this.seen = hop.count
        this.held = hop.kind === 'stand' ? { x: 0, z: 0, run: false } : input()
        this.leading = true
      }
      walk(dt)
      const dx = position.x - x, dz = position.z - z, own = Math.hypot(dx, dz) / dt, way = own > 0.05 ? Math.atan2(dx, -dz) : this.heading
      if (steady && hop.kind === 'stand') this.speed *= Math.exp(-14 * dt)
      if (!steady && this.leading) {
        if (this.flew) {
          this.extra = this.speed - own
          this.share = 1
        }
        // From standing it sets off anywhere. Otherwise it turns with the body, and brakes for a sharp corner.
        this.heading = hop.kind === 'stand' && this.speed < 0.05 ? way : swing(this.heading, way, dt)
        this.share += (Math.max(0, Math.cos(way - this.heading)) - this.share) * (1 - Math.exp(-6 * dt))
        this.extra *= Math.exp(-6 * dt)
        this.speed = Math.max(0, own * this.share + this.extra)
        if (this.heading === way && Math.abs(this.speed - own) < 0.003) this.leading = false
      }
      this.flew = steady
      if (this.leading) {
        let a = Math.sin(this.heading) * this.speed * dt, b = -Math.cos(this.heading) * this.speed * dt
        if (!free(x, z, a, b)) {
          // Ran into something: slide along it if the walker found a way on, otherwise stop and come straight down.
          const along = Math.cos(way - this.heading), slides = along > 0.7
          this.speed = slides ? Math.min(own, this.speed * along) : 0
          this.extra = this.speed - own * this.share
          if (slides) this.heading = way
          a = slides ? dx : 0
          b = slides ? dz : 0
        }
        // The camera has already followed the walker's own step.
        const y = heightAt ? heightAt(x + a, z + b) : position.y
        camera.position.x += a - dx
        camera.position.y += y - position.y
        camera.position.z += b - dz
        position.set(x + a, y, z + b)
      } else {
        this.speed = own
        this.heading = way
      }
      hop.heading = steady && this.speed > 0.2 ? this.heading : undefined
      hop.update(dt, position.y)
      if (!walker.thirdPerson) camera.position.y += hop.eye
    }
  }
  /** One press of the key or the button. Returns whether a jump begins. */
  press() {
    return this.hop.press(this.speed)
  }
}

/** Heading of the body on screen: that of the walker, but in a jump the way it flies, and after it the body turns over a few steps. */
export class Facing {
  yaw = 0
  private late = false
  reset(yaw: number) {
    this.yaw = yaw
    this.late = false
  }
  update(dt: number, bodyYaw: number, hop?: Hop) {
    const goal = hop?.heading ?? (hop?.steady ? this.yaw : bodyYaw)
    if (hop?.steady) this.late = true
    this.yaw = this.late ? swing(this.yaw, goal, dt) : bodyYaw
    if (this.yaw === bodyYaw && !hop?.steady) this.late = false
    return this.yaw
  }
}
