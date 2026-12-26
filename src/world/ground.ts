import type { Daylight } from './daylight'
import { innerLane } from '../data/south'
import * as THREE from 'three'
import {
  boundary,
  buildings,
  byId,
  flagBase,
  stands,
  portico,
  gates,
  lake,
  parking,
  pillars,
  pitches,
  roads,
  south,
  stadium,
  westBeds,
  westRow,
  westLamps,
  westLodge,
  axisPlinth,
  gymSouth,
} from '../data/campus'
import { bounds, rectangle, type Polygon, type XZ } from '../data/geometry'
import { randomSeed } from '../engine/random'
import fragment from '../shaders/ground.frag.glsl?raw'
import { snowFree } from '../data/scenery'
import { isTree, snowman, type Prop } from './layout'
import { hedges } from '../data/beds'
import { artsFootprint } from '../data/arts'
import { artCircle, trafficCircle } from '../data/planting'
import { snowyTerrain } from './ice'

function texture(ctx: CanvasRenderingContext2D) {
  const map = new THREE.CanvasTexture(ctx.canvas)
  map.anisotropy = 4
  return map
}
function surface(w: number, h: number) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el.getContext('2d')!
}

// Keep the surveyed outlines and road markings. Only their surface changes.
const barePalette: Record<string, string> = {
  '#edf4fc':'#8fa763', '#bbc9ba':'#87a65b', '#bac7b8':'#7a9b54', '#c3cfc8':'#849756',
  '#c6d6d6':'#778f49', '#cededa':'#879d4f', '#cfdfdc':'#92a860', '#d8e2dd':'#829751',
  '#c1d1d0':'#829350', '#d4dfdc':'#849850', '#d2dfdc':'#91a55e', '#b6c9b6':'#8aa055',
  '#c9d9d5':'#899e5e', '#d4e0dc':'#778e52', '#a5ab94':'#849846', '#c8c9b3':'#92a65a',
  '#b9b9a4':'#889f56', '#acb4a6':'#759146', '#b6b9ae':'#7a9652', '#dce8e5':'#817552',
  '#8392a7':'#71777e', '#919fb2':'#696e75', '#909aa9':'#6c7379', '#969eab':'#958f84',
  '#aab6c5':'#6e747a', '#abb8cb':'#818589', '#f8f9fc':'#c9c7b8', '#dbe2ef':'#cfc7bd',
  '#e2e8e8':'#c8b698', '#e5edf0':'#c7bca7', '#fbfdff':'#c5baa4', '#e5eaec':'#d0ccc2',
  '#eef3fa':'#d4cabc', '#c1cbdb':'#aaa5a2', '#c4cedc':'#bbae9c', '#d8dfe4':'#c8b9a4',
  '#afb6c0':'#bba99c', '#c3cede':'#c1b8ac', '#c0cada':'#bfb5a8', '#c9d2df':'#c5bbab',
  '#cfdaeb':'#c3b9a8', '#c1cbda':'#b8b1aa', '#ccd7e0':'#cec6bb', '#d8dee5':'#ccc7bb',
  '#cad3df':'#b8b3a8', '#d7dfeb':'#c7bdaf', '#cbd6e2':'#c0baaf', '#c2cfda':'#b3ada1',
  // Joints and edging strips: worn grey-brown stone once the snow is gone.
  '#98a5b4':'#a79f92', '#9aa8b6':'#a89f93', '#919fad':'#9c958a', '#8395a4':'#968f85',
  '#929eaf':'#9f978b', '#a6b0bb':'#aba294', '#909aa1':'#9b948a', '#9fabb9':'#a69e92',
  '#a1acac':'#a39d8f', '#afbbce':'#a9a396', '#9eadaf':'#a19a8d', '#afbdba':'#aaa396',
  '#a7b8b6':'#aaa28f', '#a9b9b9':'#aca491', '#b7c5c8':'#a9a48f', '#afbaca':'#a7a297',
  '#adbaca':'#7d8186', '#abbac7':'#7d8186', '#bdc9d6':'#8a8c8e', '#b1becc':'#8b8d8f',
  '#b7c3d1':'#a9a59d', '#a4b3bb':'#a8a090', '#a1aaa7':'#a09a8d',
  '#d2e0d8':'#799453', '#c2ccd6':'#b4afa6', '#d9dee3':'#c5b9ab', '#b9c6d6':'#ada79a',
}
const tone = (color: string) => snowFree ? barePalette[color] ?? color : color

/** A seamless snow/slush tile. G stores roughness, R snow brightness and B the fine crystals. */
function winterSurface() {
  const size = 512,
    ctx = surface(size, size),
    img = ctx.createImageData(size, size)
  const rand = randomSeed(128)
  const layers = [5, 11, 25, 64, 128].map((n) => {
    const noise = Float32Array.from({ length: n * n }, rand)
    const get = (x: number, y: number) => noise[(x % n) + n * (y % n)]
    return (x: number, y: number) => {
      const u = (x * n) / size,
        v = (y * n) / size
      const a = Math.floor(u),
        b = Math.floor(v)
      const dx = u - a,
        dy = v - b
      return (
        (get(a, b) * (1 - dx) + get(a + 1, b) * dx) * (1 - dy) +
        (get(a, b + 1) * (1 - dx) + get(a + 1, b + 1) * dx) * dy
      )
    }
  })
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = 4 * (y * size + x)
      const wet = layers.reduce((t, layer, j) => t + layer(x, y) * [0.3, 0.24, 0.19, 0.16, 0.11][j], 0)
      const grain = rand()
      img.data[i] = 255 * (wet * 0.8 + grain * 0.2)
      img.data[i + 1] = 255 * THREE.MathUtils.smoothstep(wet, 0.24, 0.66)
      img.data[i + 2] = 255 * grain
      img.data[i + 3] = 255
    }
  ctx.putImageData(img, 0, 0)
  const map = texture(ctx)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  return map
}

export function trace(ctx: CanvasRenderingContext2D, poly: Polygon, close = true) {
  ctx.beginPath()
  ctx.moveTo(...poly[0])
  for (let i = 1; i < poly.length; i++) ctx.lineTo(...poly[i])
  if (close) ctx.closePath()
}

function athletics(ctx: CanvasRenderingContext2D, path: Polygon) {
  const { x, z, w, d } = bounds(path)
  ctx.save()
  trace(ctx, path)
  ctx.clip()
  ctx.fillStyle = '#b4cdcb'
  ctx.fill()
  ctx.translate(x, z)
  const oval = (ratio: number) => {
    const a = w * ratio,
      b = d * 0.5 - (0.48 - ratio) * w
    ctx.beginPath()
    ctx.roundRect(-a, -b, a * 2, b * 2, a)
  }
  oval(0.412)
  ctx.fillStyle = '#c47c70'
  ctx.fill()
  ctx.strokeStyle = '#fff2e7'
  ctx.lineWidth = 0.27
  for (let i = 0; i < 7; i++) {
    oval(0.405 - i * 0.0102)
    ctx.stroke()
  }
  oval(0.333)
  ctx.fillStyle = '#8bb697'
  ctx.fill()
  ctx.beginPath()
  ctx.strokeRect(-w * 0.241, -d * 0.275, w * 0.482, d * 0.55)
  ctx.moveTo(-w * 0.24, 0)
  ctx.lineTo(w * 0.24, 0)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 0, 8.5, 0, 2 * Math.PI)
  ctx.stroke()
  for (const s of [-1, 1]) {
    ctx.strokeRect(-w * 0.14, s * d * 0.275, w * 0.28, -s * 11)
    ctx.strokeRect(-w * 0.075, s * d * 0.275, w * 0.15, -s * 5)
  }
  ctx.restore()
}

function campusCanvas(props: Prop[], density: number, figure: typeof snowman) {
  const ctx = surface(1024 * density, 1280 * density)
  ctx.scale(density, density)
  ctx.translate(512, 670)
  function fill(poly: Polygon, color: string) {
    trace(ctx, poly)
    ctx.fillStyle = tone(color)
    ctx.fill()
  }
  function stroke(poly: Polygon, width: number, color: string, close = false) {
    trace(ctx, poly, close)
    ctx.lineWidth = width
    ctx.strokeStyle = tone(color)
    ctx.stroke()
  }
  ctx.fillStyle = snowFree ? '#8d9f71' : '#d3e1ef'
  ctx.fillRect(-512, -670, 1024, 1280)
  fill(boundary, '#edf4fc')
  stroke(boundary, 2.6, '#afbbce', true)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  fill(parking, '#abb8cb')
  const plaza = byId.ceremony_plaza
  fill(rectangle(plaza.x, plaza.z, 56, 86), '#dbe2ef')
  const market = byId.qingchun_market
  fill(rectangle(market.x, market.z, 18, 150), '#eef3fa')
  fill(rectangle(market.x, market.z, 7, 154), '#c1cbdb')
  for (const sign of [-1, 1]) fill(rectangle(market.x + sign * 3.85, market.z, 0.2, 154), '#afbac8')
  // The brighter pedestrian paving is illustrative. Preserve the OSM service road centerlines.
  stroke(
    [
      [-320, 44.8],
      [byId.library.x, byId.library.z],
      [41, 128],
    ],
    15,
    '#c3cede',
  )
  stroke(
    [
      [39, 250],
      [39, 528],
    ],
    16,
    '#c0cada',
  )
  for (const g of gates) {
    ctx.save()
    ctx.translate(g.x, g.z)
    ctx.rotate(-g.angle)
    ctx.fillStyle = snowFree ? '#c4b9a6' : '#e4eaf3'
    ctx.fillRect(-g.width / 2, -30, g.width, 23)
    ctx.fillRect(-18, -7, 36, 11)
    ctx.fillStyle = snowFree ? '#c8bba4' : '#e0e9f6'
    ctx.fillRect(-13, 4, 26, 50)
    ctx.fillStyle = snowFree ? '#ada89e' : '#c2cfdc'
    ctx.fillRect(-5, -68, 10, 122)
    ctx.fillStyle = snowFree ? '#beb5a7' : '#dfe8f2'
    ctx.fillRect(-4.87, -68, 9.74, 122)
    ctx.restore()
  }
  // Connect the doors to their immediate aprons. Draw the roads last so
  // these schematic, snow-covered footpaths never replace a mapped lane.
  for (const b of buildings) {
    if (b.kind === 'shop' || b.kind === 'gym' || b.id === 'mingde' || b.id === 'library') continue
    const { x, z, yaw, awningW } = portico(b)
    const dorm = b.kind === 'dorm',
      dining = b.kind === 'canteen'
    const width = dining ? 38 : dorm ? awningW + 0.4 : Math.min(32, b.area.w * 0.57),
      reach = dorm ? 6.85 : 12.5
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(-yaw)
    ctx.fillStyle = snowFree ? '#b7b1a9' : '#d4dbe5'
    ctx.fillRect(-width / 2, 0, width, reach)
    ctx.fillStyle = snowFree ? '#97948d' : '#b7bfcb'
    for (const s of [-1, 1]) ctx.fillRect(s * width * 0.464, 0, 0.27, reach)
    for (let j = 0; j < reach; j += 3.25) ctx.fillRect(-width / 2, j, width, 0.163)
    ctx.fillStyle = snowFree ? '#c5b9a6' : '#c9d3e0'
    ctx.fillRect(dorm ? -1.96 : -3.62, reach, dorm ? 3.92 : 7.24, dorm ? 5.1 : 8.26)
    ctx.restore()
    stroke(b.placeId === 'yishu' ? artsFootprint : b.ring, dorm ? 3.71 : 5.1, '#b9c6d6', true)
  }
  // Courtyard and approach from the existing lane between P and K.
  const h = byId.hongde
  fill(rectangle(h.x + 49, h.z, 26, 83), '#c2ccd6')
  fill(rectangle(h.x + 52, h.z + 10, 25, 44), '#d9dee3')
  fill(rectangle(h.x + 58, h.z - 17, 11, 20), '#bbc9ba')
  fill(rectangle(h.x + 54, h.z + 22, 6, 13), '#bac7b8')
  fill(rectangle(h.x, h.z, 31, 55), '#c3cfc8')
  stroke([[h.x - 37,h.z - 49],[h.x + 46,h.z - 49],[-210,378]], 5.6, '#adbaca')
  stroke([[h.x + 61,h.z - 41],[h.x + 61,h.z + 40],[-209,450]], 5.6, '#abbac7')
  stroke([[-210,378],[-176,383],[-173,404]], 6, '#bdc9d6')
  // Walkways on either side of the axis. Distinguish the plaza's warm
  // stone borders and the strips of planting behind the south screen.
  for (const s of [-1, 1]) {
    fill(rectangle(plaza.x + s * 25.07, 418, 7.18, 106), '#c6d6d6')
    fill(rectangle(plaza.x + s * 25.07, 487.2, 6.42, 33.18), '#cededa')
    fill(rectangle(plaza.x + s * 12.31, 334.4, 4.6, 23.18), '#cfdfdc')
    for (const x of [22.8, 31.4, 40.6]) fill(rectangle(plaza.x + s * x, 334.5, 7.6, 22.2), '#cfdfdc')
    fill(rectangle(40 + s * 23.6, 244.3, 21.9, 13.66), '#a1acac')
    fill(rectangle(40 + s * 23.6, 244.3, 21.45, 13.21), '#d8e2dd')
    fill(rectangle(40 + s * 17.31, 275.7, 4.56, 10.1), '#c1d1d0')
  }
  stroke(
    [
      [3, 144],
      [11, 129],
      [22, 118],
      [40, 113],
      [65, 117],
      [78, 128],
      [96, 132],
      [116.6, 132.4],
      [130, 135.4],
      [140, 133.9],
    ],
    4.2,
    '#c9d2df',
  )
  stroke(
    [
      [-163, 95],
      [-132, 90],
      [-84, 97],
      [-59, 116],
      [-43, 133],
      [-18, 131],
      [5, 124],
      [21, 113],
      [40, 113],
    ],
    4.7,
    '#c4cedc',
  )
  stroke(
    [
      [133, 185],
      [138, 187],
      [151, 195],
      [170, 203],
    ],
    4.1,
    '#cfdaeb',
  )
  stroke(
    [
      [94, 240],
      [93, 248],
      [95, 258],
      [103, 267],
    ],
    3.59,
    '#c1cbda',
  )
  stroke(
    [
      [166, 254],
      [169, 275],
      [168, 298],
      [165, 321],
      [176, 348],
    ],
    4.23,
    '#ccd7e0',
  )
  for (const [offset, color] of [
    [2.2, '#afbaca'],
    [1.5, '#f8f9fc'],
    [0, '#8392a7'],
  ] as const) {
    for (const r of roads) stroke(r.path, r.width + offset, color)
  }
  ctx.setLineDash([2.8, 4.2])
  for (const r of roads) if (r.width >= 10) stroke(r.path, 0.21, '#eff3ea')
  ctx.setLineDash([])
  // The central paths branch around the south screen and west planting beds.
  // Keep through roads visible where the paving crosses the marked lanes.
  function paving(x: number, z: number, w: number, d: number, step: number) {
    fill(rectangle(x, z, w, d), '#d8dee5')
    for (let u = -w / 2; u <= w / 2 + 0.01; u += step)
      stroke(
        [
          [x + u, z - d / 2],
          [x + u, z + d / 2],
        ],
        0.249,
        '#98a5b4',
      )
    for (let v = -d / 2; v <= d / 2 + 0.01; v += step)
      stroke(
        [
          [x - w / 2, z + v],
          [x + w / 2, z + v],
        ],
        0.249,
        '#9aa8b6',
      )
    for (const s of [-1, 1]) fill(rectangle(x + s * (w / 2 - 1.21), z, 0.46, d), '#919fad')
  }
  paving(39, 399, 46, 68, 4)
  paving(39, 453, 40, 40, 4)
  paving(39, 337, 76, 32, 4)
  paving(40, 277.5, 42, 10, 3.5)
  for (const s of [-1, 1]) {
    fill(rectangle(39 + s * 12.36, 337.72, 4.23, 27.52), '#afbdba')
    fill(rectangle(39 + s * 12.36, 337.72, 3.5, 26.8), '#d4dfdc')
    // White crossing marks over the east-west road in front of Mingde.
    for (let j = -5; j <= 5; j++) fill(rectangle(39 + s * 15.3, 359 + j * 0.82, 4.5, 0.395), '#e2e6df')
    fill(rectangle(39 + s * 18.8, 417.38, 0.52, 103.98), '#acb3be')
  }
  // S1: the strip below the trees continues through the gaps in the canopy.
  // The recessed edges are part of the snow surface and add no walking barrier.
  for (const x of [14.5, 63.7]) {
    fill(rectangle(x, 415, 3.36, 100), '#9eadaf')
    fill(rectangle(x, 415, 2.94, 99.58), '#c5d5d1')
    fill(rectangle(x, 415, 2.46, 99.1), '#d2dfdc')
  }
  paving(40, 255, 32, 48, 4)
  paving(40, 105, 36, 42, 6)
  paving(40, 145, 24, 40, 4)
  paving(40, 155.55, 60, 16, 8)
  for (let i = -3; i <= 3; i++) fill(rectangle(40 + i * 3.53, 153.7, 0.38, 21.71), '#9fabb9')
  const west = byId.west_gate
  const lib = byId.library
  // Grid and radial stone bands between the west gate, the gym and the
  // library. Stop at the mapped through road, leaving only crossing marks.
  paving(gymSouth.x, 15.14, 72, 28, 4)
  paving(west.x - 12, west.z, 24, 66, 4)
  paving(west.x + 69, west.z, 138, 20, 5)
  paving(-83.5, lib.z, 154, 44, 5.5)
  for (const s of [-1, 1]) {
    const lane = west.z + s * 21
    fill(rectangle(west.x + 63.5, lane, 152, 7.58), '#919fb2')
    fill(rectangle(west.x + 61.3, lane - s * 3.21, 149, 0.23), '#e5eaec')
    for (let j = 0; j < 19; j++) fill(rectangle(west.x + 9 + j * 7, lane, 3.48, 0.189), '#f4f6f8')
    for (let j = 0; j < 10; j++) fill(rectangle(-188.9, lane + 0.7 * j - 3.15, 4.41, 0.315), '#f7f9f8')
    fill(rectangle(-83.5, lib.z + s * 17.9, 152.6, 0.52), '#8395a4')
    for (let j = -5; j <= 5; j++)
      fill(rectangle(-169.52 + s * 6.48, lib.z + j * 0.766, 5.61, 0.376), '#f4f7f4')
  }
  fill(rectangle(west.x + 9.46, west.z, 10.81, 28.45), '#b6c9b6')
  for (let j = -4; j <= 4; j++) fill(rectangle(west.x - 2.55, west.z + j * 4.12, 11.84, 0.272), '#909aa1')
  ctx.beginPath()
  ctx.arc(lib.x, lib.z, 52.7, 0, 2 * Math.PI)
  ctx.fillStyle = snowFree ? '#d0c7ba' : '#d9dfe7'
  ctx.fill()
  for (const r of [42.78, 43.75, 45.69, 48.29, 50.47, 52.58]) {
    ctx.beginPath()
    ctx.arc(lib.x, lib.z, r, 0, 2 * Math.PI)
    ctx.strokeStyle = r > 47 ? '#929eaf' : '#b0b7ba'
    ctx.lineWidth = r > 47 ? 0.45 : 0.267
    ctx.stroke()
  }
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30,
      c = Math.cos(a),
      s = Math.sin(a)
    stroke(
      [
        [lib.x + 34 * c, lib.z + 34 * s],
        [lib.x + 52.52 * c, lib.z + 52.52 * s],
      ],
      0.164,
      '#a6b0bb',
    )
  }
  for (const s of [-1, 1]) {
    paving(lib.x + 45 * s, lib.z, 19.95, 32, 4)
    paving(lib.x, lib.z + 41 * s, 17.5, 28, 3.5)
    for (let i = 0; i < 5; i++) {
      fill(rectangle(lib.x + s * (48 + i * 0.815), lib.z, 0.264, 30), '#a5a7a8')
      fill(rectangle(lib.x, lib.z + s * (46 + i * 0.815), 16.3, 0.248), '#a5a7a8')
    }
  }
  ctx.beginPath()
  ctx.moveTo(-93.5, lib.z - 15.71)
  ctx.quadraticCurveTo(-81, lib.z, -93.5, lib.z + 15.71)
  ctx.quadraticCurveTo(-87.55, lib.z, -93.5, lib.z - 15.71)
  ctx.fillStyle = '#b66c5e'
  ctx.fill()
  for (const r of [5.25, 6.04]) {
    ctx.beginPath()
    ctx.arc(axisPlinth.x, axisPlinth.z, r, 0, 2 * Math.PI)
    ctx.lineWidth = 0.386
    ctx.strokeStyle = '#9a8581'
    ctx.stroke()
  }
  for (const v of westBeds) fill(rectangle(west.x - v, west.z, 4.6, 6.9), '#a1aaa7')
  for (const s of [-1, 1]) {
    fill(rectangle(west.x + 51, west.z + s * 12, 96, 4.6), '#c9d9d5')
    for (let i = 0; i < 9; i++) fill(rectangle(west.x + 10 + i * 10, west.z + s * 12, 1.45, 5.8), '#f0f1ea')
  }
  // The median is part of the street beyond the rounded south apron.
  ctx.beginPath()
  ctx.roundRect(9.1, 506.4, 59.8, 31.6, [0, 0, 7.5, 7.5])
  ctx.fillStyle = snowFree ? '#cbbdad' : '#d4dfeb'
  ctx.fill()
  fill(rectangle(38, 545.9, 880, 22.4), '#b7c3d1')
  fill(rectangle(38, 545.9, 880, 16.8), '#aab6c5')
  for (const z of [539.8, 550.9]) {
    ctx.setLineDash([3.4, 5.7])
    stroke(
      [
        [-396, z],
        [469, z],
      ],
      0.25,
      '#f4f5ed',
    )
    ctx.setLineDash([])
  }
  // A footpath, distinct from the service road, bends through the pear grove.
  const pearPath: XZ[] = [
    [140, 133.9],
    [149.3, 126.8],
    [152.2, 122.1],
    [155.2, 114.6],
    [155.3, 110.4],
    [157.3, 102],
    [158, 96.8],
    [157.4, 92.7],
    [158.7, 86.1],
    [159, 80],
  ]
  stroke(pearPath, 2.22, '#a7b8b6')
  stroke(pearPath, 1.68, '#e2e8e8')
  // Snow on paths separating the west arm planting and the two Shensi groves.
  for (const line of [
    [
      [-169, 199],
      [-154, 196],
      [-143, 196.3],
      [-136, 197.9],
      [-128, 196.4],
      [-117, 195.4],
      [-111.6, 196],
      [-106.7, 197],
      [-98.3, 204.1],
      [-89, 211],
      [-80, 210],
    ],
    [
      [-92, 145],
      [-85.7, 150.4],
      [-74.8, 160.5],
      [-71.3, 162.8],
      [-62, 164.1],
      [-60.8, 168.4],
      [-64.4, 178],
      [-71, 187],
      [-78.4, 193],
    ],
    [
      [-139.9, -124],
      [-136, -117],
      [-127.6, -107.4],
      [-113.8, -97],
      [-107.1, -89.3],
      [-100.4, -82.6],
      [-91.7, -76],
      [-85.6, -71.4],
      [-78.1, -56.7],
      [-70.8, -59.2],
      [-68.5, -63.9],
    ],
    [
      [-85.6, -71.4],
      [-81.7, -96.5],
      [-87.76, -111],
      [-100.8, -133.5],
    ],
  ] as XZ[][]) {
    stroke(line, 2.53, '#a9b9b9')
    stroke(line, 1.95, '#e2e8e8')
  }
  stroke(
    [
      [-231, 145],
      [-175, 145],
    ],
    10.6,
    '#b1becc',
  )
  fill(rectangle(39, 542.6, 24, 4.62), '#d2e0d8')
  for (const { line, width } of hedges) {
    stroke(line, width + 0.7, '#b7c5c8')
    stroke(line, width + 0.35, '#e5edf0')
  }
  ctx.beginPath()
  ctx.arc(artCircle.x, artCircle.z, artCircle.r + 2.97, 0, Math.PI * 2)
  ctx.fillStyle = '#c3ced5'
  ctx.fill()
  stroke(
    [
      [48, -49],
      [70, -53],
      [100, -60.3],
      [131.9, -68.8],
    ],
    5,
    '#cad3df',
  )
  stroke(
    [
      [77, -53.8],
      [82, -44],
      [91, -34],
      [106.6, -10.2],
      [128, -30],
    ],
    3,
    '#d7dfeb',
  )
  stroke(
    [
      [106.6, -10.2],
      [126, -1.4],
      [142, -3],
      [157, -10],
      [157, -25],
    ],
    3,
    '#cbd6e2',
  )
  stroke(
    [
      [-94.7, -18],
      [-86.4, -13.6],
      [-75, -11.9],
      [-61.5, -12.9],
      [-49, -18],
      [-39, -26],
      [-31, -39],
    ],
    3,
    '#c2cfda',
  )
  stroke(
    [
      [-98.5, -9.9],
      [-92, -5],
      [-87, 3.1],
      [-84, 11],
    ],
    2.8,
    '#c2cfda',
  )
  athletics(ctx, stadium)
  const e = byId.east_stadium
  athletics(ctx, rectangle(e.x, e.z, e.size_hint![0], e.size_hint![2]))
  for (const p of pitches) {
    const tennis = p.tags.sport === 'tennis'
    fill(p.ring, tennis ? '#7fafa5' : '#9e8588')
    stroke(p.ring, 0.4, '#d4dddf', true)
    const { x, z, w, d } = bounds(p.ring)
    ctx.fillStyle = tennis ? '#7896ad' : '#729ca6'
    ctx.fillRect(x - w * 0.39, z - d * 0.41, w * 0.78, d * 0.82)
    ctx.strokeStyle = '#f5fbfd'
    ctx.lineWidth = 0.26
    ctx.strokeRect(x - w * 0.39, z - d * 0.41, w * 0.78, d * 0.82)
    stroke(
      [
        [x - w * 0.39, z],
        [x + w * 0.39, z],
      ],
      0.27,
      '#fff',
    )
    if (tennis) {
      ctx.strokeRect(x - w * 0.255, z - d * 0.25, w * 0.51, d * 0.5)
      stroke(
        [
          [x, z - d * 0.25],
          [x, z + d * 0.25],
        ],
        0.3,
        '#fff',
      )
    } else {
      ctx.beginPath()
      ctx.arc(x, z, 1.95, 0, Math.PI * 2)
      ctx.stroke()
      for (const s of [-1, 1]) {
        ctx.strokeRect(x - 2.1, z + s * d * 0.41, 4.2, -s * 5)
        ctx.beginPath()
        ctx.arc(x, z + s * (d * 0.41 - 1.2), 5.9, s > 0 ? Math.PI : 0, s > 0 ? Math.PI * 2 : Math.PI)
        ctx.stroke()
      }
    }
  }
  // The traffic island is surrounded by a clear, snow-covered apron.
  ctx.beginPath()
  ctx.arc(trafficCircle.x, trafficCircle.z, 17.9, 0, Math.PI * 2)
  ctx.fillStyle = snowFree ? '#777c80' : '#91a0b2'
  ctx.fill()
  for (const verge of [
    [
      [235.2, 16.6],
      [236.4, 26],
      [238.8, 56],
      [241, 61],
      [247, 67],
      [252.5, 71.5],
    ],
    [
      [254, 90.5],
      [245.8, 98.1],
      [238.1, 106],
      [237.6, 119.1],
      [237.4, 136.4],
    ],
    [
      [237, 146.5],
      [237, 163],
      [235.1, 183],
      [233.5, 199],
    ],
  ] as XZ[][])
    stroke(verge, 3.32, '#d4e0dc')
  stroke(lake, 1.16, snowFree ? '#918777' : '#bbcbd7', true)
  stroke(lake, .54, snowFree ? '#aba69a' : '#fbfdff', true)
  // 0272 / 0273. The two vehicle lanes flank the courtyard. The walking
  // route is outside the booth, separated from the road by a tree strip.
  ctx.save()
  ctx.translate(south.x,south.z)
  ctx.lineCap='butt'
  ctx.fillStyle=snowFree ? '#bbb3a7' : '#c1ccda'
  ctx.fillRect(-43,.01,86,32.2)
  ctx.beginPath()
  ctx.roundRect(-21.55,-1.02,43.1,28.68,[0,0,8,8])
  ctx.fillStyle=snowFree ? '#d7cdbc' : '#e2e7ed';ctx.fill()
  ctx.strokeStyle='#a2a7ae';ctx.lineWidth=.66;ctx.stroke()
  for (const s of [-1,1]) {
    fill(rectangle(s*29.82,-57.92,6.78,122.19),'#909aa9')
    fill(rectangle(s*35.17,-60.1,3.88,118.44),'#afb6c0')
    fill(rectangle(s*22.008,-61.54,2.709,119.68),'#d8dfe4')
    fill(rectangle(s*24.91,-61.8,3.07,118.68),'#b9b9a4')
    fill(rectangle(s*22.95,-2.14,4.54,8.85),'#a0aab8')
    for (const u of [26.43,33.21]) fill(rectangle(s*u,-62.25,.24,116.5),'#dbdce1')
    for (const z of [-7.2,-11.52,-19.07,-22.64,-31.52,-49.25]){
      ctx.beginPath();ctx.ellipse(s*(29.7+1.27*Math.cos(z)),z,.6+.21*Math.sin(z),1.26+.39*Math.cos(z),.25,0,Math.PI*2)
      ctx.fillStyle='#626d7c99';ctx.fill()
    }
    for(const u of [8.9,18.95])fill(rectangle(s*u,13.53,.38,26.8),'#b3bdc8')
  }
  fill(rectangle(0,4.83,15.8,8.22),'#a1aca4')
  fill(rectangle(0,4.84,15.34,7.77),'#a5ab94')
  fill(rectangle(0,-24.45,39.09,42.2),'#c8c9b3')
  for(const u of [-11.42,-4.7,4.7,11.42])fill(rectangle(u,-24.45,.258,42.2),'#e6eaed')
  for(let j=0;j<7;j++)fill(rectangle(0,-4.02-j*6.878,39,.21),'#e4e8eb')
  fill(rectangle(0,-2.592,42.1,1.71),'#d2d9e1')
  stroke(innerLane.slice(1).map(([x,z])=>[x,z-3.23]),4.1,'#acb4a6')
  stroke(innerLane.slice(1).map(([x,z])=>[x,z+2.61]),2.82,'#b6b9ae')
  stroke(innerLane as XZ[],2.21,'#d6d6d4')
  stroke(innerLane as XZ[],1.91,'#969eab')
  ctx.restore()
  // B209 has a short north approach. Keep it distinct from the tree-lined
  // eastbound road in the west-gate films. Leave the through lane clear.
  const office = byId.office_1
  fill(rectangle(office.x,office.z-35.5,17.4,32.6),'#c1cbdb')
  fill(rectangle(office.x,office.z-34.6,15.87,31.5),'#8392a7')
  fill(rectangle(office.x,office.z-18.98,17.86,3.98),'#e5eaec')
  for (const s of [-1,1]) {
    const x=office.x+s*5.67
    for (let j=0;j<11;j++) {
      if(s<0 && j>=5 && j<=7)continue
      fill(rectangle(x,office.z-22.7-j*2.59,4.64,.111),'#f0ede1')
    }
    fill(rectangle(x+s*2.123,office.z-35.6,.12,27.42),'#d7d9d2')
  }
  // Keep the existing lamp on the island between the western bays.
  fill(rectangle(office.x-6.41,105,4.48,2.4),'#dbe2ef')
  fill(rectangle(office.x-6.41,105,4.07,2.09),'#b6c9b6')
  fill(rectangle(office.x+7,office.z,32,14),'#dbe2ef')
  fill(rectangle(office.x+3.35,office.z,19.51,8.94),'#b6c9b6')
  fill(rectangle(office.x+3.35,office.z,18.61,7.939),'#bac7b8')
  // The directional depth maps handle cast shadows. Only diffuse contact
  // shading is painted into this map, underneath walls and planting beds.
  const soft = surface(88, 88)
  const grad = soft.createRadialGradient(44, 44, 0, 44, 44, 44)
  // Occlusion is neutral. The blue of a shaded place comes from the sky
  // light in the shader, so it must not be painted into the ground as well.
  const pit = snowFree ? '#2f2c26' : '#4d5668'
  grad.addColorStop(0, pit + '8c')
  grad.addColorStop(0.4, pit + '4a')
  grad.addColorStop(0.75, pit + '14')
  grad.addColorStop(1, pit + '00')
  soft.fillStyle = grad
  soft.fillRect(0, 0, 88, 88)
  function shade(x: number, z: number, w: number, d: number, opacity = 1) {
    ctx.globalAlpha = opacity
    ctx.drawImage(soft.canvas, x - w, z - d, w * 2, d * 2)
    ctx.globalAlpha = 1
  }
  for (const b of buildings) {
    const foot = b.placeId === 'yishu' ? artsFootprint : b.ring
    stroke(foot, 3.6, snowFree ? '#4b463c24' : '#6b758930', true)
    stroke(foot, 1.6, snowFree ? '#3a362e48' : '#59637850', true)
  }
  for (const {
    point: [x, z],
  } of pillars) {
    shade(x, z, 2.4, 1.75)
  }
  shade(flagBase.x - 1.24, flagBase.z - 0.56, 7.49, 5.13, 0.79)
  shade(stands.x, stands.z, stands.depth * 0.73, stands.length * 0.66)
  shade(south.x, south.z, 18, 2.8, .85)
  shade(south.x, south.z+7.12, 7.51, 1.71, .95)
  for(const s of [-1,1])shade(south.x+s*19.15,south.z,4.8,3.4,.88)
  shade(west.x - 7, west.z, 3, 21)
  for (const p of westRow) shade(west.x - p.v - 0.52, west.z + p.u, 2.77, 1.59)
  for (const p of westLamps) {
    const x = west.x - p.v,
      z = west.z + p.u
    shade(x, z, 0.84, 0.71)
  }
  for (const s of [-1, 1]) {
    const z = west.z + s * westLodge.u
    fill(rectangle(west.x - 2.36, z - 1.55, 9.86, 9.74), snowFree ? '#46423a38' : '#69758c40')
    shade(west.x - 0.13, z, 6.04, 4.8)
    shade(lib.x - 36.64, lib.z + s * 10.45, 6.8, 7.8, 0.68)
    shade(gymSouth.x + s * 13.93, 13.7, 10.21, 7.78)
    shade(lib.x - 0.5, lib.z + s * 33.41, 8.32, 6.52)
  }
  shade(h.x + 53.89, h.z + 21, 1.46, 5.43, .89)
  shade(h.x + 55.1, h.z + 13.4, .48, .42, .88)
  shade(axisPlinth.x - 0.65, axisPlinth.z, 6.81, 6.39)
  shade(axisPlinth.x - 4.13, axisPlinth.z - 1.71, 5.82, 3.4, 0.67)
  shade(gymSouth.x, 15.45, 10.51, 3.1)
  for (const v of westBeds) shade(west.x - v, west.z, 4.7, 4.5, 0.72)
  for (const { x, z, r } of [artCircle, trafficCircle]) shade(x - 0.19, z + 0.13, r * 1.09, r * 1.09, 0.94)
  if (!snowFree) shade(figure.x - 0.4, figure.z + 0.15, 1.55, 0.71, 0.86)
  if (!snowFree) shade(figure.x, figure.z, 0.83, 0.74, 1)
  for (const h of hedges) stroke(h.line, h.width + 0.15, snowFree ? '#3f3b3030' : '#646f8638')
  for (const { kind, x, z, size, crown, well } of props) {
    if (well) {
      fill(rectangle(x, z, well + 0.25, well + 0.25), '#a4b3bb')
      fill(rectangle(x, z, well - 0.18, well - 0.18), '#dce8e5')
    }
    if (kind === 'lamp') {
      shade(x, z, 0.84, 0.7)
    } else if (isTree(kind)) {
      shade(x, z, crown ? crown * 0.48 : size * 0.31, crown ? crown * 0.41 : size * 0.27, 0.72)
      shade(x, z, size * 0.078, size * 0.073, 0.65)
    } else shade(x, z, size * 1.15, size * 0.75, 0.76)
  }
  return ctx
}

export function createGround(props: Prop[], low: boolean, light: Daylight, figure = snowman) {
  const map = texture(campusCanvas(props, low ? 2 : 3, figure))
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...light.uniforms,
      base: { value: map },
      roughnessMap: { value: winterSurface() },
      gate: { value: new THREE.Vector2(south.x, south.z) },
    },
    vertexShader: `
      varying vec3 p;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: light.shader + fragment,
  })
  return new THREE.Mesh(snowyTerrain(), material)
}
