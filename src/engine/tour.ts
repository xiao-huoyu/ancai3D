import * as THREE from 'three'
import { byId, south, viewpoint, type Pose } from '../data/campus'
import type { Polygon } from '../data/geometry'

// Enter by the east lane of the southern screen. Keep both bends off the
// bridge itself: Catmull-Rom control points along the deck stay collinear.
const waypoints: Polygon = [
  [south.x, viewpoint(south).z],
  [50.26, 520.9],
  [59.98, 515.65],
  [61.91, 509.71],
  [61.91, 502.02],
  [59.47, 499.58],
  [48.68, 496.7],
  [39, 482],
  [39, 423],
  [45, 386],
  [45, 374],
  [39, 365],
  [24, 350],
  [-16, 340],
  [-23, 308],
  [-19, 274],
  [15, 256],
  [38, 246],
  [40, 236],
  [40, 218],
  [40, 196],
  [40, 172],
  [40, 156],
  [41.3, 124],
  [75, 116],
  [133, 110],
  [182, 118],
  [208, 137],
  [212, 194],
  [209, 241],
  [188, 262],
  [168, 267],
  [206, 268],
  [250, 233],
  [279, 220],
  [280, 255],
  [279, 276],
]
const curve = new THREE.CatmullRomCurve3(waypoints.map(([x, z]) => new THREE.Vector3(x, 0, z)))
curve.arcLengthDivisions = 1800
const length = curve.getLength()
export const tourPath: Polygon = curve.getSpacedPoints(Math.ceil(length / 2)).map((p) => [p.x, p.z])
const stops = [
  ['south_gate', 0, 0],
  ['ceremony_plaza', 8, 13],
  ['mingde', 11, 21],
  ['minghu', 18, 43],
  ['library', 23, 80],
  ['duxing', 31, 114],
  ['east_stadium', 34, 128],
  ['nanyuan_canteen', 36, 138],
] as const
const distances = curve.getLengths((waypoints.length - 1) * 40)
const anchors = stops.map(([id, index, at]) => ({ place: byId[id], d: distances[index * 40], at }))
export const tourDuration = anchors.at(-1)!.at

// Time and arc length are independent. Slow down at each landmark and stop gently at the end.
function itinerary(progress: number) {
  const time = THREE.MathUtils.clamp(progress, 0, 1) * tourDuration
  const i = anchors.findIndex((p) => p.at > time)
  if (i < 1) return 1
  const a = anchors[i - 1],
    b = anchors[i]
  const f = (time - a.at) / (b.at - a.at)
  const fraction = THREE.MathUtils.lerp(
    f,
    THREE.MathUtils.smoothstep(f, 0, 1),
    i === anchors.length - 1 ? 0.82 : 0.58,
  )
  return THREE.MathUtils.lerp(a.d, b.d, fraction) / length
}

function rawPose(progress: number): Pose & { id: string } {
  const t = THREE.MathUtils.clamp(progress, 0, 1),
    d = t * length
  const point = curve.getPointAt(t)
  const tangent = curve.getTangentAt(t)
  let yaw = Math.atan2(tangent.x, -tangent.z),
    pitch = 0.05
  const nearest = anchors.reduce((a, b) => (Math.abs(d - a.d) < Math.abs(d - b.d) ? a : b))
  const p = nearest.place
  const distance = Math.abs(d - nearest.d)
  if (p.category !== '校门' && p.id !== 'ceremony_plaza') {
    const target =
      p.id === 'minghu' ? Math.atan2(40 - point.x, point.z - 70) : Math.atan2(p.x - point.x, point.z - p.z)
    const blend = 1 - THREE.MathUtils.smoothstep(distance, 12, p.id === 'east_stadium' ? 38 : 66)
    yaw += Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw)) * blend
    pitch +=
      ((p.id === 'minghu' ? 0.02 : p.id === 'east_stadium' ? 0.01 : p.id === 'library' ? 0.241 : 0.175) -
        pitch) *
      blend
  } else if (t < 0.04) {
    const blend = THREE.MathUtils.smoothstep(d, 0, 16)
    yaw *= blend
    pitch = 0.053
  }
  return { x: point.x, z: point.z, yaw, pitch, id: p.id }
}

// Unwrap once before smoothing the shot. Across north/south and hairpins, interpolating
// the raw atan2 angles would send the camera back through an entire revolution.
const steps = Math.ceil(length)
const samples = Array.from({ length: steps + 1 }, (_, i) => rawPose(i / steps))
for (let i = 1; i <= steps; i++) {
  const prev = samples[i - 1].yaw
  const change = samples[i].yaw - prev
  samples[i].yaw = prev + Math.atan2(Math.sin(change), Math.cos(change))
}
const weights = Array.from({ length: 65 }, (_, i) => Math.exp(-0.5 * ((i - 32) / 12) ** 2))
const total = weights.reduce((a, b) => a + b)
const headings = samples.map((_, i) => {
  let yaw = 0,
    pitch = 0
  for (const [j, w] of weights.entries()) {
    const sample = samples[THREE.MathUtils.clamp(i + j - 32, 0, steps)]
    yaw += sample.yaw * w
    pitch += sample.pitch * w
  }
  return { yaw: yaw / total, pitch: pitch / total }
})

export function tourAt(progress: number): Pose & { id: string } {
  const t = itinerary(progress)
  const { x, z } = curve.getPointAt(t)
  const k = t * steps,
    i = Math.min(steps - 1, Math.floor(k))
  const a = headings[i],
    b = headings[i + 1]
  return {
    x,
    z,
    id: samples[Math.round(k)].id,
    yaw: THREE.MathUtils.lerp(a.yaw, b.yaw, k - i),
    pitch: THREE.MathUtils.lerp(a.pitch, b.pitch, k - i),
  }
}
