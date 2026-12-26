import { test, expect } from '@playwright/test'
import base from '../data/campus-planting-base.json' with { type: 'json' }
import { spots } from '../cats/spots'
import { hedges, hedgePanels } from '../src/data/beds'
import {
  buildings,
  portico,
  libraryPorch,
  gates,
  gateWorld,
  places,
  viewpoint,
  westRow,
  westLamps,
  westBeds,
} from '../src/data/campus'
import { surfaceY } from '../src/data/minghu'
import { planting, retainedHabit, artCircle, trafficCircle } from '../src/data/planting'
import { clearGround, createWalkTest } from '../src/engine/collisions'
import { tourAt } from '../src/engine/tour'
import { planCampus, snowman } from '../src/world/layout'

const props = planCampus()
const can = createWalkTest([...props, snowman])
const west = gates.find((p) => p.id === 'west_gate')!

test('Unobserved pins, lamps, benches and rocks remain stable when another bed changes', () => {
  const removed = planting.flatMap((g) => g.replaces)
  const retired = new Set(removed)
  const kept = props.filter((p) => typeof p.key === 'number')
  expect(retired.size).toEqual(removed.length)
  expect(new Set(props.map((p) => p.key)).size).toBe(props.length)
  expect(kept.length + retired.size).toBe(base.length)
  expect(base).toHaveLength(2976)
  const errors = []
  for (const [i, row] of base.entries()) {
    if (row[0] !== i) errors.push(i)
    if (retired.has(i) && (retainedHabit.has(i) || ['lamp', 'bench', 'rock'].includes(String(row[1]))))
      errors.push(i)
  }
  for (const p of kept) {
    const key = Number(p.key)
    const fit = retainedHabit.get(key)
    const [, kind, x, z, size, yaw, detail] = base[key]
    if (
      retired.has(key) ||
      p.x !== x ||
      p.z !== z ||
      p.size !== size ||
      p.yaw !== yaw ||
      p.detail !== !!detail
    )
      errors.push(key)
    if (p.kind !== (fit?.[0] ?? kind) || p.source !== fit?.[1] || (!fit && p.crown !== undefined))
      errors.push(key)
    if (fit && ['lamp', 'bench', 'rock'].includes(String(kind))) errors.push(key)
  }
  expect(errors).toEqual([])
  expect(kept.filter((o) => o.source)).toHaveLength(retainedHabit.size)
  expect(kept.filter((o) => !o.source)).toHaveLength(2443)
  expect(props.filter((p) => p.kind === 'lamp')).toHaveLength(374)
  expect(props.filter((p) => p.kind === 'bench')).toHaveLength(71)
  expect(props.filter((p) => p.kind === 'rock')).toHaveLength(22)
})

test('Survey groups have sources and unobstructed ground, with no duplicate tree trunks', () => {
  const lamps = westLamps.map(({ u, v }) => {
    const [x, z] = gateWorld(west, u, v)
    return { x, z, radius: 0.28, kind: 'lamp', key: 'west-lamp' }
  })
  const obstacles = [...props, ...lamps]
  const conflicts = []
  for (const p of props) {
    if (!p.source) continue
    if (!p.crown || !(p.crown > 0 && p.size > 0) || !clearGround(p.x, p.z, 0.25)) conflicts.push(p.key)
    for (const q of obstacles) {
      if (p === q) continue
      // Adjacent clipped shrubs touch each other at the leaf edge. Their
      // player safety margins (16cm each) may intersect. Trunks may not.
      const touching = p.kind === q.kind && (p.kind === 'globe' || p.kind === 'greenBall')
      if (Math.hypot(q.x - p.x, q.z - p.z) < p.radius + q.radius - (touching ? 0.319 : 0))
        conflicts.push([p.key, q.key])
    }
  }
  expect(conflicts).toEqual([])
  expect(planting.every((g) => g.source && g.id && g.points.length)).toBeTruthy()
  expect(props.filter((p) => p.source === 'E3' && typeof p.key === 'number')).toHaveLength(14)
  expect(props.filter((p) => p.source === 'E3' && typeof p.key === 'string')).toHaveLength(4)
  expect(
    planting.find((g) => g.id === 'east-pier')?.replaces.every((i) => base[i][1] === 'bush'),
  ).toBeTruthy()
  expect(props.filter((p) => p.kind === 'osmanthus').every((p) => p.source)).toBeTruthy()
  expect(props.filter((p) => p.kind === 'osmanthus')).toHaveLength(30)
  expect(props.filter((p) => p.source === 'S1' && typeof p.key === 'string')).toHaveLength(24)
  expect(props.filter((p) => p.kind === 'fanPalm' && p.source === 'W1')).toHaveLength(8)
  expect(props.filter((p) => p.kind === 'pear' && p.source === 'F3')).toHaveLength(12)
})

test('Shrub shapes share a footprint with walking, and destinations and the route stay open', () => {
  expect(hedges.every((h) => h.source && h.height > 0 && h.width > 0 && h.line.length > 1)).toBeTruthy()
  const beds = [...hedgePanels, artCircle, trafficCircle]
  expect(beds.filter((p) => can(p.x, p.z))).toEqual([])
  expect(westRow).toHaveLength(5)
  expect(westBeds).toHaveLength(5)
  for (const p of westRow) expect(can(...gateWorld(west, p.u, p.v))).toBe(false)
  for (const v of westBeds) expect(can(...gateWorld(west, 0, v))).toBe(false)
  for (const place of places)
    for (const portrait of [false, true]) {
      const { x, z } = viewpoint(place, portrait)
      expect(can(x, z), place.id).toBe(true)
    }
  const obstructed = []
  for (let i = 0; i <= 4000; i++) {
    const p = tourAt(i / 4000)
    if (!can(p.x, p.z)) obstructed.push(i)
  }
  expect(obstructed).toEqual([])
})

test('Retain the entrance lines at all 50 modeled building fronts', () => {
  const plants = props.filter((p) => !['bench', 'lamp', 'rock'].includes(p.kind))
  const conflicts = new Set<string>()
  for (const b of buildings) {
    let { x, z, yaw } = portico(b)
    if (b.id === 'library') z = b.area.z + libraryPorch.edge
    if (b.id === 'mingde') x = b.area.x
    if (b.kind === 'shop') {
      x = b.area.x + ((b.area.x < -365 ? 1 : -1) * b.area.w) / 2
      z = b.area.z
      yaw = b.area.x < -365 ? Math.PI / 2 : -Math.PI / 2
    }
    // Sample the approach only. Leaves can legitimately extend above it.
    for (let i = 0; i < 29; i++) {
      const u = x + (1 + i * 0.48) * Math.sin(yaw),
        v = z + (1 + i * 0.48) * Math.cos(yaw)
      for (const p of plants)
        if (Math.hypot(u - p.x, v - p.z) < p.radius + 0.33) conflicts.add(b.id + ' ' + p.key)
      for (const h of hedgePanels) {
        const t = Math.max(-h.length / 2, Math.min(h.length / 2, (u - h.x) * h.dx + (v - h.z) * h.dz))
        if (Math.hypot(u - h.x - t * h.dx, v - h.z - t * h.dz) < h.width / 2 + 0.33)
          conflicts.add(b.id + ' ' + h.source)
      }
      for (const p of [artCircle, trafficCircle])
        if (Math.hypot(u - p.x, v - p.z) < p.r + 0.33) conflicts.add(b.id + ' parterre')
    }
  }
  expect(buildings).toHaveLength(50)
  expect([...conflicts]).toEqual([])
})

test('All cat anchors and walk areas remain on open level ground', () => {
  let probes = 0
  const affected = new Set()
  for (const spot of spots) {
    const r = spot.walk ? 2.25 : 1.48
    for (let i = 0; i <= Math.ceil(r / 0.06); i++) {
      const n = i ? Math.ceil(i * 6.3) : 1
      for (let j = 0; j < n; j++) {
        const a = (2 * Math.PI * j) / n,
          d = Math.min(i * 0.06, r)
        const x = spot.x + d * Math.sin(a),
          z = spot.z + d * Math.cos(a)
        if (!can(x, z) || surfaceY(x, z) !== 0) affected.add(spot.id)
        probes++
      }
    }
  }
  expect(spots).toHaveLength(24)
  expect(probes).toBe(70456)
  expect([...affected]).toEqual([])
})
