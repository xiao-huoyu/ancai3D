import * as THREE from 'three'
import { byId, places, siteOf, startPlace, viewpoint, type Place, type Pose } from '../data/campus'
import { exterior } from '../data/exteriors'
import { surfaceY } from '../data/minghu'
import { tourAt, tourDuration } from './tour'
import { nearPlane, Walker } from './walker'
import { Flight } from './flight'

export type Mode = 'first' | 'third' | 'bird' | 'fly'
const clamp = THREE.MathUtils.clamp
export const modeName = { first: '第一人称', third: '第三人称', bird: '高空鸟瞰', fly: '自由飞行' }
const tmp = new THREE.Vector3()

export class Guide {
  walker: Walker
  mode: Mode = 'first'
  current: Place = startPlace
  private playing = false
  private starting = false
  tourTime = 0
  private orbit = { yaw: 0, tilt: 1.05, zoom: 1, x: 0, z: 50 }
  private subject?: ReturnType<typeof exterior>
  private onFoot = startPlace
  private readonly flight = new Flight()
  returnMode: Exclude<Mode, 'fly'> = 'first'
  private transition?: { time: number; apply: () => void }
  private viewTween?: { time: number; pos: THREE.Vector3; rot: THREE.Quaternion }
  private baseFov = 60
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  fade = 0
  constructor(canWalk: (x: number, z: number) => boolean) {
    this.walker = new Walker(canWalk, this.destination(startPlace))
  }
  get bird() {
    return this.mode === 'bird'
  }
  get inspecting() {
    return this.bird && !!this.subject
  }
  get focusPoint() {
    return this.inspecting ? this.orbit : this.flying ? this.camera.position : this.walker.position
  }
  get flying() {
    return this.mode === 'fly'
  }
  get touring() {
    return this.playing || this.starting
  }
  get animating() {
    return this.touring || this.moving || !!this.viewTween
  }
  get camera() {
    return this.walker.camera
  }
  private get pitch() {
    return this.flying ? this.flight.pitch : this.bird ? -this.orbit.tilt : this.walker.viewPitch
  }
  private get rawYaw() {
    return this.flying ? this.flight.yaw : this.bird ? this.orbit.yaw : this.walker.yaw
  }
  get yaw() {
    return this.rawYaw + (this.inverted ? Math.PI : 0)
  }
  get inverted() {
    return Math.cos(this.pitch) < 0
  }
  get needsLevel() {
    return this.bird
      ? this.inverted || Math.sin(this.orbit.tilt) < (this.inspecting ? 0.06 : 0.25)
      : Math.cos(this.pitch) < 0.18
  }
  get moving() {
    return !!this.transition
  }
  private destination(p: Place) {
    return viewpoint(p, innerWidth / innerHeight < 0.75)
  }
  resized() {
    this.baseFov = this.camera.fov
  }
  turn(dx: number, dy: number) {
    if (this.moving) return
    this.stopTour()
    if (!this.bird && !this.flying) return this.walker.look(dx, dy)
    const view = this.flying ? this.flight : this.orbit
    view.yaw += dx * this.walker.sensitivity * (this.inverted ? -1 : 1)
    if (this.bird) this.orbit.tilt -= dy * this.walker.sensitivity
    else this.flight.pitch += dy * this.walker.sensitivity
  }
  level() {
    if (this.moving) return
    this.stopTour()
    this.viewTween = undefined
    if (this.flying) return this.flight.start(this.yaw, 0)
    if (this.bird) {
      this.orbit.yaw = this.yaw
      this.orbit.tilt = this.subject?.tilt ?? 1.05
    } else this.walker.level()
  }
  zoom(factor: number) {
    if (this.inspecting) this.orbit.zoom = clamp(this.orbit.zoom * factor, 0.24, 5)
    else if (this.bird) this.orbit.zoom = clamp(this.orbit.zoom * factor, 0.68, 13)
  }
  pan(dx: number, dz: number) {
    const o = this.orbit,
      c = Math.cos(o.yaw),
      s = Math.sin(o.yaw),
      step = (this.subject ? this.subject.span / 1000 : 1) / o.zoom
    o.x += (dx * c - dz * s) * step
    o.z += (dx * s + dz * c) * step
    if (!this.inspecting) {
      o.x = clamp(o.x, -360, 360)
      o.z = clamp(o.z, -565, 520)
    }
  }
  setMode(mode: Mode) {
    this.stopTour()
    if (this.mode === mode) {
      if (this.inspecting) this.overview()
      return
    }
    if (!this.bird && !this.flying) this.onFoot = this.current
    this.transition = undefined
    this.fade = 0
    const leavingFlight = this.flying
    if (mode === 'fly' && this.mode !== 'fly') {
      this.returnMode = this.mode
      this.flight.start(this.rawYaw, this.pitch)
      this.walker.halt()
    }
    if (leavingFlight) {
      this.walker.keys.delete('rise')
      this.walker.keys.delete('sink')
      this.walker.keys.delete('KeyQ')
      this.walker.keys.delete('KeyE')
      this.walker.keys.delete('Space')
      this.walker.keys.delete('ControlLeft')
      this.walker.keys.delete('ControlRight')
    }
    if (!leavingFlight && mode !== 'fly' && mode !== 'bird' && !this.bird && !this.reduced) {
      this.viewTween = { time: 0, pos: this.camera.position.clone(), rot: this.camera.quaternion.clone() }
    } else this.viewTween = undefined
    this.mode = mode
    this.walker.thirdPerson = mode === 'third'
    if (this.bird) {
      this.walker.stop()
      if (!leavingFlight || this.returnMode !== 'bird') this.overview()
    } else if (!this.flying && this.subject) {
      this.current = this.onFoot
      this.subject = undefined
    }
  }
  private overview() {
    this.subject = undefined
    Object.assign(this.orbit, { yaw: 0, tilt: 1.05, zoom: 1, x: 0, z: 50 })
  }
  get angleIndex() {
    return this.subject?.index ?? 0
  }
  inspect(p: Place, index = 0) {
    this.setMode('bird')
    this.transition = undefined
    this.fade = 0
    this.current = p
    this.subject = exterior(p, index)
    const { x, z, yaw, tilt } = this.subject
    Object.assign(this.orbit, { x, z, yaw, tilt, zoom: 1 })
  }
  focus(p: Place) {
    if (this.inspecting) return this.inspect(p)
    this.current = p
    if (this.bird) {
      this.orbit.x = siteOf(p).x
      this.orbit.z = siteOf(p).z
      this.orbit.zoom = 4
    }
  }
  stopTour() {
    this.playing = false
    if (this.starting) {
      this.starting = false
      this.transition = undefined
      this.fade = 0
    }
  }
  go(p: Place, tour = false, pose?: Pose) {
    this.stopTour()
    this.viewTween = undefined
    this.walker.stop()
    this.current = p
    this.starting = tour
    this.tourTime = 0
    const apply = () => {
      if (this.bird || this.flying || tour) {
        this.mode = 'first'
        this.walker.thirdPerson = false
      }
      this.subject = undefined
      this.walker.reset(pose ?? this.destination(p))
      this.starting = false
      this.playing = tour
    }
    if (this.reduced) apply()
    else this.transition = { time: 0, apply }
  }
  reset() {
    this.transition = undefined
    this.fade = 0
    this.stopTour()
    this.current = startPlace
    this.viewTween = undefined
    if (this.flying) this.mode = 'first'
    this.walker.reset(this.destination(startPlace))
    this.onFoot = startPlace
    this.overview()
  }
  update(dt: number) {
    const cam = this.camera,
      w = this.walker
    if (this.transition) {
      const tr = this.transition,
        t = tr.time
      tr.time += dt / 0.75
      if (t < 0.5 && tr.time >= 0.5) tr.apply()
      this.fade = THREE.MathUtils.smoothstep(Math.min(tr.time, 1 - tr.time), 0, 0.435)
      if (tr.time >= 1) this.transition = undefined
    }
    const fov = (this.bird ? clamp(this.baseFov, 56, 76) : this.baseFov) - this.fade * 9
    // Move the depth range with a distant observer so buildings stay visible
    // beyond the usual sky radius, without losing precision at walking height.
    const distance = this.flying ? Math.max(cam.position.y - 50, cam.position.length() - 800) : 0
    const near = this.bird
      ? this.subject
        ? clamp(this.subject.span / (280 * this.orbit.zoom), nearPlane, 0.76)
        : 0.88
      : Math.max(nearPlane, distance / 500)
    const far = this.bird || this.flying ? Math.max(5500, distance + 3500) : 2500
    if (cam.fov !== fov || cam.near !== near || cam.far !== far) {
      cam.fov = fov
      cam.near = near
      cam.far = far
      cam.updateProjectionMatrix()
    }
    // Off-axis entry lens: keep the six characters to the left of the
    // clear walking lane. Only translation can relax it, never a mouse drag.
    // A stationary 360° turn therefore keeps an identical projection.
    const here = this.flying ? cam.position : w.position
    const origin = this.destination(startPlace)
    const range = Math.hypot(here.x - origin.x, here.z - origin.z, Math.max(0, here.y - 2))
    const entry = this.bird ? 0 : 1 - THREE.MathUtils.smoothstep(range, 1, 19)
    if (entry > 0) {
      const width = cam.aspect * Math.tan(THREE.MathUtils.degToRad(this.baseFov * .5))
      const bias = .32 - .144 * THREE.MathUtils.smoothstep(width, .6, 1.18)
      const zoom = 1 - entry * (1 - Math.min(1, width/.718))
      if (cam.zoom !== zoom || !cam.view?.enabled || cam.view.offsetX !== -cam.aspect*bias*entry) {
        cam.zoom = zoom
        cam.setViewOffset(cam.aspect, 1, -cam.aspect*bias*entry, 0, cam.aspect, 1)
      }
    } else if (cam.view?.enabled) {
      cam.zoom = 1
      cam.clearViewOffset()
    }
    if (this.flying) return this.flight.update(dt, w)
    if (this.bird) {
      const held = (a: string, b: string) => Number(w.keys.has(a) || w.keys.has(b))
      const step = 630 * dt
      this.pan(
        (held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')) * step,
        (held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp')) * step,
      )
      const o = this.orbit
      const shot = this.subject
      const slope = Math.tan(THREE.MathUtils.degToRad(cam.fov * 0.5))
      // Preserve the full facade on portrait phones without over-zooming on ultrawide screens.
      const margin = 0.6 + 0.22 * THREE.MathUtils.smoothstep(cam.aspect, 0.6, 1.4)
      const distance = shot
        ? shot.span * (0.24 + margin / (slope * Math.min(1.5, cam.aspect)))
        : Math.max(1390, 350 + 485 / (slope * cam.aspect))
      // The stone sits well in front of Hongde's stairway. Allow for the
      // angle controls at the bottom on landscape displays only.
      const front =
        this.current.id === 'hongde' && shot?.index === 1
          ? THREE.MathUtils.smoothstep(cam.aspect, 1, 1.4) * THREE.MathUtils.smoothstep(innerWidth, 940, 1024)
          : 0
      const r = (distance + 4.5 * front) / o.zoom
      const ground = r * Math.cos(o.tilt)
      // Use the orbit angles directly. lookAt flips the horizon at a vertical sightline.
      // Only the boom height is bounded, so a complete pitch turn never goes below the map.
      const x = o.x - Math.sin(o.yaw) * ground,
        z = o.z + Math.cos(o.yaw) * ground
      const height = Math.max(
        shot ? 0.32 + surfaceY(x, z) : 56,
        (shot?.y ?? 0) - 1.68 * front + r * Math.sin(o.tilt),
      )
      cam.position.set(x, height, z)
      cam.rotation.set(-o.tilt, -o.yaw, 0, 'YXZ')
      return
    }
    if (this.playing) {
      this.tourTime = Math.min(tourDuration, this.tourTime + dt)
      const frame = tourAt(this.tourTime / tourDuration)
      this.current = byId[frame.id]
      const blend = 1 - Math.exp(-4.4 * dt)
      frame.yaw = w.yaw + Math.atan2(Math.sin(frame.yaw - w.yaw), Math.cos(frame.yaw - w.yaw)) * blend
      frame.pitch = w.pitch + (frame.pitch - w.pitch) * blend
      w.reset(frame)
      if (this.tourTime >= tourDuration) this.stopTour()
    } else w.update(dt)
    if (this.viewTween) {
      const v = this.viewTween
      const k = THREE.MathUtils.smoothstep((v.time += dt), 0, 0.38)
      cam.position.lerp(v.pos, 1 - k)
      cam.quaternion.slerp(v.rot, 1 - k)
      if (k === 1) this.viewTween = undefined
    }
    if (!this.moving && !this.touring && w.speed > 0.01) {
      // Only switch the active landmark on entering another destination's approach.
      let best = 12
      for (const p of places) {
        const v = this.destination(p)
        const dist = tmp.set(v.x, 0, v.z).distanceTo(w.position)
        if (dist < best) {
          best = dist
          this.current = p
        }
      }
    }
  }
}
