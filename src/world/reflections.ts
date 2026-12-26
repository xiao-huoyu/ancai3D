import * as THREE from 'three'
import { artsFootprint } from '../data/arts'
import { buildings } from '../data/campus'
import { trace } from './ground'
import { isTree, type Prop } from './layout'

// A metre per pixel is sufficient for the soft silhouettes in distant glass.
// Red stores parapet height, green stores canopy height. The roughness of
// real glazing blurs the reflected edges, so the map can be low resolution.
export function skyline(props: Prop[]) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1280
  const ctx = canvas.getContext('2d')!
  ctx.translate(512, 670)
  for (const p of props) {
    if (!isTree(p.kind)) continue
    const radius = p.crown ? p.crown / 2 : p.size * (p.kind === 'broadleaf' ? 0.39 : 0.27)
    const g = ctx.createRadialGradient(p.x, p.z, 0.1, p.x, p.z, radius)
    g.addColorStop(0, `rgb(0,${Math.round(p.size * 5)},0)`)
    g.addColorStop(1, `rgb(0,${Math.round(p.size * 1.7)},0)`)
    ctx.fillStyle = g
    ctx.fillRect(p.x - radius, p.z - radius, radius * 2, radius * 2)
  }
  for (const b of buildings) {
    trace(ctx, b.placeId === 'yishu' ? artsFootprint : b.ring)
    ctx.fillStyle = `rgb(${Math.round(b.height * 5)},0,0)`
    ctx.fill()
    if (b.hole) {
      trace(ctx, b.hole)
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fill()
      ctx.globalCompositeOperation = 'source-over'
    }
  }
  const map = new THREE.CanvasTexture(canvas)
  // The upper levels average the heights around a point. They give wall feet,
  // passages and groves their share of open sky (see `openness`).
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  return map
}
