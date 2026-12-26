import { surfaceY } from '../data/minghu'
import * as THREE from 'three'
import type { Pose } from '../data/campus'

// Preserve depth precision across Minghu while staying below the 0.32 m ground clearance.
export const nearPlane = 0.16
export const walkSpeed = 4

export class Walker {
  readonly camera = new THREE.PerspectiveCamera(60, 1, nearPlane, 2500)
  readonly keys = new Set<string>()
  readonly stick = new THREE.Vector2()
  readonly position = new THREE.Vector3()
  yaw = 0
  pitch = 0
  bodyYaw = 0
  sensitivity = 1
  speed = 0
  thirdPerson = false
  showBody = false
  /** Metres per second in third person, at a walk and with Shift. */
  pace: readonly [walk: number, run: number] = [walkSpeed, 2 * walkSpeed]
  private velocity = new THREE.Vector2()
  private gait = 0
  private bob = 0
  private arm = 4.45
  private shoulderPitch = 0

  constructor(
    private canWalk: (x: number, z: number) => boolean,
    spawn: Pose,
  ) {
    this.reset(spawn)
  }

  reset(spawn: Pose) {
    this.stop()
    this.gait = this.bob = 0
    this.yaw = this.bodyYaw = spawn.yaw
    this.pitch = spawn.pitch
    // Compose the initial shoulder view once. Turning by 2π must always close the loop.
    this.shoulderPitch = 0.22 * spawn.pitch - 0.206
    this.position.set(spawn.x, 0, spawn.z)
    this.arm = 4.45
    this.follow(0)
  }

  stop() {
    this.keys.clear()
    this.stick.set(0, 0)
    this.halt()
  }

  halt() {
    this.velocity.set(0, 0)
    this.speed = 0
  }

  get viewPitch() {
    return this.pitch + (this.thirdPerson ? this.shoulderPitch : 0)
  }

  // Past either pole, the projected forward direction is opposite the yaw axis.
  get inverted() {
    return Math.cos(this.viewPitch) < 0
  }

  get heading() {
    return this.yaw + (this.inverted ? Math.PI : 0)
  }

  level() {
    this.yaw = this.heading
    this.pitch = this.thirdPerson ? -this.shoulderPitch : 0
  }

  look(dx: number, dy: number) {
    this.yaw += dx * this.sensitivity * (this.inverted ? -1 : 1)
    this.pitch += dy * this.sensitivity
  }

  input() {
    const held = (key: string) => Number(this.keys.has(key))
    const x = this.stick.x + held('KeyD') - held('KeyA') + held('ArrowRight') - held('ArrowLeft')
    const z = this.stick.y + held('KeyS') - held('KeyW') + held('ArrowDown') - held('ArrowUp')
    const run = held('ShiftLeft') || held('ShiftRight') || this.stick.length() > 0.89
    return { x, z, run }
  }

  update(dt: number) {
    const { x, z, run } = this.input()
    const [walk, fast] = this.thirdPerson ? this.pace : [walkSpeed, 2 * walkSpeed]
    const v = (run ? fast : walk) / Math.max(1, Math.hypot(x, z))
    const ease = 1 - Math.exp(-14 * dt)
    this.velocity.x += (x * v - this.velocity.x) * ease
    this.velocity.y += (z * v - this.velocity.y) * ease
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw),
      { x: vx, y: vz } = this.velocity
    const pos = this.position,
      startX = pos.x,
      startZ = pos.z
    const forward = this.inverted ? vz : -vz
    const moveX = (vx * c + forward * s) * dt,
      moveZ = (vx * s - forward * c) * dt
    // At low frame rates a sprint can cover more than the clearance of a thin obstacle.
    const steps = Math.max(1, Math.ceil(Math.hypot(moveX, moveZ) / 0.25))
    for (let i = 0; i < steps; i++) {
      const nx = pos.x + moveX / steps,
        nz = pos.z + moveZ / steps
      if (this.canWalk(nx, pos.z)) pos.x = nx
      if (this.canWalk(pos.x, nz)) pos.z = nz
    }
    const dx = pos.x - startX,
      dz = pos.z - startZ
    const travel = Math.hypot(dx, dz)
    this.speed = travel / Math.max(dt, 0.001)
    // A stationary third-person character keeps facing the last walking direction.
    if (!this.thirdPerson) this.bodyYaw = this.heading
    else if (this.speed > 0.1) {
      const turn = Math.atan2(dx, -dz) - this.bodyYaw
      this.bodyYaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease
    }
    this.gait += travel * 2.55
    this.bob += (Math.sin(this.gait) * Math.min(this.speed * 0.011, 0.035) - this.bob) * ease
    this.follow(dt)
  }

  // Shorten the follow arm before a wall. Recover smoothly when backing away.
  private follow(dt: number) {
    const { position: p, camera: c } = this
    p.y = surfaceY(p.x, p.z)
    this.showBody = false
    const yaw = this.yaw,
      pitch = this.viewPitch
    c.position.set(p.x, p.y + 1.7 + this.bob, p.z)
    if (this.thirdPerson) {
      const shoulder = THREE.MathUtils.clamp(c.aspect * 0.116, 0.087, 0.165)
      const dx = -Math.sin(yaw - shoulder) * Math.cos(pitch),
        dz = Math.cos(yaw - shoulder) * Math.cos(pitch)
      let length = 4.45
      for (let a = 0.12; a <= length + 0.1; a += 0.16) {
        if (!this.canWalk(p.x + dx * a, p.z + dz * a)) {
          length = Math.max(0, a - 0.16)
          break
        }
      }
      this.arm = Math.min(length, this.arm + (length - this.arm) * (1 - Math.exp(-10 * dt)))
      if (this.arm > 0.88) {
        this.showBody = true
        // Compress the boom near the snow, then blend to eye height at the zenith.
        // The camera stays above ground while the lens can keep rotating over the top.
        const up = Math.sin(pitch)
        const drop = up * this.arm
        const y = drop < 0.8 ? 1.42 - drop : 0.32 + 0.3 * Math.exp((0.8 - drop) / 0.3)
        const height = THREE.MathUtils.lerp(y, 1.7, THREE.MathUtils.smoothstep(up, 0.52, 1))
        c.position.set(p.x + dx * this.arm, p.y + height, p.z + dz * this.arm)
      }
    }
    c.rotation.set(pitch, -yaw, 0, 'YXZ')
  }
}
