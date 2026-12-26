import type { Scene } from 'three'
import { gates, gateWorld, fenceStart, pillars, south, type Gate } from '../data/campus'
import { randomSeed } from '../engine/random'
import { Surface, type WorldKit } from './kit'
import type { Inscriptions } from './inscriptions'
import { buildSnowman } from './landmarks'
import { snowFree } from '../data/scenery'
import { snowman } from './layout'
import { snow, glazing } from './facade'
import { buildWestGate } from './west-gate'
import { buildSouthGate } from './south-gate'

const stone = 0xd4c3b7,
  dark = 0x524d52,
  brass = 0xb17e48

function fence(k: WorldKit, g: Gate) {
  for (const s of [-1, 1])
    for (let j = 0; j < 12; j++) {
      const u = s * (fenceStart(g) + 2.5 + j * 5)
      k.box(u, 0.34, 0.7, 5, 0.68, 0.63, 0x988f90)
      k.box(u, 0.73, 0.7, 5.048, 0.15, 0.71, snow)
      k.box(u, 1.69, 0.7, 5, 0.085, 0.113, 0x424c58)
      k.box(u, 1.77, 0.7, 5.038, 0.081, 0.126, snow)
      // Crossed faces keep the slim bars visible both head-on and in profile.
      for (let t = -6; t <= 6; t++) {
        const x = u + t * 0.38
        k.panel(x, 1.26, 0.7, 0.057, 0.99, 0x404956)
        k.quad([x, 0.78, 0.66], [x, 1.76, 0.66], [x, 1.76, 0.74], [x, 0.78, 0.74], 0x404956)
      }
      k.box(u - s * 2.5, 1, 0.7, 0.76, 2, 0.86, stone)
      k.box(u - s * 2.5, 2.06, 0.7, 0.88, 0.18, 0.97, snow)
    }
}

function banners(k: WorldKit, signs: Inscriptions, g: Gate) {
  for (const s of [-1, 1]) {
    const x = s * 6.35,
      z = 12.35
    k.box(x + s * 0.5, 3.6, z, 1.12, 0.057, 0.058, dark)
    k.box(x + s * 0.53, 1.585, z, 0.82, 0.047, 0.077, brass)
    const [sx, sz] = gateWorld(g, x + s * 0.53, z + 0.016)
    signs.panel(sx, 2.585, sz, 0.75, 2.035, g.angle, ['banner', g.id === 'east_gate' ? '东门' : '安徽财大'])
    for (const dx of [0.23, 0.82]) k.cylinder(x + s * dx, 1.514, z, 0.02, 0.04, 0.16, 5, 0xe3a645)
  }
}

function eastBooths(k: WorldKit, signs: Inscriptions, g: Gate) {
  for (const p of pillars) if (p.g === g) k.box(p.u, 1.8, p.v, 0.48, 3.6, 0.48, stone)
  for (const s of [-1, 1]) {
    const u = s * 7.87
    k.box(u, 1.59, 0, 2.29, 3.18, 3.19, 0x576973)
    k.box(u, 0.49, 0, 2.49, 0.98, 3.44, 0x7e7370, 0, 0, 0, Surface.Granite)
    for (const side of [-1, 1]) {
      const x = u + side * 1.176
      for (let j = 0; j < 4; j++) {
        const z = (j - 1.5) * 0.764
        k.quad(
          [x, 1.09, z - 0.353],
          [x, 1.09, z + 0.353],
          [x, 2.88, z + 0.353],
          [x, 2.88, z - 0.353],
          0x50738a,
          Surface.Glass,
        )
      }
      k.box(x, 2.416, 0, 0.06, 0.053, 3.16, 0x384658)
      k.box(x, 1.042, 0, 0.185, 0.102, 3.31, 0xa69d91)
      k.box(x, 1.105, 0, 0.208, 0.052, 3.32, snow)
      k.box(x, 1.964, 1.626, 0.106, 1.931, 0.094, brass)
    }
    k.box(u, 3.13, 0, 2.83, 0.35, 3.89, 0xc5b7aa)
    glazing(k, u, 2.02, 1.64, 2.25, 1.86, 3, 1, 22, 0.32)
    const roof = s * 7.53
    k.box(roof, 3.48, 0, 6.93, 0.32, 4.69, dark)
    k.box(roof, 3.72, 0, 7.13, 0.16, 4.8, 0xb09177)
    k.box(roof, 3.88, 0, 7.19, 0.176, 4.87, snow)
    for (let j = 0; j < 4; j++)
      k.box(roof + s * (j * 1.43 - 2.1), 3.298, 2.02, 0.597, 0.046, 0.22, 0xffdb97, 0, 0, 0, true)
    k.glow(roof, 3.27, 1.92, 2.77, 0xffb962, 0.41)
  }
  // Keep a modest, straight entrance until the east facade can be checked.
  k.box(0, 4.55, 0, 19.97, 1.52, 1.82, 0xeee1d1)
  k.box(0, 5.43, 0, 20.21, 0.24, 2.28, dark)
  k.box(0, 5.65, 0, 20.35, 0.2, 2.35, snow)
  const [x, z] = gateWorld(g, 0, 0.958)
  signs.panel(x, 4.58, z, 8.7, 1.264, g.angle, ['lintel', '安徽财经大学'])
}

export function addGates(k: WorldKit, signs: Inscriptions, scene: Scene, figure = snowman) {
  for (const g of gates) {
    k.beginPart(g.credit)
    k.place(g.x, 0, g.z, g.angle)
    if (g.id === 'west_gate') buildWestGate(k, signs, g)
    else if (g.id === 'south_gate') buildSouthGate(k, g)
    else eastBooths(k, signs, g)
    if (g.id === 'east_gate') banners(k, signs, g)
    if (g.id !== 'south_gate') fence(k, g)
    k.finish(scene)
  }
  if (snowFree) return
  k.place(figure.x, 0, figure.z, -0.41, 0.88)
  buildSnowman(k)
  k.place()
  const rand = randomSeed(9312)
  for (const s of [-1, 1])
    for (let i = 0; i < 74; i++) {
      const x = south.x + s * (5.67 + rand() * .35),
        z = south.z + 3.8 + rand() * 12.6
      k.pebble(x, -0.05, z, 0.22 + rand() * 0.23, 0.13 + rand() * 0.11, 0.32 + rand() * 0.48, snow)
    }
}
