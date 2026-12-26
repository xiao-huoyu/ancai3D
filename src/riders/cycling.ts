import * as THREE from 'three'
import { figure, type Body } from './body'
import { fitFingers, fits, ride, steerLimit, type Bicycle, type Fit } from './bicycle'

// Rides the bicycle along a given path. Wheels roll exactly the distance
// covered, the bar follows the curve, and the pedals rest while coasting.
const { clamp, damp, smoothstep } = THREE.MathUtils
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export interface RideInput {
  /** Force the pedals to rest or turn. Left out, they follow the acceleration. */
  coast?: boolean
  /** Bar angle in radians, positive to the left. Left out, it follows the path. */
  steer?: number
  /** How steep the ground is along the bicycle, in radians, positive uphill. */
  slope?: number
}
export class Cycling {
  readonly fit: Fit
  speed = 0
  /** 1 while the pedals drive the wheel. */
  pedalling = 0
  tilt = 0
  rest = 1
  private push = 0
  private turning = 0
  private time = 0
  private look = 0
  private lastYaw?: number
  private readonly at = new THREE.Vector3()
  private readonly out = figure()
  readonly body: Body
  readonly bike: Bicycle
  constructor(body: Body, bike: Bicycle, name: string) {
    this.body = body
    this.bike = bike
    this.fit = { ...fits[name] }
    this.fit.fingers = fitFingers(body, bike, this.fit)
  }
  /** Rolling, or on the way to standing with a foot on the ground. */
  get busy() { return this.rest < 1 || Math.abs(this.speed) > 0.01 || Math.abs(this.bike.steer) > 0.01 }
  reset() {
    this.lastYaw = undefined
    this.speed = this.push = this.turning = this.pedalling = this.look = 0
    this.rest = 1
    this.tilt = this.fit.stop
  }
  /** `x` and `z` are the ground point below the bottom of the frame, `yaw` turns +Z onto the heading. */
  update(dt: number, x: number, z: number, yaw: number, input: RideInput = {}) {
    const { bike } = this
    if (this.lastYaw === undefined || Math.hypot(x - this.at.x, z - this.at.z) > 2.5) {
      this.reset()
      this.lastYaw = yaw
      this.at.set(x, 0, z)
    }
    dt = Math.max(dt, 1e-4)
    this.time += dt
    const along = (x - this.at.x) * Math.sin(yaw) + (z - this.at.z) * Math.cos(yaw)
    const turned = wrap(yaw - this.lastYaw)
    this.at.set(x, 0, z)
    this.lastYaw = yaw
    const before = this.speed
    this.speed = damp(this.speed, along / dt, 12, dt)
    this.push = damp(this.push, (this.speed - before) / dt, 5, dt)
    this.turning = damp(this.turning, turned / dt, 9, dt)
    const v = Math.abs(this.speed)

    // --- pedals: rest when slowing down, and never turn backwards
    const drive = (input.coast ?? (this.push < -0.35 || v < 0.25)) ? 0 : 1
    this.pedalling = damp(this.pedalling, drive, drive ? 6 : 9, dt)
    if (this.pedalling < 0.004) this.pedalling = 0
    const share = along > 0 ? this.pedalling : 0
    bike.roll(along, share)

    // --- the bar follows the path, and the bicycle leans into it
    const curve = v > 0.3 ? Math.atan((this.turning * bike.wheelbase) / Math.max(v, 0.8)) / 0.92 : this.turning * 0.25
    const steady = this.rest < 0.5 ? 0.012 * Math.sin(this.time * 2.1) * (1 - smoothstep(v, 1, 4)) : 0
    bike.steer = damp(bike.steer, clamp(input.steer ?? curve + steady, -steerLimit, steerLimit), 10, dt)
    const balance = -clamp(Math.atan((v * this.turning) / 9.81), -0.35, 0.35)
    this.rest = moveTo(this.rest, v < 0.35 ? 1 : 0, dt / (v < 0.35 ? 0.6 : 0.55))
    const rest = smoothstep(this.rest, 0, 1)
    // Positive tilt leans left, toward the foot on the ground.
    this.tilt = damp(this.tilt, -balance * (1 - rest) + this.fit.stop * rest, 9, dt)
    this.look = damp(this.look, clamp(this.turning * 0.18, -0.35, 0.35), 5, dt)
    ride(this.body, bike, this.fit, { time: this.time, effort: this.pedalling * (0.55 + clamp(this.push * 0.5, 0, 0.6)), look: this.look, rest, tilt: this.tilt }, this.out)
  }
}
function moveTo(a: number, b: number, d: number) { return a < b ? Math.min(b, a + d) : Math.max(b, a - d) }
