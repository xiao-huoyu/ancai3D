import { lampSnow as frost } from '../data/scenery'
import { WorldKit } from './kit'


const iron = 0x242532,
  wood = 0x794632
export function buildLamp(k: WorldKit) {
  k.cylinder(0, 0.25, 0, 0.16, 0.22, 0.5, 8, iron)
  k.cylinder(0, 1.75, 0, 0.055, 0.098, 2.9, 8, iron)
  for (const y of [0.5, 0.67, 2.92, 3.1]) k.cylinder(0, y, 0, 0.112, 0.112, 0.08, 8, 0x55413a)
  k.cylinder(0, 3.22, 0, 0.28, 0.1, 0.2, 6, iron)
  k.cylinder(0, 3.6, 0, 0.31, 0.215, 0.58, 6, 0xffdf92, 0, 0, 0, true)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    k.box(0.273 * Math.sin(a), 3.6, 0.273 * Math.cos(a), 0.031, 0.64, 0.03, iron, 0.16, a)
  }
  k.cylinder(0, 3.96, 0, 0.086, 0.42, 0.215, 6, iron)
  k.cylinder(0, 4.03, 0, 0.06, 0.44, 0.24, 6, frost)
  k.sphere(0, 4.19, 0, 0.066, 0.11, 0.066, iron)
}

export function buildSnowman(k: WorldKit) {
  k.sphere(0, 0.52, 0, 0.6, 0.62, 0.64, frost)
  k.sphere(0, 1.08, 0, 0.456, 0.456, 0.45, frost)
  k.sphere(0, 1.63, 0, 0.348, 0.34, 0.34, frost)
  k.cylinder(0, 1.391, 0, 0.36, 0.4, 0.147, 13, 0xd6261c)
  k.box(0.19, 1.232, 0.429, 0.136, 0.46, 0.066, 0xd6261c, 0.12, 0.34, 0.105)
  for (const s of [-1, 1]) {
    k.sphere(s * 0.133, 1.671, 0.314, 0.037, 0.037, 0.037, iron)
    k.cylinder(s * 0.61, 1.17, 0, 0.024, 0.04, 0.69, 6, wood, 0, 0, -s * 1.05)
    k.cylinder(s * 0.78, 1.34, 0, 0.014, 0.025, 0.21, 5, wood, 0, 0, -s * 0.35)
  }
  for (let i = -2; i <= 2; i++) k.sphere(i * 0.054, 1.478 + i * i * 0.011, 0.306, 0.015, 0.015, 0.016, iron)
  for (const y of [0.947, 1.174]) k.sphere(0, y, 0.439, 0.046, 0.046, 0.046, iron)
  k.cylinder(0, 1.589, 0.449, 0.012, 0.067, 0.24, 7, 0xff7925, 1.48)
  k.cylinder(0, 1.88, 0, 0.43, 0.43, 0.046, 16, iron, 0, 0, 0.076)
  k.cylinder(0, 2, 0, 0.25, 0.22, 0.25, 16, iron, 0, 0, 0.076)
  k.cylinder(0, 2.13, 0, 0.244, 0.25, 0.06, 16, frost, 0, 0, 0.076)
}
