import { expect, test } from '@playwright/test'
import { Group, Raycaster, ShapeUtils, Vector2, Vector3 } from 'three'
import { byId, lake, viewpoint } from '../src/data/campus'
import { contains, type Polygon } from '../src/data/geometry'
import {
  bridgeStops, crossing, eastLink, gardenWalk, jetty, lakePhotoPose, quay, quayAreas, quayNodes, quaySeats,
  quayZ, surfaceY, waterOpening, waterY,
} from '../src/data/minghu'
import { createWalkTest } from '../src/engine/collisions'
import { Walker } from '../src/engine/walker'
import { WorldKit } from '../src/world/kit'
import { planCampus, snowman } from '../src/world/layout'
import { buildMinghu } from '../src/world/minghu'

const walk = createWalkTest([...planCampus(), snowman])

// Sweep at 5 cm spacing. Also catch a sudden fall onto the hidden terrain,
// even where a passage has no horizontal blockage.
function trace(points: Polygon) {
  let previous = surfaceY(...points[0])
  let step = 0
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1], [a, b] = points[i]
    const n = Math.ceil(20 * Math.hypot(a - x, b - z))
    for (let j = 0; j <= n; j++) {
      const u = x + (a - x) * j / n, v = z + (b - z) * j / n
      if (!walk(u, v)) throw Error('Blocked at ' + [u, v])
      const y = surfaceY(u, v)
      step = Math.max(step, Math.abs(previous - y))
      previous = y
    }
  }
  expect(step).toBeLessThan(.016)
}

test('Minghu and Riyue have distinct safe arrivals, lanes and continuous lower approaches', () => {
  for (const id of ['minghu', 'riyue_bridge']) {
    const spot = viewpoint(byId[id])
    expect(walk(spot.x, spot.z)).toBe(true)
    expect(spot.yaw).toBeCloseTo(0)
    const photo = lakePhotoPose(id)!
    expect(walk(photo.x, photo.z)).toBe(true)
    expect(Math.cos(photo.yaw)).toBeLessThan(-.9)
    expect(surfaceY(photo.x, photo.z)).toBeCloseTo(id === 'minghu' ? quay.floor : 0)
    if (id === 'minghu') expect(spot.z).toBeGreaterThan(crossing.south)
    else expect(surfaceY(spot.x, spot.z)).toBeCloseTo(crossing.height)
  }
  for (const x of [34, 40, 46]) trace([[x, 152], [x, 241]])
  for (const s of [-1, 1]) {
    const route: Polygon = [[40, 200], [40, 150], [40 + 28 * s, 150], [40 + 32 * s, 159], [40 + 32 * s, quayZ(32) - 3]]
    for (const u of quayNodes.slice(1).reverse()) route.push([40 + s * u, quayZ(u) - 3])
    trace(route)
    expect(surfaceY(...route[route.length - 1])).toBeCloseTo(quay.floor)
  }
  for (const line of [eastLink, gardenWalk, jetty]) trace(line)
})

test('North photo arrival walks through the bollards to Mingde and the quay exit climbs all steps', () => {
  const north = new Walker(walk, lakePhotoPose('riyue_bridge')!)
  north.keys.add('KeyW')
  for (let i = 0; i < 1200; i++) north.update(1 / 60)
  expect(north.position.z).toBeGreaterThan(239)
  const body = new Walker(walk, lakePhotoPose('minghu')!)
  body.keys.add('KeyW')
  const route: Polygon = [[17, quayZ(23) - 3], [12, quayZ(28) - 3], [8, 163.3], [8, 159],
    [12, 150], [40, 150], [40, 180]]
  for (const [x, z] of route) {
    const p = body.position
    let remaining = 1300
    while (Math.hypot(x - p.x, z - p.z) > .06 && remaining-- > 0) {
      body.yaw = Math.atan2(x - p.x, p.z - z)
      body.update(1 / 60)
    }
    expect(Math.hypot(x - p.x, z - p.z)).toBeLessThan(.07)
  }
})

test('Walk and sprint cross the bridge both ways without a lip or a shortcut into the lake', () => {
  for (const step of [1 / 60, 1 / 20]) {
    for (const x of [34, 40, 46]) for (const north of [false, true]) {
      const body = new Walker(walk, { x, z: north ? 241 : 152, yaw: north ? 0 : Math.PI, pitch: 0 })
      body.keys.add('KeyW')
      body.keys.add('ShiftLeft')
      let peak = 0
      for (let i = 0; i < Math.ceil(11.1 / step); i++) {
        body.update(step)
        peak = Math.max(peak, body.position.y)
      }
      expect(body.position.z).toBeCloseTo(north ? 152.7 : 240.3, 0)
      expect(peak).toBeCloseTo(crossing.height)
    }
  }
  const body = new Walker(walk, { x: 34, z: 190, yaw: -Math.PI / 2, pitch: 0 })
  body.keys.add('KeyW')
  body.keys.add('ShiftLeft')
  for (let i = 0; i < 30; i++) body.update(.1)
  expect(body.position.x).toBeGreaterThan(32.7)
  expect(body.position.x).toBeLessThan(33.2)
})

test('The retaining cut is behind the boards, the wall, posts, rails and open water stay solid', () => {
  const opening = waterOpening(lake), water = waterOpening(lake, false)
  // No missing ear at the retaining wall and no deck drawn twice. The
  // terrain cut must contain exactly the water outline and both decks.
  function area(points: Polygon) {
    const ring = points.map(([x, z]) => new Vector2(x, z))
    const outline = Math.abs(ShapeUtils.area(ring))
    const faces = ShapeUtils.triangulateShape(ring, [])
    const filled = faces.reduce((sum, tri) =>
      sum + Math.abs(ShapeUtils.area(tri.map(i => ring[i]))), 0)
    expect(filled).toBeCloseTo(outline, 6)
    return outline
  }
  expect(area(opening)).toBeCloseTo(area(water) + area(quayAreas[0]) + area(quayAreas[1]), 6)
  for (const [x, z] of bridgeStops) expect(walk(x, z)).toBe(false)
  for (const [x, z] of quaySeats) expect(walk(x + 1.4, z)).toBe(false)
  for (const s of [-1, 1]) {
    for (const u of [12, 17, 22, 24]) {
      const x = 40 + u * s, z = quayZ(u)
      expect(contains(opening, x, z - 2)).toBe(true)
      expect(contains(water, x, z - 2)).toBe(false)
      expect(walk(x, z - 2)).toBe(true)
      for (const d of [-7, -.21, .85, 6]) expect(walk(x, z + d)).toBe(false)
    }
    for (const u of [4.1, 7.7, 10.2]) expect(walk(40 + u * s, 196)).toBe(false)
  }
  expect(waterY).toBeLessThan(quay.floor)
})

test('Both device meshes support the physical deck, all six treads and east crossing', () => {
  for (const mobile of [false, true]) {
    const root = new Group(), kit = new WorldKit()
    buildMinghu(kit, mobile, (tag) => {
      const geometry = kit.finish(root)!
      geometry.name = tag
    })
    expect(root.children).toHaveLength(4)
    root.updateMatrixWorld(true)
    const height = (x: number, z: number) => {
      const ray = new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0))
      const hit = ray.intersectObject(root, true)[0]
      if (!hit) throw Error('Missing deck at ' + [x, z])
      return hit.point.y
    }
    for (const x of [34, 40, 46]) for (const z of [166, 173, 188, 217, 229, 232])
      expect(Math.abs(height(x, z) - surfaceY(x, z))).toBeLessThan(.022)
    for (const s of [-1, 1]) {
      for (let i = -1; i <= quay.steps; i++) {
        const u = quay.first + (i + .5) * quay.run, x = 40 + s * u, z = quayZ(u) - 3
        expect(height(x, z)).toBeCloseTo(quay.floor * Math.max(0, 1 - (i + 1) / quay.steps), 3)
        expect(Math.abs(height(x, z) - surfaceY(x, z))).toBeLessThan(.077)
      }
    }
    for (const [x, z] of [[140.8, 151], [141.3, 161]]) expect(height(x, z)).toBeCloseTo(surfaceY(x, z), 1)
  }
})
