import * as THREE from 'three'
import { randomSeed } from '../engine/random'
import fragmentShader from '../shaders/snowfall.frag.glsl?raw'
import vertexShader from '../shaders/snowfall.vert.glsl?raw'
import { weather, flakes, night } from '../data/scenery'

// One indexed sixfold crystal. The local third coordinate selects a pair of
// side branches. They grow or retract by different amounts on each instance.
function crystal() {
  const vertices: number[] = [], faces: number[] = []
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3, c = Math.cos(angle), s = Math.sin(angle)
    const vertex = (x: number, y: number, kind = 0) => {
      vertices.push(x * c - y * s, x * s + y * c, kind)
      return vertices.length / 3 - 1
    }
    const base = vertex(0, 0), a = vertex(.157, -.091), b = vertex(.157, .091)
    faces.push(base, a, b)
    const stem = (x: number, y: number, u: number, v: number, r: number, t: number, branch: number) => {
      const dx = u - x, dy = v - y, n = Math.hypot(dx, dy)
      const i = vertex(x + dy * r/n, y - dx * r/n, branch)
      vertex(x - dy * r/n, y + dx * r/n, branch)
      vertex(u - dy * t/n, v + dx * t/n, branch)
      vertex(u + dy * t/n, v - dx * t/n, branch)
      faces.push(i,i+1,i+2,i,i+2,i+3)
    }
    stem(.13,0,1,0,.062,.034,0)
    for (const side of [-1,1]) {
      stem(.303,0,.573,side*.245,.05,.027,1)
      stem(.581,0,.84,side*.191,.043,.021,2)
    }
  }
  return { vertices, faces }
}

function layer(near: boolean) {
  const rand = randomSeed(near ? 3071 : 6522)
  const shape = near ? crystal() : { vertices: [-1.74,-1,0, 1.74,-1,0, 0,2,0], faces: [0,1,2] }
  const seeds = new Float32Array((near ? 246 : flakes.high)*4)
  for (let i=0; i<seeds.length; i++) seeds[i]=rand()
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(shape.vertices,3))
  geometry.setIndex(shape.faces)
  geometry.setAttribute('seed',new THREE.InstancedBufferAttribute(seeds,4))
  const material = new THREE.ShaderMaterial({
    uniforms: { lampMap:{ value:null as THREE.Texture | null }, flakeClock: {value:0}, pixels: {value:900}, wind: {value:weather.windSpeed},
      strength:{value:1}, nearFade:{value:.47}, mobileSnow:{value:0} },
    defines: { ...(near ? { CRYSTAL: 1 } : {}), ...(night ? { NIGHT: 1 } : {}) },
    transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true,
    vertexShader, fragmentShader,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = near ? 'Snowfall · branched crystals' : 'Snowfall · small plates'
  mesh.frustumCulled = false
  mesh.renderOrder = near ? 11 : 10
  return mesh
}

export class Snowfall {
  readonly group = new THREE.Group()
  readonly near = layer(true)
  readonly far = layer(false)
  constructor() {
    this.group.name='Snowfall'
    this.group.add(this.far, this.near)
    this.setAmount(weather.snowPercent, false)
  }
  setAmount(percent: number, low: boolean) {
    const f = THREE.MathUtils.clamp(percent/100,0,1)
    this.group.visible = f>0
    const total = Math.round((low ? flakes.low : flakes.high)*f)
    this.near.geometry.instanceCount = Math.round((low ? 100 : 246)*f)
    this.far.geometry.instanceCount = total - this.near.geometry.instanceCount
    this.near.material.uniforms.mobileSnow.value = Number(low)
  }
  update(time: number, pixels: number, lampMap: THREE.Texture | null = null) {
    for (const { material } of [this.far, this.near]) {
      material.uniforms.lampMap.value = lampMap
      material.uniforms.flakeClock.value = time
      material.uniforms.pixels.value = pixels
    }
  }
}
