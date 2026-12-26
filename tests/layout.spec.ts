import { test, expect } from '@playwright/test'
import {
  boundary,
  buildings,
  byId,
  features,
  gates,
  lake,
  lakeAudit,
  mapping,
  pending,
  pillars,
  pitches,
  places,
  project,
  roads,
  south,
  viewpoint,
} from '../src/data/campus'
import { contains, separation } from '../src/data/geometry'
import { createWalkTest, clearGround } from '../src/engine/collisions'
import { tourAt } from '../src/engine/tour'
import { Walker } from '../src/engine/walker'
import { planCampus, snowman } from '../src/world/layout'

test('WGS84 origin, axes and point inventory', () => {
  expect(project([32.907473, 117.4188]).map(Math.abs)).toEqual([0, 0])
  const [x, z] = project([32.908473, 117.4198])
  expect(x).toBeCloseTo(93.4586, 5)
  expect(z).toBeCloseTo(-111.32, 5)
  expect(roads).toHaveLength(26)
  expect(pitches).toHaveLength(25)
  expect(places).toHaveLength(30)
  expect(new Set(places.map((p) => p.id)).size).toBe(30)
  for (const p of places) expect([p.x, p.z]).toEqual(p.pos)
  expect(gates).toHaveLength(3)
  expect(contains(boundary, 0, 0)).toBe(true)
  expect(pending.map((p) => p.name)).toEqual(['南苑报告厅', '西广场', '快递服务中心'])
  for (const p of pending) {
    expect('pos' in p).toBe(false)
    expect(buildings.some((b) => b.name.includes(p.name))).toBe(false)
    expect(places.some((b) => b.name === p.name)).toBe(false)
  }
})

test('Board P, the K museum and both covered passages have distinct, reachable footprints', () => {
  const can = createWalkTest([...planCampus(), snowman])
  const p = byId.hongde, k = byId.qiuzhen
  expect(p.x).toBeLessThan(k.x)
  expect(k.aliases).toContain('校史馆')
  expect(buildings.filter(b => b.placeId === 'hongde')).toHaveLength(1)
  for (let dx = 0; dx <= 73; dx += .25)
    expect(can(p.x + dx, p.z - 1), 'P passage ' + dx).toBe(true)
  for (let dz = -38; dz <= 29; dz += .25)
    expect(can(k.x - 7, k.z + dz), 'K passage ' + dz).toBe(true)
  for (const [dx, dz] of [[43,20],[54,21],[42.37,-7],[15,-49.1],[23,23]])
    expect(can(p.x + dx, p.z + dz)).toBe(false)
  expect(can(k.x - 3, k.z - 24)).toBe(true)
})

test('25 OSM building outlines and the sports centre keep their identity and holes', () => {
  const originals = features.filter((f) => f.tags.building)
  expect(originals).toHaveLength(25)
  expect(buildings.filter((b) => b.osm)).toHaveLength(26)
  for (const [i, feature] of originals.entries()) {
    const matches = buildings.filter((b) => b.osm === feature.id)
    expect(matches).toHaveLength(1)
    expect(matches[0].name).toBe(mapping[i + 1])
    expect(matches[0].ring).toEqual(feature.ring)
    expect(matches[0].hole).toEqual(feature.hole)
  }
  for (const p of places.filter((p) => p.osm_building_idx || p.id === 'gym')) {
    const entry = buildings.filter((b) => b.placeId === p.id)
    expect(entry).toHaveLength(1)
    expect(entry[0].osm).toBeTruthy()
  }
  expect(buildings.filter((b) => b.placeId === 'beiyuan_dorm')).toHaveLength(21)
  expect(buildings.filter((b) => b.placeId === 'nanyuan_dorm')).toHaveLength(6)
})

test('No duplicate building, footprint overlap or lake intrusion', () => {
  const hit: string[] = []
  expect(new Set(buildings.map((b) => b.id)).size).toBe(buildings.length)
  for (const [i, a] of buildings.entries()) {
    for (const b of buildings.slice(i + 1)) if (separation(a.ring, b.ring) < 0.01) hit.push(a.id + '/' + b.id)
    expect(separation(a.ring, lake)).toBeGreaterThan(0)
  }
  expect(hit).toEqual([])
  expect(lakeAudit.find((b) => b.id === 'duxing')!.metres).toBeGreaterThanOrEqual(12)
})

test('All 60 arrivals, all columns and 4,001 auto-tour samples respect the collision map', () => {
  const props = planCampus()
  const can = createWalkTest([...props, snowman])
  for (const p of places)
    for (const portrait of [true, false]) {
      const { x, z } = viewpoint(p, portrait)
      expect(can(x, z), p.name).toBe(true)
    }
  for (const p of pillars) expect(can(...p.point)).toBe(false)
  expect(can(byId.library.x, byId.library.z)).toBe(false)
  expect(can(byId.minghu.x, byId.minghu.z)).toBe(false)
  expect(can(snowman.x, snowman.z)).toBe(false)
  expect(can(790, 0)).toBe(false)
  const labels = new Set<string>(),
    blocked: string[] = []
  let jump = 0,
    last = tourAt(0)
  for (let i = 0; i <= 4000; i++) {
    const p = tourAt(i / 4000)
    if (!can(p.x, p.z)) blocked.push(i + ' ' + p.id)
    labels.add(p.id)
    jump = Math.max(jump, Math.abs(Math.atan2(Math.sin(p.yaw - last.yaw), Math.cos(p.yaw - last.yaw))))
    last = p
  }
  expect(blocked.slice(0, 8)).toEqual([])
  expect(jump).toBeLessThan(0.1)
  expect([...labels]).toEqual([
    'south_gate',
    'ceremony_plaza',
    'mingde',
    'minghu',
    'library',
    'duxing',
    'east_stadium',
    'nanyuan_canteen',
  ])
})

test('Walking, running, bob and shortening the third-person arm next to a wall', () => {
  const w = new Walker(clearGround, viewpoint(south))
  expect(w.camera.position.y).toBe(1.7)
  w.keys.add('KeyW')
  for (let i = 0; i < 60; i++) w.update(1 / 60)
  expect(w.speed).toBeCloseTo(4)
  expect(w.camera.position.y).not.toBe(1.7)
  w.keys.add('ShiftLeft')
  for (let i = 0; i < 60; i++) w.update(1 / 60)
  expect(w.speed).toBeCloseTo(8)
  const arm = new Walker((_x, z) => z < 2, { x: 0, z: 0, yaw: 0, pitch: 0 })
  arm.thirdPerson = true
  arm.update(0.05)
  expect(arm.camera.position.z).toBeLessThan(2)
  expect(arm.camera.position.z).toBeGreaterThan(1)
})

test('Keyboard diagonals and touch controls share movement speeds and cannot skip thin walls on slow frames', () => {
  const spawn = { x: 0, z: 0, yaw: 0, pitch: 0 }
  const w = new Walker(() => true, spawn)
  const advance = () => {
    for (let i = 0; i < 60; i++) w.update(1 / 60)
  }
  w.keys.add('KeyW')
  w.keys.add('KeyD')
  advance()
  expect(w.speed).toBeCloseTo(4)
  w.stop()
  w.thirdPerson = true
  w.stick.set(0, -0.5)
  advance()
  expect(w.speed).toBeCloseTo(2)
  w.stick.set(0.8, -0.6)
  advance()
  expect(w.speed).toBeCloseTo(8)
  const blocked = new Walker((_x, z) => z > -0.06 || z < -0.36, spawn)
  blocked.keys.add('ArrowUp')
  blocked.keys.add('ShiftRight')
  for (let i = 0; i < 12; i++) blocked.update(0.08)
  expect(blocked.position.z).toBeGreaterThan(-0.06)
  expect(blocked.speed).toBe(0)
})

test('A connected walking path from the south gate reaches every arrival without teleporting', () => {
  test.setTimeout(90000)
  const can = createWalkTest([...planCampus(), snowman])
  // 1 m flood fill, with intermediate collision checks. The campus is inside this padded box.
  const width = 840,
    total = width * 1200
  const index = (x: number, z: number) => Math.round(x) + 420 + (Math.round(z) + 600) * width
  const home = viewpoint(south)
  const seen = new Uint8Array(total),
    queue = new Int32Array(total)
  let count = 1
  queue[0] = index(home.x, home.z)
  seen[queue[0]] = 1
  for (let i = 0; i < count; i++) {
    const n = queue[i],
      x = (n % width) - 420,
      z = Math.floor(n / width) - 600
    for (const offset of [1, -1, width, -width]) {
      const j = n + offset
      if (seen[j]) continue
      const dx = offset % width,
        dz = Math.trunc(offset / width)
      if (!can(x + dx, z + dz)) {
        seen[j] = 2
        continue
      }
      if (!can(x + dx * 0.5, z + dz * 0.5)) continue
      seen[j] = 1
      queue[count++] = j
    }
  }
  const isolated: string[] = []
  for (const p of places)
    for (const portrait of [true, false]) {
      const { x, z } = viewpoint(p, portrait)
      const path = [Math.floor(x), Math.ceil(x)].some((a) =>
        [Math.floor(z), Math.ceil(z)].some(
          (b) =>
            seen[index(a, b)] === 1 && [0.25, 0.5, 0.75].every((t) => can(x + (a - x) * t, z + (b - z) * t)),
        ),
      )
      if (!path) isolated.push(p.id + (portrait ? ' portrait' : ' landscape'))
    }
  console.log('Reachable 1m grid nodes', count)
  expect(isolated).toEqual([])
})
