import * as THREE from 'three'

// Pose solver shared by the clip baker and the running campus. Every joint in
// the packed characters rests with identity rotation, so a joint's world
// rotation is also its change from the A-pose. +Z is ahead, +X the left hand.
export type Side = 0 | 1
export const sides: Side[] = [0, 1]
const label = ['Left', 'Right']
const fingerNames = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']
const V = () => new THREE.Vector3()
const Q = () => new THREE.Quaternion()
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1),
  DOWN = new THREE.Vector3(0, -1, 0)

/** Everything a motion has to say about one instant, in metres and world-aligned turns. */
export interface Figure {
  pelvis: THREE.Vector3
  hips: THREE.Quaternion
  chest: THREE.Quaternion
  head: THREE.Quaternion
  upper: THREE.Vector3[]
  fore: THREE.Vector3[]
  ankle: THREE.Vector3[]
  foot: THREE.Quaternion[]
  toe: number[]
  /** 0 is an open hand, 1 a fist. */
  curl: number
  hair: number
  /** How far the waist bends sideways between hips and chest, in radians. */
  side: number
}
export function figure(): Figure {
  return {
    pelvis: V(), hips: Q(), chest: Q(), head: Q(),
    upper: [V(), V()], fore: [V(), V()], ankle: [V(), V()], foot: [Q(), Q()],
    toe: [0, 0], curl: 0, hair: 0, side: 0,
  }
}
export function mix(out: Figure, b: Figure, t: number) {
  if (t <= 0) return out
  out.pelvis.lerp(b.pelvis, t)
  out.hips.slerp(b.hips, t)
  out.chest.slerp(b.chest, t)
  out.head.slerp(b.head, t)
  for (const s of sides) {
    out.upper[s].lerp(b.upper[s], t).normalize()
    out.fore[s].lerp(b.fore[s], t).normalize()
    out.ankle[s].lerp(b.ankle[s], t)
    out.foot[s].slerp(b.foot[s], t)
    out.toe[s] += (b.toe[s] - out.toe[s]) * t
  }
  out.curl += (b.curl - out.curl) * t
  out.hair += (b.hair - out.hair) * t
  out.side += (b.side - out.side) * t
  return out
}

export interface Capsule { a: THREE.Vector3; b: THREE.Vector3; r: number }
interface Joint { bone: THREE.Object3D; parent: number; rest: THREE.Vector3; q: THREE.Quaternion; p: THREE.Vector3 }
const m = new THREE.Matrix4(), bx = V(), bz = V(), t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), q1 = Q(), q2 = Q()
function basis(out: THREE.Quaternion, along: THREE.Vector3, hinge: THREE.Vector3) {
  bx.copy(hinge).addScaledVector(along, -hinge.dot(along)).normalize()
  bz.crossVectors(bx, along)
  return out.setFromRotationMatrix(m.makeBasis(bx, along, bz))
}
const spot = { y: 0, z: 0 }
interface Limb { a: number; b: number; end: number; half: number; la: number; lb: number; da: THREE.Vector3; db: THREE.Vector3; ra: THREE.Quaternion; rb: THREE.Quaternion }
interface Hand {
  bone: number; twist: number; roll: number; shoulder: number
  /** Rest directions: along the fingers, toward the thumb, out of the back of the hand. */
  along: THREE.Vector3; thumb: THREE.Vector3; back: THREE.Vector3
  fingers: { joints: number[]; axis: THREE.Vector3; lengths: number[] }[]
}

export class Body {
  readonly joints: Joint[] = []
  readonly at: Record<string, number> = {}
  readonly legs: Limb[] = []
  readonly arms: Limb[] = []
  readonly hands: Hand[] = []
  /** Leg length from hip to ankle, and the shoe measured from the ankle. */
  readonly leg: number
  readonly shoe: { height: number; heel: number; ball: number; tip: number; toe: [number, number]; sole: [number, number, number][] }
  readonly winter: boolean
  /**
   * How far from the middle the elbow and the wrist pass the body when the arms hang, in metres.
   * Measured per person by tools/hang.ts: sleeves lie against the clothes and the hands just clear them.
   */
  readonly hang: { elbow: number; wrist: number }
  /** Extra objects a coat must drape over, such as a saddle and a rear rack. */
  colliders: Capsule[] = []
  private readonly order: number[] = []
  private readonly panels: { a: number; b: number; out: THREE.Vector3; da: THREE.Vector3; db: THREE.Vector3; la: number; lb: number; swing: [number, number] }[] = []
  private readonly thigh: number
  readonly tips: Record<string, number[]>
  stretch = 0

  constructor(root: THREE.Object3D) {
    const extras = (root.userData.tips ? root : root.children.find((c) => c.userData.tips))!.userData
    this.tips = extras.tips
    const visit = (bone: THREE.Object3D, parent: number) => {
      const rest = bone.position.clone()
      if (parent >= 0) rest.add(this.joints[parent].rest)
      const id = this.joints.push({ bone, parent, rest, q: Q(), p: rest.clone() }) - 1
      this.at[bone.name] = id
      for (const c of bone.children) if ((c as THREE.Bone).isBone) visit(c, id)
    }
    visit(root.getObjectByName('Hips')!, -1)
    const { at, joints } = this
    const limb = (a: string, b: string, end: string, half: string, hinge: (d: THREE.Vector3) => THREE.Vector3): Limb => {
      const da = joints[at[b]].rest.clone().sub(joints[at[a]].rest), db = joints[at[end]].rest.clone().sub(joints[at[b]].rest)
      const la = da.length(), lb = db.length()
      da.normalize(); db.normalize()
      return { a: at[a], b: at[b], end: at[end], half: at[half], la, lb, da, db, ra: basis(Q(), da, hinge(da)).invert(), rb: basis(Q(), db, hinge(db)).invert() }
    }
    for (const n of label) {
      this.legs.push(limb(n + 'UpLeg', n + 'Leg', n + 'Foot', n + 'Knee', () => X))
      this.arms.push(limb(n + 'Arm', n + 'ForeArm', n + 'Hand', n + 'Elbow', (d) => t1.crossVectors(t2.set(0, 0, -1), d).clone()))
      const bone = at[n + 'Hand'], origin = joints[bone].rest
      const along = joints[at[n + 'HandMiddle1']].rest.clone().sub(origin).normalize()
      const thumb = joints[at[n + 'HandIndex1']].rest.clone().sub(joints[at[n + 'HandPinky1']].rest)
      thumb.addScaledVector(along, -thumb.dot(along)).normalize()
      const back = V().crossVectors(thumb, along).multiplyScalar(n === 'Left' ? 1 : -1)
      const fingers = fingerNames.map((f) => {
        const ids = [1, 2, 3].map((i) => at[n + 'Hand' + f + i])
        const pts = [...ids.map((i) => joints[i].rest), V().fromArray(this.tips[n + 'Hand' + f + '3'])]
        const dir = pts[3].clone().sub(pts[0]).normalize()
        const toward = f === 'Thumb' ? thumb.clone().multiplyScalar(-0.75).addScaledVector(back, -0.8).normalize() : back.clone().negate()
        return { joints: ids, axis: V().crossVectors(dir, toward).normalize(), lengths: [0, 1, 2].map((i) => pts[i].distanceTo(pts[i + 1])) }
      })
      this.hands.push({ bone, twist: at[n + 'ForeArmTwist'], roll: at[n + 'ArmRoll'], shoulder: at[n + 'Shoulder'], along, thumb, back, fingers })
    }
    const l = this.legs[0], ankle = joints[l.end].rest, ball = joints[at.LeftToeBase].rest
    this.leg = l.la + l.lb
    this.shoe = { height: ankle.y, heel: -0.036 * (extras.scale as number), ball: ball.z - ankle.z, tip: this.tips.LeftToeBase[2] - ankle.z, toe: [ball.z - ankle.z, ball.y - ankle.y], sole: extras.sole }
    this.winter = 'Skirt0_1' in at
    const shoulder = joints[this.arms[0].a].rest.x, [elbow, wrist] = (extras.hang as number[]) ?? [shoulder + (this.winter ? 0.075 : 0.055), shoulder + (this.winter ? 0.06 : 0.035)]
    this.hang = { elbow, wrist }
    this.thigh = 0.064 * (extras.scale as number)
    if (this.winter)
      for (let i = 0; i < 8; i++) {
        const a = at[`Skirt${i}_1`], b = at[`Skirt${i}_2`], angle = (i * Math.PI) / 4
        const da = joints[b].rest.clone().sub(joints[a].rest), la = da.length()
        this.panels.push({ a, b, out: V().set(Math.sin(angle), 0, Math.cos(angle)), da: da.normalize(), db: da.clone(), la, lb: la * 1.06, swing: [0, 0] })
      }
    joints.forEach((_, i) => this.order.push(i))
  }

  /** One point of the sole, relative to the ankle, for a shoe pitched by `p` with its toes bent back by `toe`. */
  solePoint(i: number, p: number, toe: number, out: { y: number; z: number }) {
    const [z, y, w] = this.shoe.sole[i], [bz, by] = this.shoe.toe, c = Math.cos(p), s = Math.sin(p), ct = Math.cos(p - toe), st = Math.sin(p - toe)
    const ry = y * c - z * s, rz = y * s + z * c
    const ty = by * c - bz * s + (y - by) * ct - (z - bz) * st, tz = by * s + bz * c + (y - by) * st + (z - bz) * ct
    out.y = ry + (ty - ry) * w
    out.z = rz + (tz - rz) * w
    return out
  }
  /** How far the pelvis must sink for a leg to reach its ankle. Negative while the leg is bent. */
  short(f: Figure, s: Side) {
    const { x, y, z } = this.fromHip(f, s), reach = this.leg * 0.996
    return -y - Math.sqrt(Math.max(0.05, reach * reach - x * x - z * z))
  }
  /** How far an ankle must come down for the knee to bend no further than about 130 degrees. Negative while it bends less. */
  folded(f: Figure, s: Side) {
    const { x, y, z } = this.fromHip(f, s), least = this.leg * 0.43
    return y + Math.sqrt(Math.max(0, least * least - x * x - z * z))
  }
  private fromHip(f: Figure, s: Side) {
    const hip = this.joints[this.legs[s].a].rest, root = this.joints[0].rest
    return t1.set(hip.x, hip.y - root.y, hip.z - root.z).applyQuaternion(f.hips).add(f.pelvis).negate().add(f.ankle[s])
  }
  /** The point of the sole that touches the ground first. */
  lowest(p: number, toe: number) {
    let best = 0, low = Infinity
    for (let i = 0; i < this.shoe.sole.length; i++) if (this.solePoint(i, p, toe, spot).y < low - 1e-5) { low = spot.y; best = i }
    return best
  }
  private place(id: number, q: THREE.Quaternion) {
    const j = this.joints[id], up = this.joints[j.parent]
    j.q.copy(q)
    j.p.copy(j.rest).sub(up.rest).applyQuaternion(up.q).add(up.p)
    return j
  }
  /** Solve a hinge limb. `aim` is the side on which the knee or elbow should lie. */
  private reach(l: Limb, target: THREE.Vector3, aim: THREE.Vector3) {
    const o = this.place(l.a, this.joints[this.joints[l.a].parent].q).p
    const dir = t1.copy(target).sub(o)
    const full = dir.length(), d = THREE.MathUtils.clamp(full, Math.abs(l.la - l.lb) + 0.01, (l.la + l.lb) * 0.9992)
    this.stretch = Math.max(this.stretch, full - d)
    dir.divideScalar(full)
    const hinge = t2.crossVectors(aim, dir).normalize()
    const front = t3.crossVectors(dir, hinge)
    const c = THREE.MathUtils.clamp((l.la * l.la + d * d - l.lb * l.lb) / (2 * l.la * d), -1, 1)
    const upper = t4.copy(dir).multiplyScalar(c).addScaledVector(front, Math.sqrt(1 - c * c))
    const lower = t5.copy(dir).multiplyScalar(d).addScaledVector(upper, -l.la).divideScalar(l.lb)
    this.hingeTo(l, upper, lower, hinge)
  }
  private hingeTo(l: Limb, upper: THREE.Vector3, lower: THREE.Vector3, hinge: THREE.Vector3) {
    const a = this.place(l.a, basis(q1, upper, hinge).multiply(l.ra))
    const b = this.place(l.b, basis(q1, lower, hinge).multiply(l.rb))
    this.place(l.half, q1.copy(a.q).slerp(b.q, 0.5))
  }

  trunk(f: Figure, shrug = 0) {
    const { at, joints } = this
    this.stretch = 0
    const h = joints[0]
    h.q.copy(f.hips)
    h.p.copy(f.pelvis)
    q2.setFromAxisAngle(Z, f.side)
    this.place(at.Spine, q1.copy(f.hips).slerp(f.chest, 0.3).premultiply(q2))
    this.place(at.Spine1, q1.copy(f.hips).slerp(f.chest, 0.65).premultiply(q2))
    this.place(at.Spine2, f.chest)
    this.place(at.Neck, q1.copy(f.chest).slerp(f.head, 0.5))
    this.place(at.Head, f.head)
    for (const s of sides) this.place(this.hands[s].shoulder, q1.copy(f.chest).multiply(q2.setFromAxisAngle(t1.set(0, 1, 0), (s ? 1 : -1) * shrug)))
    if ('Hair1' in at) {
      this.place(at.Hair1, q1.copy(f.head).multiply(q2.setFromAxisAngle(X, f.hair)))
      this.place(at.Hair2, q1.multiply(q2.setFromAxisAngle(X, f.hair * 0.8)))
    }
  }
  /** Where the upper arm begins, for the trunk as it stands. */
  armRoot(s: Side) {
    const { a } = this.arms[s]
    return this.place(a, this.joints[this.joints[a].parent].q).p
  }
  /** A spot on the body, `x` to the side of the middle at height `y` of the A-pose, as carried by one joint. */
  flank(bone: string, x: number, y: number, out: THREE.Vector3) {
    const j = this.joints[this.at[bone]]
    return out.set(x - j.rest.x, y - j.rest.y, 0).applyQuaternion(j.q).add(j.p)
  }
  /** Free arms, given as the directions of the upper arm and forearm. */
  swingArm(s: Side, upper: THREE.Vector3, fore: THREE.Vector3, curl: number) {
    const l = this.arms[s], hinge = t2.crossVectors(upper, fore), bent = hinge.length()
    // An almost straight arm shows no elbow plane of its own, so it takes the chest's, turned a little inward.
    hinge.addScaledVector(t3.set(-0.955, 0, s ? 0.296 : -0.296).applyQuaternion(this.joints[this.at.Spine2].q), 0.5 * (1 - bent)).normalize()
    this.hingeTo(l, upper, fore, hinge)
    const hand = q1.copy(this.joints[l.b].q)
    this.finishArm(s, hand)
    this.curl(s, [curl * 0.55, 0.12 + curl, 0.16 + curl * 1.05, 0.2 + curl * 1.1, 0.24 + curl * 1.15], [0.62, 1, 0.62])
  }
  reachArm(s: Side, wrist: THREE.Vector3, hand: THREE.Quaternion, elbow: THREE.Vector3) {
    this.reach(this.arms[s], wrist, elbow)
    this.finishArm(s, hand)
  }
  private finishArm(s: Side, hand: THREE.Quaternion) {
    const l = this.arms[s], h = this.hands[s], fore = this.joints[l.b], upper = this.joints[l.a], sh = this.joints[h.shoulder]
    // Spread rolls over the sleeve so neither the shoulder nor the cuff wrings.
    t1.copy(l.da).applyQuaternion(upper.q).applyQuaternion(q2.copy(sh.q).invert())
    this.place(h.roll, q2.setFromUnitVectors(l.da, t1).premultiply(sh.q))
    const rel = q2.copy(fore.q).invert().multiply(hand)
    const along = rel.x * l.db.x + rel.y * l.db.y + rel.z * l.db.z
    const half = Math.atan2(rel.w < 0 ? -along : along, Math.abs(rel.w)) * 0.62
    rel.set(l.db.x * Math.sin(half), l.db.y * Math.sin(half), l.db.z * Math.sin(half), Math.cos(half))
    this.place(h.twist, rel.premultiply(fore.q))
    this.place(h.bone, hand)
  }
  /** Finger flexion in radians, thumb first, with a share for each phalanx. */
  curl(s: Side, flex: number[], share: number[]) {
    const h = this.hands[s]
    h.fingers.forEach((f, i) => {
      q1.copy(this.joints[h.bone].q)
      f.joints.forEach((id, j) => this.place(id, q1.multiply(q2.setFromAxisAngle(f.axis, flex[i] * share[j]))))
    })
  }
  /** Finished finger angles, each a flexion and a roll about the hand. */
  curlJoints(s: Side, flex: number[][][]) {
    const h = this.hands[s]
    h.fingers.forEach((f, i) => {
      q1.copy(this.joints[h.bone].q)
      f.joints.forEach((id, j) => {
        q1.multiply(q2.setFromAxisAngle(h.along, flex[i][j][1]))
        this.place(id, q1.multiply(q2.setFromAxisAngle(f.axis, flex[i][j][0])))
      })
    })
  }
  stand(s: Side, ankle: THREE.Vector3, foot: THREE.Quaternion, toe: number, splay = 0.06) {
    const l = this.legs[s]
    // The knee tracks between the pelvis and the direction of the shoe, read from its axle so that it holds with the toes straight down.
    const side = t2.set(1, 0, 0).applyQuaternion(foot), aim = V().set(-side.z, 0, side.x).normalize().multiplyScalar(0.5)
    aim.add(t1.set(s ? -splay : splay, 0, 1).applyQuaternion(this.joints[0].q)).normalize()
    this.reach(l, ankle, aim)
    this.place(this.at[label[s] + 'HipHalf'], q1.copy(this.joints[0].q).slerp(this.joints[l.a].q, 0.5))
    this.place(l.end, foot)
    this.place(this.at[label[s] + 'ToeBase'], q1.copy(foot).multiply(q2.setFromAxisAngle(X, -toe)))
  }
  /** Drape the eight coat panels outside both thighs and any furniture below. */
  drape(gravity = 0.55, slim = 1) {
    if (!this.winter) return
    const hips = this.joints[0], solids: Capsule[] = [...this.colliders]
    for (const l of this.legs) {
      const knee = this.joints[l.b].p
      solids.push({ a: this.joints[l.a].p, b: knee, r: this.thigh * slim }, { a: knee, b: this.joints[l.end].p, r: this.thigh * 0.84 * slim })
    }
    const out = V(), down = V(), dir = V(), p = V(), q = V()
    const clear = (origin: THREE.Vector3, length: number, from: number) => {
      let a = from
      for (; a < 1.95; a += 0.05) {
        dir.copy(down).multiplyScalar(Math.cos(a)).addScaledVector(out, Math.sin(a))
        let free = true
        for (const u of [0.35, 0.7, 1]) {
          p.copy(origin).addScaledVector(dir, length * u)
          for (const c of solids) {
            q.copy(c.b).sub(c.a)
            const t = THREE.MathUtils.clamp(p.clone().sub(c.a).dot(q) / q.lengthSq(), 0, 1)
            if (q.multiplyScalar(t).add(c.a).distanceToSquared(p) < c.r * c.r) { free = false; break }
          }
          if (!free) break
        }
        if (free) break
      }
      return a
    }
    const swing = this.panels.map((panel) => {
      this.place(panel.a, hips.q)
      out.copy(panel.out).applyQuaternion(hips.q).setY(0).normalize()
      down.copy(panel.da).applyQuaternion(hips.q).lerp(DOWN, gravity).normalize()
      const a = clear(this.joints[panel.a].p, panel.la, 0)
      p.copy(down).multiplyScalar(Math.cos(a)).addScaledVector(out, Math.sin(a)).multiplyScalar(panel.la).add(this.joints[panel.a].p)
      return [a, clear(p.clone(), panel.lb, 0)]
    })
    this.panels.forEach((panel, i) => {
      const l = swing[(i + 7) % 8], r = swing[(i + 1) % 8]
      // The front closes over both thighs, so it follows the higher one.
      const ease = (j: number) => Math.min(1.6, Math.max(swing[i][j], (l[j] + r[j]) * 0.47, i ? 0 : Math.max(l[j], r[j]) * 0.8))
      panel.swing = [ease(0), ease(1)]
      out.copy(panel.out).applyQuaternion(hips.q).setY(0).normalize()
      down.copy(panel.da).applyQuaternion(hips.q)
      const rest = down.clone()
      down.lerp(DOWN, gravity).normalize()
      const bend = (a: number) => q1.setFromUnitVectors(rest, dir.copy(down).multiplyScalar(Math.cos(a)).addScaledVector(out, Math.sin(a)).normalize()).multiply(hips.q)
      this.place(panel.a, bend(panel.swing[0]))
      this.place(panel.b, bend(panel.swing[1]))
    })
  }
  /** Walking, running and standing: free arms and feet at given ankles. */
  pose(f: Figure) {
    this.trunk(f)
    for (const s of sides) {
      this.swingArm(s, f.upper[s], f.fore[s], f.curl)
      this.stand(s, f.ankle[s], f.foot[s], f.toe[s])
    }
    this.drape()
  }
  /** Centre of mass of the pose as solved, from the usual shares of the body's parts. */
  centre(out: THREE.Vector3) {
    const { at, joints } = this
    const add = (a: number, b: number, along: number, share: number) => out.addScaledVector(t1.copy(joints[a].p).lerp(joints[b].p, along), share)
    out.set(0, 0, 0)
    add(0, at.Neck, 0.5, 0.497)
    add(at.Neck, at.Head, 1.6, 0.081)
    for (const s of sides) {
      const arm = this.arms[s], l = this.legs[s]
      add(arm.a, arm.b, 0.44, 0.028)
      add(arm.b, arm.end, 0.68, 0.022)
      add(l.a, l.b, 0.43, 0.1)
      add(l.b, l.end, 0.43, 0.0465)
      add(l.end, at[label[s] + 'ToeBase'], 0.5, 0.0145)
    }
    return out
  }
  /** Carry the whole solved pose somewhere else. */
  shift(by: THREE.Vector3) { for (const j of this.joints) j.p.add(by) }
  /** Write the solved joints to the skeleton. */
  commit() {
    for (const j of this.joints) {
      if (j.parent < 0) {
        j.bone.position.copy(j.p)
        j.bone.quaternion.copy(j.q)
      } else j.bone.quaternion.copy(this.joints[j.parent].q).invert().multiply(j.q)
    }
  }
}
