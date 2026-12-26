import { capSnow as snow } from '../data/scenery'
import type { Daylight } from './daylight'
import { buildResidence } from './residences'
import { southGround, southHall } from '../data/dining'
import { buildDining } from './dining'
import { buildHongde, buildQiuzhen } from './southwest'
import { buildOffice, officeMark } from './office'
import { artsPlaques, buildArts } from './arts'
import { buildCollege } from './colleges'
import { buildGym } from './gym'
import { buildMingde } from './mingde'
import { buildLibrary } from './library'
import { westInscription } from './library-gold'
import * as THREE from 'three'
import { buildings, byId, portico, type Building } from '../data/campus'
import type { Polygon } from '../data/geometry'
import type { PartRange } from '../data/authorship'
import { randomSeed } from '../engine/random'
import type { Inscriptions } from './inscriptions'
import { Surface, type Point, type WorldKit } from './kit'


const glass = 0x3f657c
const palette = {
  dorm: 0xdfc2ae,
  academic: 0xd6baa6,
  library: 0xe6d2bd,
  gym: 0xa1afbe,
  canteen: 0xe4d2b4,
  shop: 0xb77157,
}
const facades: Record<string, number> = {
  nanyuan_canteen: 0xe2c4b3,
  shensi: 0xe5e6e4,
  guangxue: 0xe8e6e2,
  bowen: 0xebeae8,
  boya: 0xeeeae4,
  qiuzhen: 0xd4cfc9,
  duxing: 0xe4e5e5,
  office_2: 0xe3dcca,
}

/** Preserve survey polygons, including the courtyard of relation/13039317.
 * Merge the extruded faces into the static vertex-colour buffer, avoiding a draw per floor. */
function shell(k: WorldKit, b: Building) {
  const points = (ring: Polygon) => ring.map(([x, z]) => new THREE.Vector2(x, -z))
  const outline = new THREE.Shape(points(b.ring))
  if (b.hole) outline.holes.push(new THREE.Path(points(b.hole)))
  const color = facades[b.placeId] ?? palette[b.kind]
  function slab(y: number, depth: number, overhang: number, tint: number, shape = outline) {
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 })
    geo.rotateX(-Math.PI / 2)
    const pos = geo.getAttribute('position')
    const a = b.area
    const v = (i: number): Point => [
      pos.getX(i) + ((pos.getX(i) - a.x) * 2 * overhang) / a.w,
      pos.getY(i) + y,
      pos.getZ(i) + ((pos.getZ(i) - a.z) * 2 * overhang) / a.d,
    ]
    for (let i = 0; i < pos.count; i += 3)
      k.triangle(
        v(i),
        v(i + 1),
        v(i + 2),
        tint,
        tint !== color
          ? Surface.Matte
          : b.kind === 'dorm' || b.kind === 'shop'
            ? Surface.Brick
            : Surface.Granite,
      )
    geo.dispose()
  }
  if (b.placeId === 'nanyuan_canteen') {
    slab(0, southHall.top, 0, color, new THREE.Shape(points(southGround)))
    slab(southHall.top, b.height - southHall.top, 0, color)
  } else slab(0, b.height, 0, color)
  slab(b.height - 0.48, 0.49, 0.15, 0x837977)
  slab(b.height, 0.35, 0.25, snow)
}

function windowPattern() {
  const rand = randomSeed(12)
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 16; i++) {
      const x = i * 64,
        y = j * 64
      const glow = rand() < 0.31
      ctx.fillStyle = '#48525c'
      ctx.fillRect(x + 7, y + 10, 50, 37)
      const g = ctx.createLinearGradient(0, y + 10, 0, y + 48)
      g.addColorStop(0, glow ? '#fff0ba' : '#829db0')
      g.addColorStop(1, glow ? '#e69951' : '#354f66')
      ctx.fillStyle = g
      ctx.fillRect(x + 9, y + 12, 46, 33)
      ctx.fillStyle = glow ? '#8d6e56' : '#334551'
      ctx.fillRect(x + 8, y + 21, 47, 1.25)
      for (let k = 1; k < 3; k++) ctx.fillRect(x + 8 + k * 15.6, y + 12, 1.5, 34)
      ctx.fillStyle = '#756b66'
      ctx.fillRect(x + 5, y + 47, 54, 3)
      ctx.fillStyle = '#f3f7ff'
      ctx.fillRect(x + 4, y + 46, 56, 2.5)
    }
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  return map
}

function entrance(k: WorldKit, signs: Inscriptions, b: Building) {
  const { x, z, yaw, width, awningW } = portico(b)
  const h = 5.85
  k.place(x, 0, z, yaw)
  k.box(0, h * 0.5, 0.22, width, h, 0.5, glass)
  const awningH = 4.2
  k.box(0, 2.2, 0.84, Math.min(9, width), 4.4, 0.88, 0x453c3a)
  for (let i = -1; i <= 1; i++) {
    const x = i * Math.min(2.8, width * 0.28),
      dw = Math.min(2.53, width * 0.25)
    k.box(x, 2.01, 1.31, dw, 3.91, 0.09, 0x4c6e81, 0, 0, 0, Surface.Glass)
    k.box(x, 3.36, 1.415, dw - 0.04, 1, 0.14, 0xffce80, 0, 0, 0, true)
    k.box(x, 1.38, 1.41, 0.085, 2.97, 0.12, 0xac987f)
    k.box(x + 0.14, 1.44, 1.51, 0.049, 0.64, 0.11, 0xdbb571)
  }
  k.box(0, awningH, 1.54, awningW, 0.42, 3.15, 0x635452)
  k.box(0, awningH + 0.3, 1.54, awningW + 0.22, 0.21, 3.44, snow)
  const name = b.name.split('(')[0].replace('南苑学生宿舍', '南苑')
  const panelW = Math.min(width, 8.7)
  const panelY = awningH + 1.24
  {
    const color = 0x673c32
    k.box(0, panelY, 1.46, panelW, 1.66, 1.63, color)
    k.box(0, panelY + 0.866, 1.46, panelW + 0.09, 0.119, 1.74, snow)
    signs.label(name, x + Math.sin(yaw) * 2.33, panelY, z + Math.cos(yaw) * 2.33, panelW, yaw)
  }
  for (const s of [-1, 1]) {
    k.box(s * awningW * 0.446, awningH * 0.5, 2.6, 0.26, awningH, 0.28, 0xc8b9a7)
    k.glow(s * awningW * 0.33, awningH - 0.4, 2.35, 3.6, 0xffb25a, 0.41)
  }
  k.place()
}

// Lanterns and a double-sided sign span the pedestrian aisle between the two rows of stalls.
function nightMarket(k: WorldKit, signs: Inscriptions) {
  const market = byId.qingchun_market
  const wood = 0x6c3c30,
    gold = 0xf4b454
  const span = market.size_hint![0] * 0.34 - 5
  k.place(market.x, 0, market.z)
  function lantern(u: number, y: number, v: number, r: number) {
    k.sphere(u, y, v, r, r * 1.13, r, 0xe4442c, true)
    for (const sign of [-1, 1])
      k.cylinder(u, y + sign * r * 1.03, v, r * 0.52, r * 0.52, r * 0.23, 6, gold, 0, 0, 0, true)
    k.cylinder(u, y - r * 1.57, v, 0.021, r * 0.13, r * 0.8, 4, 0xc62920)
    k.glow(u, y, v, r * 5.4, 0xff7035, 0.47)
  }
  for (const offset of [-20, 20]) {
    k.box(0, 5.6, offset, span * 2 + 0.4, 0.48, 0.39, wood)
    k.box(0, 5.91, offset, span * 2 + 0.45, 0.15, 0.52, snow)
    k.box(0, 5.48, offset, 7.2, 1.98, 0.55, 0x9d2f24)
    k.box(0, 6.58, offset, 7.46, 0.22, 0.7, snow)
    for (const side of [-1, 1]) {
      signs.label(market.title, market.x, 5.49, market.z + offset + side * 0.3, 8.5, side === 1 ? 0 : Math.PI)
      k.box(0, 5.48 + side * 0.87, offset, 6.94, 0.058, 0.58, gold)
      k.box(side * 3.44, 5.48, offset, 0.058, 1.79, 0.58, gold)
      for (const u of [4.3, 6.65]) {
        const y = u > 5 ? 4.33 : 4.79
        k.box(u * side, (5.43 + y) / 2, offset, 0.048, 5.43 - y, 0.048, wood)
        lantern(u * side, y, offset, 0.5)
      }
    }
  }
  for (const v of [-64, -49, -31, -8, 8, 31, 49, 64]) {
    const h = (x: number) => 4.82 + x * x * 0.014
    const step = span / 6
    for (let i = -6; i < 6; i++) {
      const x = i * step,
        dy = h(x + step) - h(x)
      k.box(
        x + step / 2,
        h(x) + dy / 2,
        v,
        Math.hypot(step, dy) + 0.02,
        0.042,
        0.042,
        wood,
        0,
        0,
        Math.atan2(dy, step),
      )
      if (i % 3 === 0 && i !== -6) lantern(x, h(x) - 0.28, v, 0.28)
      else {
        k.sphere(x, h(x) - 0.094, v, 0.104, 0.123, 0.104, 0xffe08d, true)
        k.glow(x, h(x) - 0.094, v, 1.63, 0xffc451, 0.72)
      }
    }
  }
  k.place()
}

export function addBuildings(scene: THREE.Group, k: WorldKit, signs: Inscriptions, light: Daylight) {
  const verts: number[] = [],
    uv: number[] = []
  const windows: PartRange[] = []
  nightMarket(k, signs)
  k.finish(scene)
  for (const [i, b] of buildings.entries()) {
    if (i && b.kind !== buildings[i - 1].kind) k.finish(scene)
    const landmark = b.id === 'mingde' || b.id === 'library'
    if (landmark || b.id === 'office_1') k.finish(scene)
    k.beginPart(b.credit)
    k.place()
    if (b.id === 'office_1') {
      buildOffice(k, b)
      k.finish(scene)
      const mesh = scene.children.at(-1) as THREE.Mesh
      mesh.name = 'B209 · 1 号办公楼'
      mesh.userData.snowAUFE = mesh.geometry.userData.snowAUFE = officeMark
      continue
    }
    if (landmark) {
      if (b.id === 'mingde') buildMingde(k, signs, b)
      else scene.add(westInscription(buildLibrary(k, signs, b), b.credit, light))
      k.finish(scene)
      continue
    }
    if (b.id === 'hongde' || b.id === 'qiuzhen') {
      if (b.id === 'hongde') buildHongde(k, signs, b)
      else buildQiuzhen(k, signs, b)
      k.finish(scene)
      continue
    }
    if (b.placeId === 'yishu') {
      // Own massing, doors and signs: no generic shell, portal or name board.
      buildArts(k)
      k.finish(scene)
      scene.add(artsPlaques(light))
      continue
    }
    if (b.id !== 'shensi' && b.id !== 'guangxue') shell(k, b)
    if (b.kind === 'canteen') {
      buildDining(k, signs, b)
      k.finish(scene)
      continue
    }
    if (b.kind === 'academic') {
      buildCollege(k, signs, b)
      k.finish(scene)
      continue
    }
    if (b.kind === 'gym') {
      buildGym(k, signs, b)
      k.finish(scene)
      continue
    }
    if (b.kind === 'shop') {
      const { x, z, d } = b.area
      const side = Math.sign(byId.qingchun_market.x - x)
      for (let j = -2; j <= 2; j++) {
        const u = x + side * 5.34,
          v = z + (j * d) / 5
        const trim = (j + i) % 2 ? 0xaa3827 : 0x275059
        k.box(x + side * 5, 2.1, z + (j * d) / 5, 0.34, 3.7, d / 5 - 0.25, 0x814733)
        k.box(
          x + side * 5.21,
          2.44,
          v,
          0.2,
          2.3,
          d / 5 - 0.65,
          [0xf5a660, 0xffd88b, 0xffc76a][(j + i) % 3],
          0,
          0,
          0,
          true,
        )
        k.box(u, 2.84, v, 0.1, 0.11, 5.6, 0x795043)
        for (const t of [-1.95, -0.69, 0.69, 1.95]) k.box(u, 2.44, v + t, 0.11, 2.35, 0.097, 0x845044)
        k.box(u + side * 0.015, 1.39, v, 0.153, 2.78, 1.53, trim)
        k.box(u + side * 0.087, 1.71, v, 0.047, 1.77, 1.17, 0x49616b)
        k.box(u + side * 0.127, 1.14, v - 0.48, 0.043, 0.4, 0.054, 0xffcd64)
        k.box(x + side * 5.6, 4.36, v, 1.55, 0.3, d / 5 - 0.13, trim, 0, 0, -side * 0.2)
        k.box(x + side * 5.6, 4.58, z + (j * d) / 5, 1.57, 0.19, d / 5 - 0.09, snow, 0, 0, -side * 0.2)
        k.box(x + side * 6.31, 4.03, v, 0.085, 0.38, d / 5 - 0.12, trim)
        k.box(x + side * 6.31, 3.88, v, 0.093, 0.047, d / 5 - 0.16, 0xedbd74)
      }
      continue
    }
    const start = verts.length / 3
    buildResidence(k, b, verts, uv, i)
    windows.push({ ...b.credit, start, count: verts.length / 3 - start })
    entrance(k, signs, b)
    if (b.kind === 'dorm' && i % 6 === 0) k.finish(scene)
  }
  k.finish(scene)
  const geo = new THREE.BufferGeometry()
  geo.userData.campusWindows = windows
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  scene.add(new THREE.Mesh(geo, light.dormWindows(windowPattern())))
}
