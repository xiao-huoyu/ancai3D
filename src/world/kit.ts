import * as THREE from 'three'
import { night } from '../data/scenery'
import type { PartRange, ProjectPart } from '../data/authorship'

export type Point = [number, number, number]

const white = new THREE.Color()

// Kept in one draw per batch. The surface ID and local coordinates travel
// with each vertex, so a lit pane need not have its own mesh or material.
export enum Surface {
  Matte,
  Light,
  Glass,
  WarmGlass,
  Granite,
  Brick,
  Copper,
  Bark,
  Needles,
  Spruce,
  Leaves,
  Twigs,
  Osmanthus,
  Clipped,
  Sheltered,
  BedTop,
  Thicket,
  PatchBark,
  Cloth = 27, // 18–26 belong to the imported Blender surfaces.
  Flat, // Daytime colour plates on roof trim and inside glazing.
  LakePaving = 30, // 29 is reserved for the imported gate lodge.
  Deck,
  QuayStone,
  DormantGrass,
  Reed,
}

type Finish = boolean | Surface
export class WorldKit {
  constructor(private readonly material?: THREE.ShaderMaterial) {}
  private coating: number[] = []
  private positions: number[] = []
  private colors: number[] = []
  private root = new THREE.Matrix4()
  private matrix = new THREE.Matrix4()
  private temp = new THREE.Vector3()
  private a = new THREE.Vector3()
  private b = new THREE.Vector3()
  private c = new THREE.Vector3()
  private cube = new THREE.BoxGeometry()
  private bead = new THREE.IcosahedronGeometry(1, 0)
  private ball = new THREE.IcosahedronGeometry(1, 1)
  private cylinders = new Map<string, THREE.CylinderGeometry>()
  private parts: PartRange[] = []

  // A batch may span several buildings. Keep the vertex intervals in metadata,
  // without introducing geometry groups, material changes or GPU attributes.
  beginPart(credit: ProjectPart) {
    this.parts.push({ ...credit, start: this.positions.length / 3, count: 0 })
  }

  place(x = 0, y = 0, z = 0, yaw = 0, scale = 1) {
    this.root.makeRotationY(yaw).scale(this.temp.setScalar(scale)).setPosition(x, y, z)
  }

  private face(color: number, finish: Finish, second = false) {
    const { a, b, c } = this
    this.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    const r = color >> 16,
      g = (color >> 8) & 255,
      blue = color & 255
    this.colors.push(r, g, blue, r, g, blue, r, g, blue)
    const id = finish === Surface.Flat ? (night ? Surface.Matte : Surface.Light) : Number(finish)
    if (second) this.coating.push(id, 0, 0, id, 255, 255, id, 0, 255)
    else this.coating.push(id, 0, 0, id, 255, 0, id, 255, 255)
  }

  triangle(a: Point, b: Point, c: Point, color: number, finish: Finish = false) {
    this.a.fromArray(a).applyMatrix4(this.root)
    this.b.fromArray(b).applyMatrix4(this.root)
    this.c.fromArray(c).applyMatrix4(this.root)
    this.face(color, finish)
  }

  quad(a: Point, b: Point, c: Point, d: Point, color: number, finish: Finish = false) {
    this.triangle(a, b, c, color, finish)
    this.b.copy(this.c)
    this.c.fromArray(d).applyMatrix4(this.root)
    this.face(color, finish, true)
  }

  // A flush facade panel needs only its front two triangles. Positive z faces the viewer.
  panel(x: number, y: number, z: number, w: number, h: number, color: number, finish: Finish = false) {
    const l = x - w / 2,
      r = x + w / 2,
      t = y + h / 2,
      b = y - h / 2
    this.quad([l, b, z], [r, b, z], [r, t, z], [l, t, z], color, finish)
  }

  private shape(
    geometry: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    color: number,
    rx: number,
    ry: number,
    rz: number,
    finish: Finish,
  ) {
    this.matrix
      .makeRotationFromEuler(new THREE.Euler(rx, ry, rz))
      .scale(this.temp.set(sx, sy, sz))
      .setPosition(x, y, z)
      .premultiply(this.root)
    const { position, uv } = geometry.attributes
    const index = geometry.index
    const length = index?.count ?? position.count
    for (let i = 0; i < length; i += 3) {
      this.a.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(this.matrix)
      this.b.fromBufferAttribute(position, index ? index.getX(i + 1) : i + 1).applyMatrix4(this.matrix)
      this.c.fromBufferAttribute(position, index ? index.getX(i + 2) : i + 2).applyMatrix4(this.matrix)
      this.face(color, finish)
      if (finish === Surface.Glass || finish === Surface.WarmGlass) {
        const at = this.coating.length - 9
        for (let j = 0; j < 3; j++) {
          const u = index ? index.getX(i + j) : i + j
          this.coating[at + j * 3 + 1] = Math.round(uv.getX(u) * 255)
          this.coating[at + j * 3 + 2] = Math.round(uv.getY(u) * 255)
        }
      }
    }
  }

  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    rx = 0,
    ry = 0,
    rz = 0,
    finish: Finish = false,
  ) {
    this.shape(this.cube, x, y, z, w, h, d, color, rx, ry, rz, finish)
  }

  /** A straight rail or roof member between two local points. */
  beam(a: Point, b: Point, size: number, color: number, depth = size) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2]
    this.box(
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      Math.hypot(dx, dy, dz),
      size,
      depth,
      color,
      0,
      -Math.atan2(dz, dx),
      Math.atan2(dy, Math.hypot(dx, dz)),
    )
  }

  pebble(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number) {
    this.shape(this.bead, x, y, z, sx, sy, sz, color, 0, 0, 0, false)
  }

  sphere(
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    color: number,
    finish: Finish = false,
  ) {
    this.shape(
      Math.max(sx, sy, sz) < 0.15 ? this.bead : this.ball,
      x,
      y,
      z,
      sx,
      sy,
      sz,
      color,
      0,
      0,
      0,
      finish,
    )
  }

  cylinder(
    x: number,
    y: number,
    z: number,
    rTop: number,
    rBottom: number,
    h: number,
    segments: number,
    color: number,
    rx = 0,
    ry = 0,
    rz = 0,
    finish: Finish = false,
  ) {
    const radius = Math.max(rTop, rBottom)
    const top = rTop / radius,
      bottom = rBottom / radius
    const key = [top, bottom, segments].join('/')
    if (!this.cylinders.has(key))
      this.cylinders.set(key, new THREE.CylinderGeometry(top, bottom, 1, segments))
    this.shape(this.cylinders.get(key)!, x, y, z, radius, h, radius, color, rx, ry, rz, finish)
  }

  /**
   * Fittings used to add a viewer-facing additive disc here. It drew a large
   * halo in front of housings and foliage. The cover itself is now shaded as
   * opal glass and the light on nearby surfaces comes from the lamp atlas, so
   * callers may keep marking light positions without adding any geometry.
   */
  glow(_x: number, _y: number, _z: number, _size: number, _color: number, _opacity: number) {}

  finish(parent: THREE.Object3D, fog = true) {
    if (!this.positions.length) return
    const geometry = new THREE.BufferGeometry()
    if (this.parts.length) {
      for (const [i, part] of this.parts.entries()) {
        part.count = (this.parts[i + 1]?.start ?? this.positions.length / 3) - part.start
        if (part.count <= 0) throw Error('Empty building geometry ' + part.id)
      }
      geometry.userData.campusParts = this.parts
      this.parts = []
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('surface', new THREE.Uint8BufferAttribute(this.coating, 3))
    geometry.setAttribute('color', new THREE.Uint8BufferAttribute(this.colors, 3, true))
    // Standalone kit meshes (e.g. the character's hat) use Three's scene lights.
    if (!this.material) {
      geometry.computeVertexNormals()
      const colors = geometry.getAttribute('color')
      for (let i = 0; i < colors.count; i++) {
        white.fromBufferAttribute(colors, i).convertSRGBToLinear()
        colors.setXYZ(i, white.r, white.g, white.b)
      }
    }
    const mesh = new THREE.Mesh(
      geometry,
      this.material ?? new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, fog }),
    )
    mesh.layers.enable(1)
    parent.add(mesh)
    this.coating = []
    this.positions = []
    this.colors = []
    return geometry
  }
}
