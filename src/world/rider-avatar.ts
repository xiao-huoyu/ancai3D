import * as THREE from 'three'
import { Facing } from '../engine/jump-walk'
import { disposeScene, mobileAssets } from '../engine/renderer'
import type { RideInput } from '../riders/cycling'
import type { Hop } from '../riders/hop'
import { outfits, Rider, type RiderId } from '../riders/rider'

export { outfits }
export type Outfit = RiderId
export const defaultOutfit: Outfit = 'male-winter'
export const outfitPairs: readonly (readonly [Outfit, Outfit])[] = [
  ['male-winter', 'female-winter'],
  ['male-daily', 'female-daily'],
]
declare const __OFFLINE_MODELS__: Record<string, string>
/** Metres from the middle of the bicycle to either axle. */
const axle = 0.56

function urlOf(name: string) {
  // Computers always show the full mesh. Phones use the lighter file.
  if (typeof __OFFLINE_MODELS__ !== 'undefined') return __OFFLINE_MODELS__[name]
  const phone = mobileAssets() && name !== 'bicycle' ? 'phone/' : ''
  return import.meta.env.BASE_URL + 'assets/riders/' + phone + name + '.glb'
}

/** Same interface as `Avatar`: outfit, update, caster, dispose. `riding` puts the person on the bicycle, `hop` makes them jump. */
export class RiderAvatar {
  /** Extra control over the bicycle, such as coasting. */
  ride: RideInput = {}
  /** Height of the ground, so that the bicycle stands on both wheels on a slope. */
  heightAt?: (x: number, z: number) => number
  /** Height of the ground under a shoe. On stairs that is the tread, where `heightAt` may be a ramp. */
  treadAt?: (x: number, z: number) => number
  private id: RiderId = defaultOutfit
  private wantsBike = false
  private timing?: Hop
  private rider?: Rider
  private readonly people = new Map<RiderId, Promise<Rider>>()
  private bicycle?: Promise<THREE.Group>
  private readonly ground = new THREE.Vector3()
  private readonly facing = new Facing()
  /** Files that have arrived. */
  private readonly there = new Set<string>()
  private asked = false
  private shown = false
  private disposed = false
  private turn = 0
  constructor(
    private readonly scene: THREE.Scene,
    private readonly failed: () => void,
    private readonly receiveSun: (material: THREE.Material) => void,
    /** Told what is being loaded, and with nothing once it is there. */
    private readonly loading?: (what?: string) => void,
  ) {}
  get outfit() {
    return this.id
  }
  set outfit(id: RiderId) {
    if (id === this.id && this.rider) return
    this.id = id
    void this.dress()
  }
  get riding() {
    return this.wantsBike
  }
  set riding(value: boolean) {
    if (value === this.wantsBike) return
    this.wantsBike = value
    if (this.timing) this.timing.locked = value
    void this.dress()
  }
  /** The person sits on the bicycle now. Before that it is still being loaded. */
  get mounted() {
    return !!this.rider?.onBicycle
  }
  /** The body still moves after the walker has stopped, such as for a last step. */
  get busy() {
    return this.shown && !!this.rider?.busy
  }
  /** When the walker jumps. Update it before this avatar, once a frame. Nobody jumps on the bicycle. */
  get hop() {
    return this.timing
  }
  set hop(hop: Hop | undefined) {
    this.timing = hop
    if (hop) hop.locked = this.wantsBike
    if (this.rider && this.shown) this.rider.stride.hop = hop
  }
  /** Passed to campus.update(). It draws the shadow of the current pose. */
  get caster() {
    return this.shown ? this.ground : undefined
  }
  /** The current rider, for tools and tests. */
  get current() {
    return this.rider
  }

  private async read(name: string) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
    const { scene, parser } = await new GLTFLoader().loadAsync(urlOf(name)), parts: THREE.Mesh[] = []
    scene.traverse((part) => part instanceof THREE.Mesh && parts.push(part))
    for (const part of parts) {
      // Joints move the surface away from its resting bounds.
      part.frustumCulled = false
      for (const mat of [part.material].flat()) this.receiveSun(mat)
      const { shadow } = part.geometry.userData as { shadow?: number }
      if (shadow === undefined) {
        part.layers.enable(2)
        continue
      }
      // The moving shadow uses the same vertices and bones, but only 8000 of the triangles.
      const light = part.clone(false), { position, skinIndex, skinWeight } = part.geometry.attributes
      light.geometry = new THREE.BufferGeometry().setIndex(await parser.getDependency('accessor', shadow))
      for (const [key, data] of Object.entries({ position, skinIndex, skinWeight })) light.geometry.setAttribute(key, data)
      light.layers.set(2)
      part.add(light)
    }
    this.there.add(name)
    return scene
  }
  private async dress() {
    const turn = ++this.turn, id = this.id
    this.asked = true
    try {
      let person = this.people.get(id)
      if (!person) this.people.set(id, (person = this.read(id).then((scene) => new Rider(id, scene))))
      if (this.wantsBike) this.bicycle ??= this.read('bicycle')
      this.loading?.(!this.there.has(id) ? outfits[id].replace(' · ', '') : this.wantsBike && !this.there.has('bicycle') ? '青桔单车' : undefined)
      const rider = await person, bicycle = await this.bicycle
      if (turn !== this.turn || this.disposed) return
      this.loading?.()
      if (bicycle && !rider.cycling) rider.lend(bicycle.clone(true))
      if (rider !== this.rider) {
        if (this.rider) {
          this.scene.remove(this.rider.root)
          this.rider.stride.hop = undefined
        }
        this.rider = rider
        rider.root.visible = this.shown
        rider.stride.ground = this.treadAt
        rider.restart()
        if (this.shown) rider.stride.hop = this.timing
        this.scene.add(rider.root)
      }
      rider.onBicycle = this.wantsBike
    } catch {
      if (turn !== this.turn || this.disposed) return
      this.people.delete(id)
      this.bicycle = undefined
      // The next look at the person tries again.
      this.asked = false
      this.loading?.()
      this.failed()
    }
  }
  update(dt: number, position: THREE.Vector3, bodyYaw: number, _speed: number, visible: boolean) {
    const { rider } = this
    if (!rider) {
      this.shown = false
      if (visible && !this.asked) void this.dress()
      return
    }
    if (visible && !this.shown) {
      rider.restart()
      this.facing.reset(bodyYaw)
    }
    if (visible !== this.shown) rider.stride.hop = visible ? this.timing : undefined
    this.shown = rider.root.visible = visible
    if (!visible) return
    this.ground.copy(position)
    if (rider.onBicycle && this.heightAt) {
      const s = Math.sin(bodyYaw) * axle, c = Math.cos(bodyYaw) * axle
      const front = this.heightAt(position.x + s, position.z - c), rear = this.heightAt(position.x - s, position.z + c)
      this.ground.y = (front + rear) / 2
      this.ride.slope = Math.atan2(front - rear, 2 * axle)
    }
    // The walker faces north at yaw 0. The models face +Z.
    rider.update(dt, this.ground, Math.PI - this.facing.update(dt, bodyYaw, this.timing), this.ride)
  }
  dispose() {
    this.disposed = true
    this.turn++
    if (this.rider) this.scene.remove(this.rider.root)
    for (const part of [...[...this.people.values()].map((p) => p.then((rider) => rider.root)), this.bicycle]) void part?.then(disposeScene, () => {})
    this.people.clear()
    this.rider = undefined
  }
}
