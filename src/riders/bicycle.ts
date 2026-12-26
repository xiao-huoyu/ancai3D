import * as THREE from 'three'
import { sides, type Body, type Side } from './body'

// The supplied green campus bicycle, regrouped around its measured axles.
type Triple = [number, number, number]
interface Spec {
  wheelRadius: [number, number]
  steerAxis: Triple; steerPivot: Triple; bottomBracket: Triple; seatAxis: Triple
  frontAxle: Triple; rearAxle: Triple
  pedal: Record<'L' | 'R', { centre: Triple; half: Triple }>
  grip: Record<'L' | 'R', { centre: Triple; axis: Triple; radius: number; length: number }>
}
const v = (a: Triple) => new THREE.Vector3(...a)
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1)
/** Chain wheel over sprocket, measured on the chain of the model. */
export const gear = 2.05
export const steerLimit = 0.62

export class Bicycle {
  readonly spec: Spec
  readonly wheelbase: number
  /** On its stand the model lifts the rear tyre 15 mm. Riding drops it back. */
  readonly settle: number
  crank = 0
  steer = 0
  wheel = 0
  stand = 0
  lift = 0
  private readonly node: Record<string, THREE.Object3D> = {}
  private readonly home: Record<string, THREE.Vector3> = {}
  readonly root: THREE.Object3D
  constructor(root: THREE.Object3D) {
    this.root = root
    root.traverse((o) => { if (!(o.name in this.node)) { this.node[o.name] = o; this.home[o.name] = o.position.clone() } })
    this.spec = (this.node.Bicycle.userData.wheelRadius ? this.node.Bicycle : root).userData as Spec
    const { frontAxle, rearAxle, wheelRadius } = this.spec
    this.wheelbase = frontAxle[2] - rearAxle[2]
    this.settle = -Math.asin((rearAxle[1] - wheelRadius[1] - (frontAxle[1] - wheelRadius[0])) / this.wheelbase)
  }
  /** Tail down on both tyres once the stand is up. */
  get pitch() { return this.settle * (1 - this.stand) }
  private settled(p: THREE.Vector3) {
    const f = this.spec.frontAxle, y = p.y - f[1], z = p.z - f[2], c = Math.cos(this.pitch), s = Math.sin(this.pitch)
    return p.set(p.x, y * c - z * s + f[1], y * s + z * c + f[2])
  }
  /** Roll along the ground. A freewheel lets the wheels turn while the pedals rest. */
  roll(distance: number, pedalling: number) {
    const turn = distance / this.spec.wheelRadius[1]
    this.wheel += turn
    this.crank += (turn / gear) * pedalling
  }
  pedal(s: Side, out: THREE.Vector3) {
    const bb = this.spec.bottomBracket
    out.set(...this.spec.pedal[s ? 'R' : 'L'].centre).sub(tmp.set(...bb)).applyAxisAngle(X, this.crank)
    return this.settled(out.add(tmp.set(...bb)))
  }
  /** Angle of a pedal seen from the left: 0 is ahead of the axle, quarter turn is up. */
  pedalAngle(s: Side) {
    this.pedal(s, tmp2).sub(this.settled(tmp.set(...this.spec.bottomBracket)))
    return Math.atan2(tmp2.y, tmp2.z)
  }
  grip(s: Side) {
    const { grip, steerAxis, steerPivot } = this.spec, g = grip[s ? 'R' : 'L'], axis = v(steerAxis), pivot = v(steerPivot)
    return {
      centre: this.settled(v(g.centre).sub(pivot).applyAxisAngle(axis, this.steer).add(pivot)),
      axis: v(g.axis).applyAxisAngle(axis, this.steer).applyAxisAngle(X, this.pitch), radius: g.radius, length: g.length,
    }
  }
  /** Top of the saddle under the sit bones, at the current seat height. */
  seat(out: THREE.Vector3) { return this.settled(out.set(0, 0.854, -0.345).addScaledVector(tmp.set(...this.spec.seatAxis), this.lift)) }
  apply(shoes?: [number, number]) {
    const { node, home, spec } = this
    node.Steering.quaternion.setFromAxisAngle(tmp.set(...spec.steerAxis), this.steer)
    node.FrontWheel.quaternion.setFromAxisAngle(X, this.wheel)
    node.RearWheel.quaternion.setFromAxisAngle(X, this.wheel)
    node.Crank.quaternion.setFromAxisAngle(X, this.crank)
    for (const s of sides) node[s ? 'PedalRight' : 'PedalLeft'].quaternion.setFromAxisAngle(X, (shoes?.[s] ?? 0) - this.crank - (shoes ? this.pitch : 0))
    node.Stand.quaternion.setFromAxisAngle(X, 1.68 * (1 - this.stand))
    tmp.set(...spec.seatAxis)
    node.Saddle.position.copy(home.Saddle).addScaledVector(tmp, this.lift)
    // Only the exposed post stretches. The clamp and the saddle keep their size.
    const post = home.Saddle.distanceTo(home.SeatPost)
    node.SeatPost.scale.setScalar(1)
    node.SeatPost.position.copy(home.SeatPost).addScaledVector(tmp, this.lift * 0.5)
    node.SeatPost.scale.y = 1 + Math.abs(this.lift) / post
    const pitch = this.pitch
    node.Bicycle.quaternion.setFromAxisAngle(X, pitch)
    node.Bicycle.position.set(...spec.frontAxle).multiplyScalar(-1).applyAxisAngle(X, pitch).add(tmp.set(...spec.frontAxle))
  }
}
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3()

/** What differs between riders: seat post height, hip joint above the saddle, reach and lean. */
export interface Fit { lift: number; sit: number; back: number; pelvis: number; lean: number; wide: number; toe: number; splay: number; palm: number; mid: number; stop: number; fingers?: number[][][][] }
/** `stop` is the lean that lets the left toes reach the ground. Fitted by tools/fit.ts: trousers press 14 mm into the saddle, the padded coats 30 mm. */
export const fits: Record<string, Fit> = {
  'male-daily': { lift: 0, sit: 0.105, back: 0, pelvis: 0.115, lean: 0.21, wide: 0.02, toe: 0, splay: 0.2, palm: 0.014, mid: 0.05, stop: 0.15 },
  'male-winter': { lift: 0, sit: 0.11, back: 0.012, pelvis: 0.115, lean: 0.21, wide: 0.02, toe: 0, splay: 0.2, palm: 0.014, mid: 0.05, stop: 0.15 },
  'female-daily': { lift: 0, sit: 0.0765, back: 0.012, pelvis: 0.12, lean: 0.22, wide: 0.03, toe: 0, splay: 0.2, palm: 0.014, mid: 0.02, stop: 0.2 },
  'female-winter': { lift: 0, sit: 0.0725, back: 0.01, pelvis: 0.11, lean: 0.2, wide: 0.02, toe: 0, splay: 0.2, palm: 0.014, mid: 0.02, stop: 0.21 },
}
const hipPos = new THREE.Vector3(), seat = new THREE.Vector3(), ankle = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), basis = new THREE.Matrix4()
const spot = { y: 0, z: 0 }
const saddle = { a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0.075 }, rack = { a: new THREE.Vector3(0.07, 0.675, -0.38), b: new THREE.Vector3(0.07, 0.675, -0.85), r: 0.1 }
const rack2 = { a: new THREE.Vector3(-0.07, 0.675, -0.38), b: new THREE.Vector3(-0.07, 0.675, -0.85), r: 0.1 }

export interface RideState {
  time: number
  /** 0 coasting, 1 pushing the pedals. */
  effort: number
  look: number
  /** 0 riding, 1 stopped with the left toes on the ground. */
  rest?: number
  /** Lean of the whole bicycle, positive to the left. */
  tilt?: number
}
/** Hand pose on the bar, as a rotation from the A-pose. Exported for the grip fitting script. */
export function handOnGrip(body: Body, s: Side, bike: Bicycle, fit: Fit, out: THREE.Quaternion, wrist: THREE.Vector3) {
  const g = bike.grip(s), h = body.hands[s], sign = s ? -1 : 1
  const thumb = g.axis.clone().negate()
  // Back of the hand faces up and outward, as on any swept-back city bar.
  const side = new THREE.Vector3().crossVectors(Y, thumb).normalize().multiplyScalar(sign)
  const up = new THREE.Vector3().crossVectors(thumb, side).multiplyScalar(sign)
  const tilt = 0.42
  const back = up.multiplyScalar(Math.cos(tilt)).addScaledVector(side, Math.sin(tilt)).normalize()
  // A power grip runs diagonally across the palm.
  thumb.applyAxisAngle(back, sign * -0.55)
  const along = new THREE.Vector3().crossVectors(back, thumb).multiplyScalar(sign)
  const now = qa.setFromRotationMatrix(basis.makeBasis(along, back, new THREE.Vector3().crossVectors(along, back)))
  const rest = qb.setFromRotationMatrix(basis.makeBasis(h.along, h.back, new THREE.Vector3().crossVectors(h.along, h.back)))
  out.copy(now).multiply(rest.invert())
  const palm = body.joints[h.fingers[2].joints[0]].rest.distanceTo(body.joints[h.bone].rest)
  wrist.copy(g.centre).addScaledVector(g.axis, -0.02).addScaledVector(along, g.radius + 0.009 - palm).addScaledVector(back, g.radius + fit.palm)
  return g
}
/** Close each finger, one phalanx at a time, until it lies on the rubber. */
export function fitFingers(body: Body, bike: Bicycle, fit: Fit) {
  return sides.map((s) => {
    const wrist = new THREE.Vector3(), hand = new THREE.Quaternion(), g = handOnGrip(body, s, bike, fit, hand, wrist), h = body.hands[s]
    const at = body.joints[h.bone].rest, off = new THREE.Vector3()
    const gap = (p: THREE.Vector3) => { off.copy(p).sub(g.centre); return off.addScaledVector(g.axis, -off.dot(g.axis)).length() - g.radius }
    return h.fingers.map((finger, i) => {
      const flex: number[][] = [], q = hand.clone(), p = body.joints[finger.joints[0]].rest.clone().sub(at).applyQuaternion(hand).add(wrist)
      const pad = i ? 0.0075 : 0.0105, most = i ? [1.45, 1.75, 1.1] : [0.9, 0.8, 0.9]
      finger.joints.forEach((id, j) => {
        const rest = (j < 2 ? body.joints[finger.joints[j + 1]].rest : tmp.fromArray(body.tips[(s ? 'Right' : 'Left') + 'Hand' + ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'][i] + '3'])).clone().sub(body.joints[id].rest)
        const end = new THREE.Vector3(), mid = new THREE.Vector3(), turn = new THREE.Quaternion()
        let a = -0.1, side = 0
        const put = () => {
          turn.copy(q).multiply(qa.setFromAxisAngle(h.along, side)).multiply(qa.setFromAxisAngle(finger.axis, a))
          end.copy(rest).applyQuaternion(turn).add(p); mid.copy(end).lerp(p, 0.45)
          return Math.min(gap(end), gap(mid)) - pad
        }
        if (i) { for (; a < most[j]; a += 0.02) if (put() < 0) break }
        else {
          // The thumb swings round the bar, so it may also roll out of the palm.
          let best = Infinity, ba = 0, bs = 0
          for (a = -0.7; a <= most[j]; a += 0.05) for (side = j ? 0 : -1; side <= (j ? 0 : 1); side += 0.1) {
            const g = put(), cost = (g < 0 ? -g * 12 : 0) + Math.abs(gap(end) - pad) + 0.004 * (a * a + side * side)
            if (cost < best) { best = cost; ba = a; bs = side }
          }
          a = ba; side = bs
        }
        put()
        flex[j] = [a, side]
        q.copy(turn)
        p.copy(end)
      })
      return flex
    })
  })
}
/** Seat the rider, turn the pedals with the shoes and hold both grips. Coordinates are the bicycle's own. */
export function ride(body: Body, bike: Bicycle, fit: Fit, state: RideState, f: import('./body').Figure) {
  bike.lift = fit.lift
  bike.seat(seat)
  const push = Math.sin(bike.crank * 2 + 0.6) * state.effort, sway = Math.sin(bike.crank + 2.8) * state.effort, breath = Math.sin(state.time * 1.7)
  const hip = body.joints[body.legs[0].a].rest, root = body.joints[0].rest
  f.hips.setFromAxisAngle(Y, 0.012 * sway + bike.steer * 0.06).multiply(qa.setFromAxisAngle(X, fit.pelvis)).multiply(qb.setFromAxisAngle(Z, 0.02 * sway - 0.12 * (state.rest ?? 0)))
  hipPos.set(0, hip.y - root.y, hip.z - root.z).applyQuaternion(f.hips)
  f.pelvis.copy(seat).sub(hipPos)
  f.pelvis.y += fit.sit
  f.pelvis.z += fit.back
  f.pelvis.x = 0.004 * sway + 0.045 * (state.rest ?? 0)
  f.chest.setFromAxisAngle(Y, bike.steer * 0.5 - 0.014 * sway).multiply(qa.setFromAxisAngle(X, fit.lean + Math.abs(bike.steer) * 0.4 + 0.006 * push + 0.006 * breath)).multiply(qb.setFromAxisAngle(Z, -0.014 * sway))
  f.head.setFromAxisAngle(Y, bike.steer * 0.45 + state.look).multiply(qa.setFromAxisAngle(X, 0.02 + 0.004 * breath))
  f.hair = 0.12 + 0.03 * push
  f.side = 0
  body.trunk(f, 0.16)
  const shoes: [number, number] = [0, 0], rest = state.rest ?? 0, tilt = state.tilt ?? 0
  for (const s of sides) {
    const a = bike.pedalAngle(s), sign = s ? -1 : 1
    const pitch = (shoes[s] = 0.25 - 0.18 * Math.cos(a) - 0.04 * Math.sin(a))
    f.foot[s].setFromAxisAngle(X, pitch)
    bike.pedal(s, ankle)
    const up = bike.spec.pedal.L.half[1]
    ankle.add(tmp.set(sign * fit.wide, up, fit.mid - body.shoe.ball).setY(up + body.shoe.height).applyQuaternion(f.foot[s]))
    f.foot[s].premultiply(qa.setFromAxisAngle(Y, sign * fit.toe))
    let toe = 0
    if (!s && rest > 0) {
      // Stopped: the left foot swings out over the pedal and stands on its toes.
      const p = 0.92, down = body.lowest(p, p), side = 0.255, u = THREE.MathUtils.smoothstep(rest, 0.4, 1)
      body.solePoint(down, p, p, spot)
      tmp2.set(side, side * Math.tan(tilt) - spot.y, seat.z + 0.07)
      ankle.lerp(tmp2, u)
      ankle.x += 0.07 * Math.sin(Math.PI * u)
      ankle.y += 0.05 * Math.sin(Math.PI * u)
      // On the way down the knee may straighten, but never lock.
      const leg = body.legs[0], from = body.joints[leg.a].p, full = leg.la + leg.lb, far = ankle.distanceTo(from)
      const near = full * THREE.MathUtils.lerp(0.95, 0.988, u), room = full * 0.994 - near
      if (far > near) ankle.sub(from).multiplyScalar((near + room * (1 - Math.exp((near - far) / room))) / far).add(from)
      f.foot[s].slerp(qb.setFromAxisAngle(Y, 0.12).multiply(qa.setFromAxisAngle(X, p)), u)
      toe = p * u
    }
    body.stand(s, ankle, f.foot[s], toe, fit.splay * (1 - rest * (s ? 0 : 0.6)))
    const wrist = new THREE.Vector3(), hand = new THREE.Quaternion()
    handOnGrip(body, s, bike, fit, hand, wrist)
    body.reachArm(s, wrist, hand, tmp.set(sign * 0.4, -0.78, -0.48).normalize())
    if (fit.fingers) body.curlJoints(s, fit.fingers[s])
    else body.curl(s, [0.5, 1, 1, 1, 1], [0.9, 1.1, 0.7])
  }
  saddle.a.set(0, seat.y - 0.07, seat.z - 0.02); saddle.b.set(0, seat.y - 0.06, seat.z + 0.1 + 0.075 * (state.rest ?? 0))
  body.colliders = [saddle, rack, rack2]
  body.drape(0.8, 0.8)
  body.colliders = []
  bike.apply(shoes)
}
