import { randomSeed } from '../engine/random'
import { Surface, type Point, type WorldKit } from './kit'

// For a distant trunk the intersecting profiles are only a few pixels wide.
export function trunkProfile(k: WorldKit, h: number, r: number, top: number, color: number, bottom = 0) {
  // Leave the axis-aligned planes to the twigs and the crown tip.
  for (const a of [0.173, 0.173 + Math.PI / 2]) {
    const at = (w: number, y: number): Point => [w * Math.cos(a), y, w * Math.sin(a)]
    k.quad(at(-r, bottom), at(r, bottom), at(top, h), at(-top, h), color, Surface.Bark)
  }
}

import { snowFree } from '../data/scenery'

// Wind-laid snow gradually meets the surrounding ground, with a compressed
// trough against the bark. The outer skirt extends below the ground plane.
export function rootSnow(k: WorldKit, r: number) {
  if (snowFree) return
  const count = 16
  const point = (i: number, level: number): Point => {
    const a = (i / count) * Math.PI * 2
    const crest = 0.79 + 0.16 * Math.cos(a + 0.5) + 0.13 * Math.sin(a * 3) + 0.1 * Math.cos(5 * a - 0.45)
    const w =
      r *
      [0.78, 1.33, 2.05, 2.98][level] *
      (1 + level * 0.064 * Math.sin(3 * a + 1.25) + 0.053 * Math.cos(a * 5))
    const h = [r * 0.26, r * 0.58 * crest, r * 0.32 * crest, -0.038][level]
    return [w * Math.cos(a), h, w * Math.sin(a)]
  }
  for (let i = 0; i < count; i++)
    for (let ring = 0; ring < 3; ring++)
      k.quad(
        point(i, ring),
        point(i + 1, ring),
        point(i + 1, ring + 1),
        point(i, ring + 1),
        [0xcbd9e5, 0xeff4fa, 0xe8f0f8][ring],
      )
}

// Each limb carries a fan facing the sky and an intersecting hanging spray.
// The tapered cross-sections stay fixed when orbiting or flying overhead.
export function buildPine(k: WorldKit, seed: number, close: boolean, distant = false) {
  const rand = randomSeed(seed)
  const lean = seed === 356
  const layers = close ? 13 : distant ? 2 : 4
  const base = lean ? 1.89 : 1.33
  const width = (lean ? 2.34 : 2.66) * (close ? 1 : lean ? (distant ? 1.24 : 1.18) : 1.135)
  if (close) k.cylinder(0, 4.81, 0, 0.029, lean ? 0.211 : 0.247, 9.72, 9, 0x604b3e, 0, 0, 0, Surface.Bark)
  else trunkProfile(k, 9.63, 0.257, 0.044, 0x584737)
  if (close) {
    k.cylinder(0, 0.38, 0, 0.218, 0.354, 0.78, 9, 0x655244, 0, 0, 0, Surface.Bark)
    rootSnow(k, 0.338)
  }
  if (!close) {
    // Fill the interior of the distant crown with two intersecting tiers.
    for (let j = 0; j < 2; j++) {
      for (const offset of [0, 3.42]) {
        // The tiers overlap vertically. Stagger their azimuths so they never
        // draw two different needle textures on the same plane.
        const a = (j * Math.PI) / 2 + (offset ? 0.79 : 0.33)
        const point = (w: number, y: number): Point => [Math.cos(a) * w, y, Math.sin(a) * w]
        const r = width * (offset ? 0.59 : 0.96),
          y = base - 0.51 + offset
        k.quad(
          point(-r, y),
          point(r, y),
          point(r * 0.64, y + 4.92),
          point(-r * 0.64, y + 4.92),
          offset ? 0xe9f5f6 : 0xc6cece,
          j % 2 ? Surface.Needles : Surface.Spruce,
        )
      }
    }
  }
  for (let j = 0; j < layers; j++) {
    const t = j / layers
    const count = close ? Math.round(10 - 4 * t) : 3
    const phase = rand() * Math.PI * 2
    for (let i = 0; i < count; i++) {
      const a = phase + (Math.PI * 2 * (i + rand() * 0.39)) / count
      const si = Math.sin(a),
        co = Math.cos(a)
      const radius = width * Math.pow(1 - t, lean ? 0.79 : 0.69) * (0.78 + rand() * 0.33)
      const joint = base + 1.1 + t * (8.13 - base) + (rand() - 0.5) * 0.57
      const fall = radius * (0.27 + rand() * 0.47) - t * t * 0.68
      const spread = (close ? 0.75 : 1.63) * (0.27 + radius * 0.62)
      const side = (rand() - 0.5) * 0.29
      const point = (r: number, h: number, u: number): Point => [
        co * r * radius - si * (u + r * side),
        joint - r * fall + h,
        si * r * radius + co * (u + r * side),
      ]
      const tint = j < 2 ? 0xc1c9c9 : i % 2 ? 0xffffff : 0xe9f1ec
      const kind = rand() < (lean ? 0.5 : 0.82) ? Surface.Needles : Surface.Spruce
      const tilt = (rand() - 0.5) * 0.6
      const r = spread * 0.53
      k.quad(
        point(-0.03, -tilt, -r * 0.72),
        point(-0.03, tilt, r * 0.72),
        point(1.09, tilt, r),
        point(1.09, -tilt, -r),
        tint,
        kind,
      )
      if (close || (!distant && i === j % count)) {
        const h = close ? 0.25 + radius * 0.19 : 0.48 + radius * 0.21
        k.quad(
          point(0, -h * 0.74, -r * 0.22),
          point(0, h * 0.7, r * 0.22),
          point(1.08, h * 0.73, r * 0.35),
          point(1.08, -h, -r * 0.35),
          tint,
          i % 3 ? Surface.Spruce : Surface.Needles,
        )
      }
      if (close && j < 8) {
        const end = point(0.76, -0.05, 0)
        const r = 0.035 - 0.016 * t
        k.quad(
          [0, joint - r, 0],
          [end[0], end[1] - r * 0.37, end[2]],
          [end[0], end[1] + r * 0.37, end[2]],
          [0, joint + r, 0],
          0x564338,
        )
      }
    }
  }
  for (let j = 0; j < 3; j++) {
    const a = (j * Math.PI) / 3,
      x = Math.cos(a),
      z = Math.sin(a)
    k.quad(
      [-0.73 * x, 8.18, -0.73 * z],
      [0.73 * x, 8.18, 0.73 * z],
      [0.24 * x, 10.19, 0.24 * z],
      [-0.24 * x, 10.19, -0.24 * z],
      0xffffff,
      Surface.Needles,
    )
  }
}
