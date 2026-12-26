import * as THREE from 'three'
import { Body } from './body'
import { Bicycle } from './bicycle'
import { Cycling, type RideInput } from './cycling'
import { Stride } from './stride'

export const outfits = {
  'male-daily': '男生 · 日常装',
  'male-winter': '男生 · 冬装',
  'female-daily': '女生 · 日常装',
  'female-winter': '女生 · 冬装',
} as const
export type RiderId = keyof typeof outfits

/** One person who can stand, walk, run and ride. Feed it a path. It works out the motion. */
export class Rider {
  readonly id: RiderId
  readonly root = new THREE.Group()
  readonly body: Body
  readonly stride: Stride
  cycling?: Cycling
  private readonly tilted = new THREE.Group()
  private riding = false
  private bicycle?: THREE.Object3D
  /** `person` must be in its rest pose, as loaded. Keep the Rider rather than building it twice. */
  constructor(id: RiderId, person: THREE.Object3D, bicycle?: THREE.Object3D) {
    this.id = id
    this.root.name = id
    this.root.add(this.tilted)
    this.tilted.add(person)
    this.body = new Body(person)
    this.stride = new Stride(this.body)
    if (bicycle) this.lend(bicycle)
  }
  /** Give this person a bicycle of their own. Clones may share geometry and materials. */
  lend(bicycle: THREE.Object3D) {
    this.bicycle = bicycle
    this.tilted.add(bicycle)
    bicycle.visible = false
    this.cycling = new Cycling(this.body, new Bicycle(bicycle), this.id)
  }
  get onBicycle() { return this.riding }
  set onBicycle(value: boolean) {
    if (!this.cycling || value === this.riding) return
    this.riding = value
    this.bicycle!.visible = value
    this.restart()
  }
  /** Still moving, though the path may have come to an end. */
  get busy() { return this.riding ? this.cycling!.busy : this.stride.busy }
  /** Settle at once, such as after being hidden or moved. */
  restart() {
    this.stride.reset()
    this.cycling?.reset()
  }
  /** Position on the ground and heading, where `yaw` turns +Z onto the direction of travel. */
  update(dt: number, position: THREE.Vector3, yaw: number, input?: RideInput) {
    this.root.position.copy(position)
    this.root.rotation.y = yaw
    if (this.riding) {
      this.cycling!.update(dt, position.x, position.z, yaw, input)
      // Lean about the line where the tyres touch the ground.
      this.tilted.rotation.z = -this.cycling!.tilt
      this.tilted.rotation.x = -(input?.slope ?? 0)
    } else {
      this.stride.update(dt, position.x, position.z, yaw, position.y)
      this.tilted.rotation.x = this.tilted.rotation.z = 0
    }
    this.body.commit()
  }
}
