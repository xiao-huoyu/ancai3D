import { byId } from '../data/campus'
import type { Habit } from '../data/planting'
export { planCampus } from '../data/survey'
import type { Circle } from '../engine/collisions'

export type Species = Habit | 'lamp' | 'bench' | 'rock'
export interface Prop extends Circle {
  kind: Species
  yaw: number
  size: number
  detail: boolean
  // Original numeric key, or a named observation within one source image.
  key: number | string
  elevation?: number
  crown?: number
  well?: number
  source?: string
}

export const snowman = { x: byId.south_gate.x + 4.05, z: byId.south_gate.z + 14.65, radius: 0.87 }
// A person may be standing on the dry plaza when snow is switched on.
// Shift only that snowman, once, into an open patch of the same paving.
export function snowmanFor(player?: Pick<Circle, 'x' | 'z'>): Circle {
  if (player && Math.hypot(player.x - snowman.x, player.z - snowman.z) < 1.06)
    return { ...snowman, z: snowman.z + 2.3 }
  return snowman
}

export const isTree = (kind: Species) =>
  kind !== 'bench' &&
  kind !== 'lamp' &&
  kind !== 'rock' &&
  kind !== 'bush' &&
  kind !== 'globe' &&
  kind !== 'greenBall'
