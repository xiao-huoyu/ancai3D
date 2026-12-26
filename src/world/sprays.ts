import { snowFree } from '../data/scenery'
import * as THREE from 'three'
import { Surface, type WorldKit } from './kit'
import { randomSeed } from '../engine/random'

export function leafyCluster(
  k: WorldKit,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  phase: number,
  tint = 0xffffff,
  finish = Surface.Leaves,
  planes = 3,
) {
  for (let j = 0; j < planes; j++) {
    const a = phase + (j * Math.PI) / planes
    const u = r * Math.cos(a),
      v = r * Math.sin(a)
    const lean = j === 0 ? -0.29 : 0.42
    k.quad(
      [x - u, y, z - v],
      [x + u, y, z + v],
      [x + u + v * lean, y + h, z + v - u * lean],
      [x - u + v * lean, y + h, z - v - u * lean],
      tint,
      finish,
    )
  }
  // Follow the orientation of the bush, including the overlapping top sprays.
  const u = r * Math.cos(phase),
    v = r * Math.sin(phase)
  k.quad(
    [x - u + v, y + 0.59 * h, z - v - u],
    [x + u + v, y + 0.5 * h, z + v - u],
    [x + u - v, y + 0.72 * h, z + v + u],
    [x - u - v, y + 0.77 * h, z - v + u],
    tint,
    finish,
  )
}

// A small shared atlas of individual sprays, drawn once at start-up. The same
// opacity test cuts out their silhouettes in both light and camera space.
export function createSprays() {
  const sheet = document.createElement('canvas')
  const side = 512
  sheet.width = side * 2
  sheet.height = side * 4
  const c = sheet.getContext('2d')!
  const rand = randomSeed(72701)
  const wobble = (amplitude: number) => (rand() * 2 - 1) * amplitude
  c.lineCap = 'round'
  function line(x: number, y: number, a: number, b: number, w: number, color: string) {
    c.strokeStyle = color
    c.lineWidth = w
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(a, b)
    c.stroke()
  }
  function dab(x: number, y: number, r: number, h: number, angle: number, color: string, frost = true) {
    if (snowFree && frost) return
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, r, h, angle, 0, 2 * Math.PI)
    c.fill()
  }
  function twig(x: number, y: number, dx: number, dy: number, thick: number, load: number) {
    const a = x + dx,
      b = y + dy
    line(x, y, a, b, thick * 1.3, '#253f35')
    const rotation = Math.atan2(dy, dx)
    for (let j = 0; j < 28; j++) {
      const s = j % 2 ? -1 : 1,
        t = rand()
      const angle = rotation + s * (0.33 + rand() * 0.88)
      const px = x + dx * t,
        py = y + dy * t,
        size = thick * (2.21 + rand() * 3.3) * (1 - t * 0.64)
      line(
        px,
        py,
        px + size * Math.cos(angle),
        py + size * Math.sin(angle),
        1 + rand() * 1.8,
        ['#18362e', '#2d5141', '#54755a', '#456744', '#71905f'][j % 5],
      )
    }
    if (load < 0.14) return
    for (let j = 0; j < 11; j++) {
      const t = rand() * 0.82
      const px = x + dx * t + wobble(3),
        py = y + dy * t
      const radius = thick * (2.15 + rand() * 1.89) * (1.05 - t * 0.53) * load
      dab(px, py, radius * 1.57, radius, rotation, '#9eb2c4')
      dab(px, py - radius * 0.52, radius * 1.52, radius * 0.87, rotation, j % 2 ? '#f3f7f4' : '#e7f0f7')
    }
  }
  function pine(heavy: boolean) {
    line(256, 503, 252, 46, 10, '#564537')
    for (let i = 0; i < 31; i++) {
      const t = i / 31,
        side = i % 2 ? -1 : 1
      const x = 256 + wobble(6),
        y = 475 - t * 410
      const width = (87 + 139 * Math.sin((0.15 + t) * Math.PI * 0.91)) * (1 - t * 0.51)
      const u = side * width * (0.68 + rand() * 0.32),
        v = -(38 + rand() * 101) * (1 - t * 0.46)
      line(x, y, x + u, y + v, 5, '#395548')
      const load = rand() < (heavy ? 0.98 : 0.65) ? (heavy ? 1.38 : 1.05) * (0.56 + rand() * 0.65) : 0
      for (let j = 0; j < 17; j++) {
        const f = j / 17
        const offset = (j % 2 ? 1 : -1) * (0.39 + rand() * 0.62)
        const a = Math.atan2(v, u) + offset,
          r = (27 + rand() * 49) * (1 - t * 0.44)
        twig(
          x + u * f,
          y + v * f,
          Math.cos(a) * r,
          Math.sin(a) * r,
          3 + rand() * 2.7,
          load * (0.46 + rand() * 0.82) * (1 - f * 0.36),
        )
      }
    }
    twig(256, 102, -8, -79, 6, 0.73)
  }
  function leaves() {
    for (let i = 0; i < 25; i++) {
      const a = i * 2.4,
        r = 145 * Math.sqrt(rand())
      const x = 254 + r * Math.sin(a),
        y = 245 + r * Math.cos(a)
      line(254, 502, x, y, 5, '#4b432f')
      const load = rand() > 0.48
      for (let j = 0; j < 61; j++) {
        const phi = j * 2.399,
          d = 87 * Math.sqrt(rand())
        const u = x + Math.sin(phi) * d,
          v = y + Math.cos(phi) * d
        const shade = ['#203e31', '#3b5939', '#476c4e', '#627e50', '#284536'][j % 5]
        dab(u, v, 16 + rand() * 11, 7 + rand() * 6, phi, shade, false)
        if (load && v < y + 21 && rand() < 0.77) {
          dab(u, v - 5, 23, 16, phi, '#becdd8')
          dab(u, v - 12, 22, 13, phi, '#edf3f4')
        }
      }
    }
  }
  function fork(x: number, y: number, a: number, r: number, level: number) {
    const dx = Math.sin(a) * r,
      dy = -Math.cos(a) * r
    line(x, y, x + dx, y + dy, level * 0.96 + 0.81, level > 3 ? '#64544e' : '#524748')
    if (!snowFree && level > 2 && Math.abs(dx) > 30) line(x, y - level, x + dx, y + dy - level, level * 0.87, '#dce3e8')
    if (!level) return
    fork(x + dx, y + dy, a * 0.85 + wobble(0.37), r * (0.68 + rand() * 0.25), level - 1)
    for (const s of [-1, 1]) {
      if (rand() < 0.18) continue
      const t = 0.45 + rand() * 0.46
      fork(
        x + t * dx,
        y + t * dy,
        a * 0.82 + s * (0.29 + rand() * 0.53),
        r * (0.52 + rand() * 0.28),
        level - 1,
      )
    }
  }
  // Short shoots with opposite leathery leaves. The midrib and reflected
  // edge are drawn into each blade. Snow only collects on exposed upper pairs.
  function olive() {
    for (let i = 0; i < 71; i++) {
      const a = i * 2.399,
        r = 172 * Math.sqrt((i + 0.51) / 71)
      const x = 256 + Math.sin(a) * r,
        y = 253 + Math.cos(a) * r
      const dir = Math.sin(a) * 1.15 + wobble(0.34)
      const u = Math.sin(dir) * 52,
        v = -Math.cos(dir) * 52
      // Split from several short shoots inside the lobe. Long spokes
      // converging at the bottom would hang like spikes below the canopy.
      const axle = 230 + 53 * (i % 2) + wobble(16)
      line(axle, 325 + wobble(23), x - u, y - v, 3.2, '#483e2c')
      line(x - u, y - v, x + u, y + v, 3.1, '#5f6441')
      for (let j = 0; j < 5; j++) {
        const t = j * 0.44 - 0.9
        const px = x + u * t,
          py = y + v * t
        for (const sign of [-1, 1]) {
          const theta = dir - Math.PI / 2 + sign * (1.14 + wobble(0.24))
          const len = 27 + rand() * 16,
            w = len * (0.29 + rand() * 0.12)
          c.save()
          c.translate(px, py)
          c.rotate(theta)
          c.fillStyle = ['#264735', '#486741', '#365b38', '#557143', '#304e36'][(i + j + (sign + 1)) % 5]
          c.beginPath()
          c.moveTo(0, 0)
          c.bezierCurveTo(len * 0.38, -w, len * 0.72, -w, len, 0)
          c.bezierCurveTo(len * 0.72, w, len * 0.28, w, 0, 0)
          c.fill()
          line(0, 0, len * 0.84, 0, 1.4, '#77915e')
          c.restore()
          if ((j > 2 || py < 225) && rand() < (py < 205 ? 0.67 : 0.19)) {
            const sx = px + len * 0.54 * Math.cos(theta),
              sy = py + len * 0.54 * Math.sin(theta)
            dab(sx, sy - 2, len * 0.48, w * 0.72, theta, '#b8cbdb')
            dab(sx, sy - 5, len * 0.43, w * 0.61, theta, '#f3f7fa')
            dab(
              sx + len * 0.24 * Math.cos(theta),
              sy - 5 + len * 0.24 * Math.sin(theta),
              len * 0.21,
              w * 0.55,
              theta,
              '#ecf3f7',
            )
          }
        }
      }
    }
  }
  // Broad, interlocking leaves on small clipped bushes. Absolute bark/leaf
  // colour comes from the cultivar tint. Top surfaces break through the snow.
  function clipped() {
    for (let j = 0; j < 1440; j++) {
      const a = j * 2.399,
        r = Math.sqrt(rand())
      const x = 256 + Math.cos(a) * r * 227,
        y = 268 + Math.sin(a) * r * 204
      dab(x, y, 11 + rand() * 9, 7 + rand() * 5, a, ['#75806a', '#a1b381', '#c4c499', '#849371'][j % 4], false)
      if (y < 220 + 47 * Math.sin(0.048 * x) && rand() < 0.66) {
        dab(x, y - 4, 21, 12, a, '#b8c8d7')
        dab(x, y - 10, 20, 11, a, '#f0f7fb')
      }
    }
  }
  function fineLeaves() {
    for (let j = 0; j < 53; j++) {
      const dx = Math.sin(j * 2.399) * (122 + rand() * 74)
      const lift = (185 + rand() * 223) * (1 - (0.24 * Math.abs(dx)) / 215),
        end = rand() * 95
      const start = 256 + 0.42 * dx + wobble(29),
        base = 404 + wobble(61)
      let x = start,
        y = base
      for (let n = 1; n <= 13; n++) {
        const s = n / 13,
          px = start * (1 - s) + (256 + dx) * s,
          py = base - lift * (base / 451) * Math.sin(s * 1.89) + end * s * s
        line(x, y, px, py, 4.5 - 2 * s, '#485731')
        if (n > j % 4)
          for (const side of [-1, 1]) {
            const width = (0.49 + 0.38 * rand()) * side
            const len = 19 + 32 * rand(),
              droop = (0.39 + rand() * 0.65) * len
            const mx = px + width * len * 0.57,
              my = py + droop * 0.15
            c.fillStyle = ['#253f2f', '#365536', '#4e6939', '#68844b', '#1c392c'][(j + n + side) % 5]
            c.beginPath()
            c.moveTo(px, py)
            c.quadraticCurveTo(mx, my - 5, px + len * width, py + droop)
            c.quadraticCurveTo(mx, my + 7, px, py)
            c.fill()
            if (py < 212 && rand() < 0.57) {
              dab(mx, my, 13, 6, 0.42 * side, '#b0c4d3')
              dab(mx, my - 3.8, 12, 4.9, 0.42 * side, '#ecf3f9')
            }
          }
        x = px
        y = py
      }
    }
  }
  for (const [i, paint] of [
    () => pine(true),
    () => pine(false),
    leaves,
    () => fork(256, 506, 0.03, 154, 4),
    olive,
    clipped,
    fineLeaves,
  ].entries()) {
    c.save()
    c.translate((i % 2) * side, Math.floor(i / 2) * side)
    c.beginPath()
    c.rect(5, 5, 502, 502)
    c.clip()
    paint()
    c.restore()
  }
  const texture = new THREE.CanvasTexture(sheet)
  texture.premultiplyAlpha = true
  texture.anisotropy = 2
  return texture
}
