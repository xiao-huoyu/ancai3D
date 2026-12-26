import { surfaceY } from '../data/minghu'
import * as THREE from 'three'
import type { Walker } from './walker'

// The walking pose and aerial orbit stay parked while the lens moves independently.
export class Flight {
  yaw = 0
  pitch = 0
  private readonly delta = new THREE.Vector3()

  start(yaw: number, pitch: number) {
    this.yaw = yaw
    this.pitch = pitch
  }

  update(dt: number, w: Walker) {
    const { x, z, run } = w.input()
    const up = Number(w.keys.has('KeyE') || w.keys.has('rise') || w.keys.has('Space'))
    const down = Number(
      w.keys.has('KeyQ') || w.keys.has('sink') || w.keys.has('ControlLeft') || w.keys.has('ControlRight'),
    )
    const { camera } = w
    camera.rotation.set(this.pitch, -this.yaw, 0, 'YXZ')
    // Fly along the sightline. Vertical controls always refer to world up and down.
    this.delta.set(x, 0, z).applyQuaternion(camera.quaternion)
    this.delta.y += up - down
    const height = camera.position.y
    const speed = (run ? 3 : 1) * (16 + Math.min(60, Math.max(0, height - 5) * 0.24))
    camera.position.addScaledVector(this.delta.clampLength(0, 1), dt * speed)
    // The snow surface covers the mirrored geometry used to draw the lake.
    camera.position.y = Math.max(0.32 + surfaceY(camera.position.x, camera.position.z), camera.position.y)
  }
}
