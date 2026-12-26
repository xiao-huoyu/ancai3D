import { crossing, quay, quayZ, surfaceY } from '../data/minghu'

// Upper edges of the four risers and the landing at the north door of B209, from its mesh: z and height.
const porch = [
  [124.335, 0.111],
  [124.705, 0.224],
  [125.065, 0.337],
  [125.435, 0.45],
  [125.795, 0.564],
]

/**
 * Height of the ground under a shoe. The same as `surfaceY`, except that the two flights of stairs,
 * which `surfaceY` smooths into a ramp for the camera and the body, have their treads here.
 */
export function treadY(x: number, z: number) {
  if (Math.abs(x + 248) < 7.1 && z > 124 && z < 130) return porch.reduce((y, [edge, height]) => (z > edge ? height : y), 0)
  const u = Math.abs(x - crossing.x), step = Math.floor((u - quay.first) / quay.run) + 1
  if (step >= 0 && step <= quay.steps && z > 157 && z < 173) {
    const inset = quayZ(u) - z
    if (inset >= 0 && inset < quay.back) return quay.floor * (1 - step / quay.steps)
  }
  return surfaceY(x, z)
}
