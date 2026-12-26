import * as THREE from 'three'
import type { Daylight } from './daylight'

// Each face owns a full texture layer. A mip or an oblique sample can never
// cross a label boundary. Equal sizes share one draw, including repeated names.
const sizes = {
  gate: [278, 289],
  lintel: [1694, 288],
  banner: [192, 535],
  verticalName: [244, 1120],
  name: [1000, 202],
  brush: [164, 166],
  dining: [218, 384],
  gym: [300, 104],
  museum: [960, 168],
  motto: [850, 120],
  hongde: [200, 700],
  label: [500, 100],
} as const
type Style = keyof typeof sizes
type Sign = readonly [Style, string]
type Panel = { x: number; y: number; z: number; w: number; h: number; angle: number; text: string }

export function paintSign([style, text]: Sign) {
  const canvas = document.createElement('canvas')
  const [w, h] = sizes[style]
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  const font = (px: number) => 'bold ' + px + 'px KaiTi,STKaiti,Microsoft YaHei,serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  switch (style) {
    case 'gate':
    case 'lintel':
      c.fillStyle = '#91252a'
      c.strokeStyle = '#8a2229'
      c.font = 'bold 255px KaiTi, STKaiti, Kaiti SC, Noto Serif SC, serif'
      c.lineWidth = 2.3
      c.shadowColor = 'rgba(79,42,41,.58)'
      c.shadowOffsetX = -5
      c.shadowOffsetY = 6
      c.shadowBlur = 4
      ;[...text].forEach((ch, i) => {
        c.save()
        c.translate((style === 'gate' ? 139.5 : 149.5) + i * 279, 149)
        c.transform(0.85, -0.05, -0.035, 1.045, 0, 0)
        c.strokeText(ch, 0, 0)
        c.fillText(ch, 0, 0)
        c.restore()
      })
      break
    case 'banner': {
      const side = text === '东门'
      c.fillStyle = side ? '#245568' : '#b93635'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#e9b774'
      c.lineWidth = 4
      c.strokeRect(10, 11, 172, 513)
      c.fillStyle = '#ffe1a2'
      c.font = 'bold 44px Georgia,serif'
      c.fillText('AUFE', 96, 77)
      c.font = 'bold ' + (side ? 114 : 67) + 'px KaiTi,STKaiti,serif'
      ;[...text].forEach((ch, i) => c.fillText(ch, 96, side ? 218 + i * 164 : 164 + i * 88))
      break
    }
    case 'verticalName': {
      const guangxue = text === '广学楼'
      c.save()
      if (!guangxue) c.translate(15, 0)
      c.shadowColor = 'rgba(51,39,25,.5)'
      c.shadowOffsetX = 3
      c.shadowOffsetY = 6
      c.fillStyle = '#99713c'
      c.font = font(138)
      ;[...text].forEach((ch, i) => c.fillText(ch, 166, 85 + i * 255))
      c.translate(47, 707)
      c.rotate(Math.PI / 2)
      c.font = 'bold italic 78px Arial, sans-serif'
      c.fillStyle = '#34302e'
      c.fillText(guangxue ? 'GUANG XUE LOU' : 'SHEN SI LOU', 0, 0, 777)
      c.restore()
      break
    }
    case 'name':
      c.fillStyle = text === '明德楼' ? '#9d7132' : '#38383a'
      c.font = font(148)
      ;[...text].forEach((ch, i) => c.fillText(ch, 170 + i * 328, h / 2))
      break
    case 'brush':
      c.fillStyle = '#38383a'
      c.font = font(140)
      c.fillText(text, w / 2, h / 2)
      break
    case 'gym':
      c.fillStyle = '#ba3428'
      c.font = font(90)
      c.fillText(text, w / 2, h / 2 - 1, w - 8)
      break
    case 'dining':
      c.fillStyle = '#865035'
      c.font = font(163)
      ;[...text].forEach((ch, i) => c.fillText(ch, w / 2, ((i + 0.5) * h) / 2))
      break
    case 'hongde':
      c.fillStyle = '#22303a'
      c.font = 'bold 51px Arial'
      c.save()
      c.translate(39, 409)
      c.rotate(Math.PI/2)
      c.fillText('HONG DE LOU', 0, 0, 527)
      c.restore()
      c.shadowColor = '#3b3224'
      c.shadowOffsetX = -5
      c.shadowOffsetY = 6
      c.fillStyle = '#ffdf8c'
      c.font = font(125)
      ;[...text].forEach((ch, i) => c.fillText(ch, 133, 86 + 151*i))
      break
    case 'museum':
      c.fillStyle = '#15212a'
      c.font = font(108)
      c.fillText(text, w/2, 62, w - 14)
      c.font = 'bold 29px Georgia, serif'
      c.fillText('MUSEUM OF ANHUI UNIVERSITY OF FINANCE & ECONOMICS', w/2, 140, w - 20)
      break
    case 'motto':
      c.fillStyle = text.length === 4 ? '#eee7dc' : '#84211d'
      if (text.length === 4) {
        c.shadowColor = '#695f54'
        c.shadowOffsetX = c.shadowOffsetY = 5
      }
      c.font = font(94)
      ;[...text].forEach((ch, i) => c.fillText(ch, (i+.5)*w/text.length, 63))
      break
    case 'label':
      c.fillStyle = '#fff1ba'
      c.font = 'bold 70px KaiTi,STKaiti,Microsoft YaHei,sans-serif'
      c.fillText(text, w / 2, h / 2, w - 30)
      break
  }
  return c.getImageData(0, 0, w, h)
}

export class Inscriptions {
  private batches = new Map<Style, Panel[]>()
  panel(x: number, y: number, z: number, w: number, h: number, angle: number, [style, text]: Sign) {
    if (!this.batches.has(style)) this.batches.set(style, [])
    this.batches.get(style)!.push({ x, y, z, w, h, angle, text })
  }
  label(text: string, x: number, y: number, z: number, maxWidth = 12, angle = 0) {
    const w = Math.min(maxWidth, 8.5)
    this.panel(x, y, z, w, w * 0.2, angle, ['label', text])
  }
  finish(scene: THREE.Scene, light: Daylight) {
    for (const [style, panels] of this.batches) {
      const names = [...new Set(panels.map((p) => p.text))]
      const [width, height] = sizes[style]
      const stride = width * height * 4
      const pixels = new Uint8Array(stride * names.length)
      names.forEach((text, i) => pixels.set(paintSign([style, text]).data, stride * i))
      const map = new THREE.DataArrayTexture(pixels, width, height, names.length)
      map.colorSpace = THREE.SRGBColorSpace
      map.magFilter = THREE.LinearFilter
      map.minFilter = THREE.LinearMipmapLinearFilter
      map.generateMipmaps = true
      map.anisotropy = 8
      map.needsUpdate = true
      const vertices: number[] = [], coords: number[] = [], layers: number[] = []
      for (const { x, y, z, w, h, angle, text } of panels) {
        const layer = names.indexOf(text)
        for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
          vertices.push(x + (a - 0.5) * w * Math.cos(angle), y + (b - 0.5) * h, z - (a - 0.5) * w * Math.sin(angle))
          coords.push(a, 1 - b)
          layers.push(layer)
        }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2))
      g.setAttribute('signLayer', new THREE.Float32BufferAttribute(layers, 1))
      const mat = new THREE.MeshBasicMaterial({
        map,
        alphaTest: 0.16,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
      mat.forceSinglePass = true
      // Retain Three's log depth and alpha test.
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = 'attribute float signLayer; flat out float layerId;\n' +
          shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nlayerId = signLayer;')
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <map_pars_fragment>', 'uniform highp sampler2DArray map; flat in float layerId;')
          .replace('#include <map_fragment>', 'diffuseColor *= texture(map, vec3(vMapUv, layerId));')
      }
      light.relight(mat, { glow: 0.07 })
      const mesh = new THREE.Mesh(g, mat)
      mesh.name = 'inscriptions/' + style
      mesh.userData.names = names
      scene.add(mesh)
    }
  }
}
