import { expect, test } from '@playwright/test'
import { Group, Raycaster, Vector3 } from 'three'
import {
  buildings,
  byId,
  mingdeSteps,
  siteOf,
  viewpoint,
  gates,
  gateWorld,
  pillars,
  stands,
  tracks,
  flagBase,
  westArc,
  westRow,
  westLamps,
  westLodge,
  gymPorch,
  gymSouth,
  libraryPorch,
  axisPlinth,
} from '../src/data/campus'
import { contains, type Polygon } from '../src/data/geometry'
import { southHall, southGround, northHall } from '../src/data/dining'
import {
  courtBeds,
  crossing,
  gardenBeds,
  gardenWalk,
  island,
  jetty,
  sideOfJetty,
  surfaceY,
  willows,
  quays,
} from '../src/data/minghu'
import { clearGround, createWalkTest } from '../src/engine/collisions'
import { Walker } from '../src/engine/walker'
import { Flight } from '../src/engine/flight'
import { planCampus, snowman } from '../src/world/layout'
import { Surface, WorldKit } from '../src/world/kit'
import { buildMingde } from '../src/world/mingde'
import { buildGym } from '../src/world/gym'
import { buildWestGate } from '../src/world/west-gate'
import { buildLibrary } from '../src/world/library'
import { westLetterGeometry } from '../src/world/library-gold'
import type { Inscriptions } from '../src/world/inscriptions'
import { openCampus } from './webgl'

const canWalk = createWalkTest([...planCampus(), snowman])

test('West library inscription uses three upright, closed and individually spaced brush outlines', () => {
  const letters = westLetterGeometry()
  const positions = letters.getAttribute('position')
  const triangles = letters.index!.array
  const ink = [0, 0, 0]
  // Compare coincident vertices across the hard normal split at each cap.
  const key = (v: number) => [positions.getX(v), positions.getY(v), positions.getZ(v)].join(',')
  const vertices = Array.from({ length: positions.count }, (_, i) => key(i))
  const open = new Set<string>()
  let flipped = 0, degenerate = 0
  for (let i = 0; i < triangles.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = vertices[triangles[i + k]], b = vertices[triangles[i + ((k + 1) % 3)]]
      if (!open.delete(b + '/' + a)) open.add(a + '/' + b)
    }
    const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(positions, triangles[i + k]))
    const normal = b.clone().sub(a).cross(c.clone().sub(a))
    if (normal.lengthSq() < 1e-14) degenerate++
    if (a.z > .19 && a.z === b.z && b.z === c.z) {
      if (normal.z <= 0) flipped++
      ink[a.y > 1.8 ? 0 : a.y < -2 ? 2 : 1] += normal.z / 2
    }
  }
  expect(open.size).toBe(0)
  expect([flipped, degenerate]).toEqual([0, 0])
  expect(ink.map((a) => Math.round(a * 10))).toEqual([27, 18, 20])
  expect(triangles.length / 3).toBeLessThan(4500)
  const { start, count } = letters.drawRange
  expect(start).toBe(0)
  expect(count / 3).toBeLessThan(3600)
  expect(count).toBeLessThan(triangles.length)
  // The draw range must exclude exactly the hidden backing caps.
  let misplaced = 0
  for (let i = 0; i < triangles.length; i += 3) {
    const backing = [0, 1, 2].every(k => positions.getZ(triangles[i + k]) < .009)
    if (backing !== (i >= count)) misplaced++
  }
  expect(misplaced).toBe(0)
  letters.computeBoundingBox()
  const box = letters.boundingBox!
  expect(box.min.x).toBeGreaterThan(-1.44)
  expect(box.max.x).toBeLessThan(1.31) // No small characters in the right margin.
  expect(box.max.z - box.min.z).toBeCloseTo(.184, 3)
  letters.dispose()
})

test('Independent lettering layers keep the library, Mingde, Nanyuan and gym signs separate', async ({ page }) => {
  await page.addInitScript(() => {
    const ctx = CanvasRenderingContext2D.prototype
    const { getImageData, fillText } = ctx
    const text = new WeakMap<CanvasRenderingContext2D, string>()
    const signs: [string, string, number, number][] = []
    Object.assign(window, { signs })
    ctx.fillText = function (str, ...args) {
      text.set(this, (text.get(this) ?? '') + str)
      fillText.call(this, str, ...args)
    }
    ctx.getImageData = function (...args) {
      const result = getImageData.apply(this, args)
      const { width, height, data } = result
      const key = width + 'x' + height
      if (text.has(this)) {
        let ink = 0, red = 0
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 100) continue
          ink++
          if (data[i] > 160 && data[i + 1] < 67) red++
        }
        signs.push([key, text.get(this)!, ink, red])
      }
      return result
    }
  })
  const errors = await openCampus(page)
  const signs = await page.evaluate(() => (window as Window & typeof globalThis & {
    signs: [string, string, number, number][]
  }).signs)
  const layers = (key: string) => signs.filter(([size]) => size === key)
  expect(layers('1000x202').map(([, s]) => s).sort()).toEqual(['明德楼', '图书馆'].sort())
  expect(layers('164x166').map(([, s]) => s).join('')).toBe('明德楼')
  expect(layers('100x100')).toEqual([]) // The west face no longer uses a font atlas.
  expect(layers('218x384')).toEqual([['218x384', '南苑', expect.any(Number), 0]])
  expect(layers('218x384')[0][2]).toBeGreaterThan(1000)
  expect(layers('300x104')[0][1]).toBe('体育馆')
  expect(layers('300x104')[0][3]).toBeGreaterThan(1000)
  expect(errors).toEqual([])
})

test('South and west have two open approaches, with solid central planters and separate supports', () => {
  const [s, w, e] = ['south_gate', 'west_gate', 'east_gate'].map((id) => gates.find((g) => g.id === id)!)
  expect(clearGround(...gateWorld(s, 0, 0))).toBe(false)
  expect(clearGround(...gateWorld(w, 0, 6.25))).toBe(false)
  expect(canWalk(...gateWorld(e, 0, 0))).toBe(true)
  for (const sign of [-1, 1]) {
    for (const x of [5, 10.63, 12.5, 13.2, 15.5, 18, 20, 25, 27, 34]) {
      expect(canWalk(...gateWorld(s, sign*x, .56)), 'solid gate '+x).toBe(false)
    }
    for (let i = -11; i <= 10; i += 0.2) {
      expect(canWalk(...gateWorld(s, sign * (sign < 0 && i < -5 ? 22.1 : 22.91), i)), 'pedestrian passage outside the new booth at ' + i).toBe(true)
      expect(canWalk(...gateWorld(w, sign * 18.77, i)), 'west side lane at ' + i).toBe(true)
    }
  }
  const columns = pillars.filter((p) => p.g === w)
  const main = columns.filter((p) => p.part === 'arc')
  expect(main).toHaveLength(8)
  expect(columns.filter((p) => p.part === 'wing')).toHaveLength(4)
  expect(columns.filter((p) => p.part === 'frame')).toHaveLength(24)
  for (const p of main) expect(p.v).toBeCloseTo(westArc(p.u))
  expect(westArc(0)).toBeLessThan(westArc(9))
})

test('The two flights at Mingde block walking while the central approaches stay open', () => {
  for (const { s, x, z, run } of mingdeSteps) {
    expect(clearGround(x - s * run * 0.5, z)).toBe(false)
    expect(clearGround(x + s * 1.3, z - 2.76)).toBe(false)
  }
  for (let z = 322; z <= 355; z += 0.5) expect(canWalk(byId.mingde.x, z)).toBe(true)
})

test('All three lanes and the three sampled lines along the turning boardwalk are continuous and walkable', () => {
  const paths: Polygon[] = [0, -5.9, 5.9].map((dx) => [
    [crossing.x + dx, 241],
    [crossing.x + dx, 148],
  ])
  paths.push(jetty, sideOfJetty(0.9), sideOfJetty(-0.9))
  for (const path of paths) {
    const walker = new Walker(canWalk, { x: path[0][0], z: path[0][1], yaw: 0, pitch: 0 })
    let h = 0,
      peak = 0,
      jump = 0,
      eyeError = 0
    const hits = []
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1],
        [c, d] = path[i]
      for (let j = 0; j <= 520; j++) {
        const t = j / 520,
          x = a + (c - a) * t,
          z = b + (d - b) * t
        if (!canWalk(x, z)) hits.push([x, z])
        walker.reset({ x, z, yaw: 0, pitch: 0 })
        const y = surfaceY(x, z)
        peak = Math.max(peak, y)
        jump = Math.max(jump, Math.abs(h - y))
        eyeError = Math.max(eyeError, Math.abs(walker.camera.position.y - y - 1.7))
        h = y
      }
    }
    expect(hits.slice(0, 2)).toEqual([])
    expect(jump).toBeLessThan(0.01)
    expect(peak).toBeCloseTo(path.length === 2 ? crossing.height : island.h)
    expect(eyeError).toBeLessThan(1e-9)
  }
  for (const line of quays) for (const p of line) expect(clearGround(...p)).toBe(false)
  for (const { x, z } of courtBeds) expect(clearGround(x, z)).toBe(false)
  for (let z = 234; z < 275; z += 0.5)
    expect(canWalk(crossing.x, z), 'the axis should stay clear at ' + z).toBe(true)
  for (const p of willows) expect(clearGround(...p)).toBe(false)
  expect(clearGround(40, 199)).toBe(true)
  expect(clearGround(40 + crossing.divider, 199)).toBe(false)
  expect(clearGround(51, 199)).toBe(false)
})

test('Looking down from a free camera over the crest keeps the deck above the near clipping plane', () => {
  const w = new Walker(canWalk, { x: 40, z: 199, yaw: 0, pitch: 0 }),
    flight = new Flight()
  flight.start(0, -Math.PI / 2)
  w.keys.add('KeyQ')
  for (let i = 0; i < 60; i++) flight.update(1 / 60, w)
  expect(w.camera.position.y - surfaceY(40, 199)).toBeCloseTo(0.32)
  expect(w.camera.near).toBeLessThan(w.camera.position.y - surfaceY(40, 199))
  expect(w.position.y).toBeCloseTo(crossing.height)
})

test('Library panes keep a depth margin over their backing on the Minghu bridge approach', () => {
  const library = buildings.find((b) => b.id === 'library')!
  const kit = new WorldKit()
  const group = new Group()
  buildLibrary(kit, { panel() {} } as unknown as Inscriptions, library)
  const geometry = kit.finish(group)!
  const surface = geometry.getAttribute('surface')
  const { camera } = new Walker(canWalk, viewpoint(byId.minghu))
  // The far end of the filmed approach has the lowest depth precision.
  camera.position.set(41.7, 1.3, 237)
  camera.lookAt(40, 4, 162)
  camera.updateMatrixWorld()
  const depth = (p: Vector3) => (p.clone().project(camera).z * 0.5 + 0.5) * (2 ** 24 - 1)
  for (let floor = 0; floor < 6; floor++) {
    for (const bay of [-8, -4, 0, 4, 8]) {
      if (floor === 0 && bay === 0) continue // entrance canopy
      const target = new Vector3(library.area.x + bay * 2.85, 9.1 + floor * 3.8, library.area.z + 26.13)
      const ray = new Raycaster(camera.position, target.sub(camera.position).normalize())
      const [pane, backing] = ray.intersectObject(group.children[0])
      expect([Surface.Glass, Surface.WarmGlass]).toContain(surface.getX(pane.face!.a))
      expect(surface.getX(backing.face!.a)).toBe(Surface.Matte)
      // Leave several 24-bit depth steps for vertex rounding and raster interpolation.
      expect(depth(backing.point) - depth(pane.point)).toBeGreaterThan(4)
    }
  }
  geometry.dispose()
})

test('The double loggia recesses into the retained OSM outline, and the external stair has ground contact', () => {
  const s = buildings.find((b) => b.placeId === 'nanyuan_canteen')!
  const { x, z, yaw, depth, half } = southHall
  const at = (u: number, v: number): [number, number] => [
    x + Math.cos(yaw) * u + Math.sin(yaw) * v,
    z - Math.sin(yaw) * u + Math.cos(yaw) * v,
  ]
  expect(contains(s.ring, ...at(0, -2))).toBe(true)
  expect(contains(southGround, ...at(0, -2))).toBe(false)
  for (let v = 2; v >= -depth + 1; v -= 0.1) expect(canWalk(...at(0, v))).toBe(true)
  expect(clearGround(...at(0, -depth))).toBe(false)
  expect(clearGround(...at(half + 1, -2))).toBe(false)
  const n = northHall
  expect(clearGround(n.x + n.stairX - 4, n.z + 3)).toBe(false)
  expect(clearGround(flagBase.x, flagBase.z)).toBe(false)
  expect(clearGround(stands.x, stands.z)).toBe(false)
  expect(stands.x + stands.depth / 2).toBeLessThan(tracks[0].x - tracks[0].w * 0.412)
})

test('The built mesh really has openings above Mingde and in the western library frame', () => {
  const signs = { panel() {} } as unknown as Inscriptions
  for (const id of ['mingde', 'library']) {
    const k = new WorldKit(),
      group = new Group()
    const b = buildings.find((b) => b.id === id)!
    ;(id === 'mingde' ? buildMingde : buildLibrary)(k, signs, b)
    const geo = k.finish(group)!
    for (const attr of ['position', 'color'])
      expect(geo.getAttribute(attr).array.every(Number.isFinite)).toBe(true)
    const { x, z } = byId[id]
    const view = (a: number, h: number, c: number, dx: number, dz: number) => {
      const ray = new Raycaster(new Vector3(x + a, h, z + c), new Vector3(dx, 0, dz))
      return ray.intersectObjects(group.children)[0]?.distance ?? Infinity
    }
    if (id === 'mingde') {
      expect(view(0, 11.6, 40, 0, -1)).toBe(Infinity)
      expect(view(0, 15.6, 40, 0, -1)).toBeLessThan(34)
      expect(view(13, 18, 40, 0, -1)).toBeLessThan(24)
    } else {
      // The western aperture reaches the roof of the light well. The eastern
      // backing is opaque. An accidental bridging slab cannot pass this test.
      for (const y of [13.4, 16.7, 19.9, 22.55, 24.7]) {
        expect(view(-48, y, 0, 1, 0)).toBeGreaterThan(37)
        expect(view(-48, y, 0, 1, 0)).toBeLessThan(68)
        expect(view(48, y, 0, -1, 0)).toBeLessThan(21)
      }
      for (const u of [-20, 20]) expect(view(-48, 19.9, u, 1, 0)).toBeLessThan(16)
      expect(view(-48, 27, 0, 1, 0)).toBeLessThan(17)
      expect(view(-48, 5, 0, 1, 0)).toBeLessThan(18)
      expect(view(-48, 16, 0, 1, 0)).toBeLessThan(view(-48, 19, 0, 1, 0))
      expect(view(-48, 21, 0, 1, 0)).toBeGreaterThan(62)
      expect(view(48, 6, 0, -1, 0)).toBeLessThan(16)
      expect(view(48, 27, 0, -1, 0)).toBeLessThan(17)
    }
    geo.dispose()
  }
})

test('The hospital has its own source pin but shares the office building and stays on its approach', () => {
  const p = byId.hospital,
    office = byId.office_2
  expect(siteOf(p)).toBe(office)
  expect([p.x, p.z]).toEqual(p.pos)
  expect(buildings.some((b) => b.placeId === p.id)).toBe(false)
  const group = buildings.filter((b) => b.placeId === office.id)
  expect(group).toHaveLength(1)
  const { x, z, yaw } = viewpoint(p)
  const door = group[0].area
  expect(canWalk(x, z)).toBe(true)
  expect(z).toBeGreaterThan(door.maxZ)
  expect(x + Math.tan(yaw) * (z - door.maxZ)).toBeCloseTo(door.x)
})
test('Stepped garden across the eastern inlet has continuous elevations, two landings and solid planters', () => {
  const height: number[] = []
  for (let i = 1; i < gardenWalk.length; i++) {
    const [x, z] = gardenWalk[i - 1],
      [a, b] = gardenWalk[i]
    for (let j = 0; j <= 200; j++) {
      const u = x + ((a - x) * j) / 200,
        v = z + ((b - z) * j) / 200
      if (!canWalk(u, v)) throw Error('Blocked at ' + u + ',' + v)
      height.push(surfaceY(u, v))
    }
  }
  expect(height[0]).toBe(0)
  expect(height.at(-1)).toBe(0)
  expect(Math.max(...height)).toBeCloseTo(0.15)
  expect(Math.max(...height.slice(1).map((y, i) => Math.abs(y - height[i])))).toBeLessThan(0.01)
  expect(canWalk(94, 243)).toBe(true)
  expect(canWalk(136, 185)).toBe(true)
  for (const b of gardenBeds) expect(clearGround(b.x, b.z)).toBe(false)
  expect(clearGround(92, 192)).toBe(false)
})

test('Access to both landings, the lower library vestibule and the west gate lanes stays clear', () => {
  const gate = gates.find((g) => g.id === 'west_gate')!
  for (const { u, v } of [...westRow, ...westLamps]) expect(clearGround(...gateWorld(gate, u, v))).toBe(false)
  const { x, z } = byId.library
  for (const s of [-1, 1]) {
    expect(clearGround(...gateWorld(gate, s * westLodge.u, westLodge.v))).toBe(false)
    expect(clearGround(x - libraryPorch.edge + 2, z + s * 10.4)).toBe(false)
    expect(clearGround(gymSouth.x + s * gymPorch.stairX, gymSouth.z + 10)).toBe(false)
    expect(clearGround(gymSouth.x + s * 6.1, gymSouth.z + 13.81)).toBe(false)
    for (let i = 0; i < 60; i++)
      expect(canWalk(gymSouth.x + s * 4.16, gymSouth.z + 7.35 + i * 0.055)).toBe(true)
    for (let i = 0; i < 100; i++) expect(canWalk(...gateWorld(gate, s * 18.77, -10 + i * 0.25))).toBe(true)
  }
  expect(clearGround(axisPlinth.x, axisPlinth.z)).toBe(false)
  for (let d = 35; d < 76; d += 0.4) expect(canWalk(x - d, z)).toBe(true)
  expect(clearGround(x + 39, z)).toBe(false)
  for (const side of [-1, 1]) expect(clearGround(x + side * 18, z + 36)).toBe(false)
  expect(clearGround(x, z + 39)).toBe(false)
  for (let j = 42; j <= 88; j++) expect(canWalk(x, z + j)).toBe(true)
})

test('Roof rays distinguish the six pairs of gym lights, the eave and the west gate lattice', () => {
  const signs = { panel() {}, label() {} } as unknown as Inscriptions
  const rise = (group: Group, x: number, z: number) => {
    const hit = new Raycaster(new Vector3(x, 60, z), new Vector3(0, -1, 0)).intersectObjects(
      group.children,
    )[0]
    return hit?.point.y ?? 0
  }
  const gym = buildings.find((b) => b.id === 'gym')!,
    k = new WorldKit(),
    hall = new Group(),
    entry = new Group()
  buildGym(k, signs, gym)
  const mesh = k.finish(hall)!
  expect(mesh.getAttribute('position').array.every(Number.isFinite)).toBe(true)
  for (const v of [-35.45, -106.17]) {
    for (const mid of [-14.1, 0, 14.1]) {
      const u = gym.area.x + mid
      const between = rise(hall, u, v + 3.55)
      expect(between).toBeGreaterThan(21)
      for (const s of [-1, 1]) expect(rise(hall, u + s * 1.92, v + 3.55) - between).toBeGreaterThan(0.1)
    }
  }
  const edge = rise(hall, gymSouth.x, gymSouth.z + 7.55)
  expect(edge).toBeGreaterThan(12)
  expect(edge).toBeLessThan(14.1)
  const gate = gates.find((g) => g.id === 'west_gate')!
  k.place(gate.x, 0, gate.z, gate.angle)
  buildWestGate(k, signs, gate)
  const portal = k.finish(entry)!
  expect(portal.getAttribute('position').array.every(Number.isFinite)).toBe(true)
  for (const s of [-1, 1]) {
    expect(rise(entry, ...gateWorld(gate, 12.81 * s, -2.93))).toBeLessThan(0.5)
    expect(rise(entry, ...gateWorld(gate, 14.09 * s, -2.93))).toBeGreaterThan(3.9)
    expect(rise(entry, ...gateWorld(gate, 29.33 * s, -0.7))).toBeGreaterThan(6)
  }
  mesh.dispose()
  portal.dispose()
})
