import * as THREE from 'three'
import data from './gait-data.json' with { type: 'json' }
import { figure, mix, sides, type Body, type Figure } from './body'

// Averaged, left/right symmetric cycles of CMU motion-capture subject 35. The
// contact phases are rebuilt for each character's own shoe, so the supporting
// heel or ball stays on one spot while the body passes over it.
export type GaitName = 'walk' | 'run'
const N = 48
const { lerp, smoothstep } = THREE.MathUtils
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1)
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), v = new THREE.Vector3()
/** Height of the captured root over the hip joints, in leg lengths. */
const ROOT = 0.109

export interface Gait {
  name: GaitName
  /** Metres per two steps and seconds per cycle at the authored speed. */
  stride: number
  period: number
  /** Share of the cycle each foot is on the ground. */
  contact: number
  /** The last instant at which the shoe still rolls over the ground. Between here and `contact` it lets go. */
  planted: number
  frames: Figure[]
  /** Where each foot would be if it stayed flat. Scales with the stride. */
  track: number[][]
  /** How far the pelvis sinks when steps are 0.8, 0.9 ... 1.6 times the authored length. */
  sag: number[]
}
// `ahead` carries the hips a little in front of the captured path, `rise` is how far
// they travel up and down, in leg lengths, and `late` is when they are lowest. Tuned so
// the supporting knee bends about 10 to 25 degrees walking and up to 50 running.
// `width` is how far each ankle stays from the line of travel, in leg lengths, and
// `tilt` the share of the captured sideways tilt of the pelvis.
// `swing` widens the captured swing of upper arm and forearm about the `neutral` angles, in
// degrees ahead of straight down. `out` moves the elbows away from the clothes and `across`
// brings a hand that swings ahead of the hip toward the middle, both in metres.
export const settings = {
  walk: { stride: 1.14, period: 0.9, land: 0.13, lift: 0.41, off: 0.63, reach: 0.996, ahead: 0.04, rise: 0.054, late: 0.02, width: 0.082, tilt: 0.7, swing: [1.9, 1.38], neutral: [-4, 17], out: 0, across: 0.04, curl: 0.22, toe: 0.1, clear: 0.018 },
  run: { stride: 1.04, period: 0.94, land: 0.05, lift: 0.19, off: 0.36, reach: 0.995, ahead: 0.06, rise: 0.066, late: 0.14, width: 0.075, tilt: 1, swing: [1, 1], neutral: null, out: 0.02, across: null, curl: 0.95, toe: 0.05, clear: 0.05 },
}

/** A limb of `length` that hangs `ahead` radians forward and ends `side` metres further out than it begins. */
export function hang(out: THREE.Vector3, ahead: number, side: number, length: number, sign: number) {
  const x = THREE.MathUtils.clamp(side / length, -0.35, 0.45), rest = Math.sqrt(1 - x * x)
  return out.set(x * sign, -Math.cos(ahead) * rest, Math.sin(ahead) * rest)
}
const swung = (d: number[]) => Math.atan2(d[2], -d[1])

export function buildGait(name: GaitName, body: Body): Gait {
  const raw = data[name], set = settings[name], leg = body.leg, { height } = body.shoe
  const stride = raw.stride * leg * set.stride, period = raw.period * set.period
  const hip = body.joints[body.legs[0].a].rest.clone().sub(body.joints[0].rest)
  const half = leg * set.width
  // --- one foot, starting at contact
  const pitch: number[] = [], toes: number[] = [], roll: number[][] = [], ankle: number[][] = []
  const angle = (t: number) => {
    const x = t * N, a = Math.floor(x) % N, p = lerp(raw.pitch[a], raw.pitch[(a + 1) % N], x - Math.floor(x))
    if (t >= set.off) return p
    if (t < set.land) return Math.min(0, p) * (1 - smoothstep(t, set.land * 0.55, set.land))
    return Math.max(0, p) * smoothstep(t, set.lift - 0.03, set.lift + 0.11)
  }
  // The toe box stays flat until the very end of the push, then follows the shoe.
  const bend = (t: number, p: number) => Math.min(1, t < set.off ? Math.max(0, p) : Math.max(0, p) * (1 - smoothstep(t, set.off, set.off + 0.16)))
  const spot = { y: 0, z: 0 }
  // Roll the real sole outline over the ground: whichever point touches now must
  // still be in the same place one instant later.
  const fine = 12, rolled: number[][] = []
  let along = 0
  for (let i = 0, was = 0; i <= Math.ceil(set.off * N) * fine; i++) {
    const t = i / fine / N, p = angle(Math.min(t, set.off - 1e-6)), toe = bend(Math.min(t, set.off - 1e-6), p)
    if (i) {
      const before = angle((i - 1) / fine / N)
      const z0 = body.solePoint(was, before, bend((i - 1) / fine / N, before), spot).z, z1 = body.solePoint(was, p, toe, spot).z
      along += z0 - z1
    }
    was = body.lowest(p, toe)
    rolled.push([-body.solePoint(was, p, toe, spot).y, along])
  }
  // Zero is the spot under the flat, planted shoe.
  const flat = rolled[Math.round(((set.land + set.lift - 0.03) / 2) * N) * fine][1]
  for (const r of rolled) r[1] -= flat
  let anchor = 0, count = 0
  for (let i = 0; i < N; i++) {
    const t = i / N, p = angle(t)
    pitch.push(p); toes.push(bend(t, p))
    ankle.push([raw.ankle[i][1] * leg + height, raw.ankle[i][2] * leg * set.stride])
    if (t < set.off) { roll.push(rolled[i * fine]); anchor += ankle[i][1] - rolled[i * fine][1] + stride * t; count++ }
  }
  anchor /= count
  // Hermite correction carries the captured swing from one planted end to the next.
  const planted = (x: number) => { const r = rolled[Math.round(x * fine)]; return [r[0], r[1] + anchor - (stride * x) / N] }
  const last = Math.floor(set.off * N), gap = N - last
  const miss = (x: number, k: number) => { const p = planted(x); return [p[0] - ankle[k][0], p[1] - ankle[k][1]] }
  const e0 = miss(last, last), e1 = miss(0, 0), d0 = miss(last - 1, last - 1), d1 = miss(1, 1)
  const track: number[] = [], foot: { y: number; dz: number }[] = []
  for (let i = 0; i < N; i++) {
    const t = i / N
    if (i <= last) { track.push(anchor - stride * t); foot.push({ y: rolled[i * fine][0], dz: rolled[i * fine][1] }); continue }
    const u = (i - last) / gap, h = (j: number) => {
      const m0 = (e0[j] - d0[j]) * gap * 0.6, m1 = (d1[j] - e1[j]) * gap * 0.6, u2 = u * u, u3 = u2 * u
      return (2 * u3 - 3 * u2 + 1) * e0[j] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * e1[j] + (u3 - u2) * m1
    }
    // Keep every point of the sole off the ground during the swing.
    const low = -body.solePoint(body.lowest(pitch[i], toes[i]), pitch[i], toes[i], spot).y
    const clear = low + set.clear * Math.sin(Math.PI * Math.pow(u, 0.8)) ** 0.75
    const y = ankle[i][0] + h(0), k = 0.012
    const lifted = 0.5 * (y + clear + Math.sqrt((y - clear) ** 2 + k * k * Math.sin(Math.PI * u) ** 2))
    const z = ankle[i][1] + h(1), dz = lerp(rolled[last * fine][1], rolled[0][1], smoothstep(u, 0, 1))
    track.push(z - dz)
    foot.push({ y: lifted, dz })
  }
  // --- whole body
  const frames: Figure[] = [], tracks: number[][] = []
  const [arm] = body.arms, shoulder = body.joints[arm.a].rest.y, joint = body.joints[body.legs[0].a].rest, spots = [new THREE.Vector3(), new THREE.Vector3()]
  const swing = ([raw.upper, raw.fore] as number[][][]).map((dirs, i) => {
    const angles = dirs.map(swung), mean = angles.reduce((a, b) => a + b) / N, rest = set.neutral ? set.neutral[i] * THREE.MathUtils.DEG2RAD : mean
    return angles.map((a) => rest + (a - mean) * set.swing[i])
  })
  for (let i = 0; i < N; i++) {
    const f = figure()
    f.hips.fromArray(raw.pelvis[i]); f.chest.fromArray(raw.chest[i]); f.head.fromArray(raw.head[i])
    f.pelvis.set(raw.sway[i] * leg, set.rise * leg * 0.5 * (1 - Math.cos(4 * Math.PI * (i / N - set.late))), (raw.surge[i] + set.ahead) * leg)
    f.hips.premultiply(qb.setFromAxisAngle(Z, (set.tilt - 1) * Math.asin(v.copy(X).applyQuaternion(f.hips).y)))
    // The captured path belongs to a point above this rig's pelvis joint.
    f.pelvis.x -= (ROOT * leg - (body.joints[0].rest.y - joint.y)) * v.copy(Y).applyQuaternion(f.hips).x
    // The waist takes up the tilt of the pelvis, so the shoulders keep to their own path over the feet.
    body.trunk(f)
    f.side = (body.joints[body.at.Neck].p.x - (raw.sway[i] + raw.lean[i]) * leg) / (body.joints[body.at.Spine2].rest.y - body.joints[body.at.Spine].rest.y)
    body.trunk(f)
    const tr: number[] = []
    for (const s of sides) {
      const k = (i + s * (N / 2)) % N, sign = s ? -1 : 1
      // The trunk sways over the hips, so the arms aim at places on the body instead of keeping an angle.
      const elbow = body.flank('Spine', sign * (body.hang.elbow + set.out), shoulder - arm.la, spots[0]).x, from = body.armRoot(s)
      hang(f.upper[s], swing[0][k], (elbow - from.x) * sign, arm.la, sign)
      // Bent for running, the forearm points ahead and a little inward, never away from the body.
      if (set.across === null) hang(f.fore[s], swing[1][k], raw.fore[k][0] * 0.6 - 0.08, 1, sign)
      else {
        // Beside the hip joint. The thigh below it keeps its own direction when the pelvis tilts, and pushes
        // the clothes outward as it comes forward, which is when this hand goes back.
        const push = (body.winter ? 0.018 : 0.01) * (Math.cos(2 * Math.PI * (k / N - 0.87)) - 1)
        const wrist = body.flank('Hips', sign * joint.x, joint.y, spots[1]).x + sign * (body.hang.wrist + push - joint.x)
        const ahead = from.z + arm.la * f.upper[s].z + arm.lb * Math.sin(swing[1][k]) - f.pelvis.z
        hang(f.fore[s], swing[1][k], (wrist - elbow) * sign - set.across * smoothstep(ahead, 0.08, 0.26), arm.lb, sign)
      }
      const p = pitch[k]
      f.foot[s].setFromAxisAngle(Y, set.toe * sign).multiply(qa.setFromAxisAngle(X, p))
      // Rolling runs along the shoe, which points a little outward.
      f.ankle[s].set((half + foot[k].dz * Math.sin(set.toe)) * sign, foot[k].y, foot[k].dz * Math.cos(set.toe))
      f.toe[s] = toes[k]
      tr.push(track[k])
    }
    f.curl = set.curl
    // The tail trails behind and bounces once per step.
    f.hair = (name === 'walk' ? 0.05 : 0.3) + (name === 'walk' ? 0.05 : 0.16) * Math.sin((i / N) * Math.PI * 4 + 0.6)
    frames.push(f); tracks.push(tr)
  }
  // Raise the pelvis until the longest leg is almost straight, never beyond.
  let base = Infinity
  frames.forEach((f, i) => sides.forEach((s) => {
    const h = hip.clone(); if (s) h.x *= -1
    h.applyQuaternion(f.hips)
    const dx = f.ankle[s].x - f.pelvis.x - h.x, dz = f.ankle[s].z + tracks[i][s] - f.pelvis.z - h.z
    base = Math.min(base, f.ankle[s].y + Math.sqrt(Math.max(0, (leg * set.reach) ** 2 - dx * dx - dz * dz)) - h.y - f.pelvis.y)
  }))
  for (const f of frames) f.pelvis.y += base
  const sag = Array.from({ length: 9 }, (_, n) => {
    let deep = 0
    frames.forEach((f, i) => sides.forEach((s) => {
      const h = hip.clone(); if (s) h.x *= -1
      h.applyQuaternion(f.hips).add(f.pelvis)
      const dx = f.ankle[s].x - h.x, dz = f.ankle[s].z + tracks[i][s] * (0.8 + n / 10) - h.z
      deep = Math.max(deep, h.y - f.ankle[s].y - Math.sqrt(Math.max(0.05, (leg * set.reach) ** 2 - dx * dx - dz * dz)))
    }))
    return deep
  })
  return { name, stride, period, contact: set.off, planted: last / N, frames, track: tracks, sag }
}

const next = figure()
const copy = (o: Figure, f: Figure) => {
  o.pelvis.copy(f.pelvis); o.hips.copy(f.hips); o.chest.copy(f.chest); o.head.copy(f.head); o.curl = f.curl; o.hair = f.hair; o.side = f.side
  for (const s of sides) { o.upper[s].copy(f.upper[s]); o.fore[s].copy(f.fore[s]); o.ankle[s].copy(f.ankle[s]); o.foot[s].copy(f.foot[s]); o.toe[s] = f.toe[s] }
  return o
}
export const copyFigure = copy
/** `reach` scales the step length. The foot tracks scale with it, so contact still matches travel. */
export function sampleGait(out: Figure, g: Gait, phase: number, reach = 1) {
  const x = (((phase % 1) + 1) % 1) * N, i = Math.floor(x) % N, u = x - Math.floor(x), j = (i + 1) % N
  copy(out, g.frames[i])
  mix(out, copy(next, g.frames[j]), u)
  for (const s of sides) out.ankle[s].z += lerp(g.track[i][s], g.track[j][s], u) * reach
  const r = THREE.MathUtils.clamp((reach - 0.8) * 10, 0, 7.999)
  out.pelvis.y -= lerp(g.sag[Math.floor(r)], g.sag[Math.floor(r) + 1], r % 1)
  return out
}
/** Where the flat shoe of one foot is along the way, from the body, at the authored step length. */
export function trackOf(g: Gait, phase: number, s: 0 | 1) {
  const x = (((phase % 1) + 1) % 1) * N, i = Math.floor(x) % N
  return lerp(g.track[i][s], g.track[(i + 1) % N][s], x - Math.floor(x))
}

/** Quiet standing with a slow breath. */
export function idle(out: Figure, body: Body, time: number) {
  const breath = Math.sin(time * Math.PI * 0.5), sway = Math.sin(time * Math.PI * 0.25)
  const { height } = body.shoe, hips = body.joints[0].rest
  out.pelvis.set(0.006 * sway, hips.y - 0.006 + 0.001 * breath, 0)
  out.hips.setFromAxisAngle(Z, 0.006 * sway)
  out.chest.setFromAxisAngle(X, 0.008 + 0.009 * breath).multiply(qb.setFromAxisAngle(Z, -0.008 * sway))
  out.head.setFromAxisAngle(Y, 0.02 * sway)
  // Nothing pushes the clothes outward here, so the hands rest closer than they may pass while walking.
  const [arm] = body.arms, { elbow } = body.hang, wrist = body.hang.wrist - (body.winter ? 0.032 : 0.008), shoulder = body.joints[arm.a].rest.x
  for (const s of sides) {
    const sign = s ? -1 : 1
    hang(out.upper[s], -0.03 + 0.006 * breath, elbow - shoulder, arm.la, sign)
    hang(out.fore[s], 0.2 + 0.01 * breath, wrist - elbow, arm.lb, sign)
    out.ankle[s].set(body.joints[body.legs[s].end].rest.x * 0.98, height, body.joints[body.legs[s].end].rest.z - hips.z + 0.004)
    out.foot[s].setFromAxisAngle(Y, 0.1 * sign)
    out.toe[s] = 0
  }
  out.curl = 0.2
  out.hair = 0.012 * sway
  out.side = 0
  return out
}
