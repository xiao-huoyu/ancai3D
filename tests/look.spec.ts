import { expect, test } from '@playwright/test'
import { LookSmoother } from '../src/engine/look'

test('A pixel every 25 ms stays in motion on high refresh displays and settles exactly', () => {
  for (const hz of [30, 60, 120, 144, 240, 300, 360]) {
    for (const [step, pixels] of [[0.0035, 120], [0.00175, 240], [0.00175, 120]]) {
      const look = new LookSmoother()
      let delivered = 0, yaw = 0, stalls = 0
      for (let i = 1; i <= 3 * hz; i++) {
        const target = Math.floor((i * pixels) / (3 * hz))
        if (target > delivered) look.add((target - delivered) * step, 0)
        delivered = target
        look.update(1 / hz)
        yaw += look.x
        if (i > hz / 10 && look.x < 1e-7) stalls++
      }
      expect(stalls, `${hz} Hz, ${pixels} pixels`).toBe(0)
      for (let i = 0; i < Math.ceil(0.04 * hz); i++) {
        look.update(1 / hz)
        yaw += look.x
      }
      expect(yaw).toBeCloseTo(step * pixels, 10)
      look.update(1 / hz)
      expect(look.x).toBe(0)
    }
  }
})

test('Bundled input keeps the same speed limit across refresh rates', () => {
  for (const hz of [30, 60, 90, 120, 144, 240, 300, 360]) {
    const look = new LookSmoother()
    const speed: number[] = []
    for (let i = 0; i < hz; i++) {
      if (i % 2 === 0) look.add(2, 0)
      look.update(1 / hz)
      if (i > hz / 10) speed.push(look.x)
    }
    expect(Math.min(...speed)).toBeGreaterThan(0)
    expect(Math.max(...speed)).toBeLessThan(1.4)
  }
})

test('Uneven frames consume the same angle at equal elapsed times, including reversals', () => {
  const replay = (frames: number[]) => {
    const look = new LookSmoother()
    let x = 0, y = 0
    return [[1, -2], [-3, 1], [0, 0], [0, 0], [0, 0]].map(([dx, dy]) => {
      look.add(dx, dy)
      for (const ms of frames) {
        look.update(ms / 1000)
        x += look.x
        y += look.y
      }
      return [x, y]
    })
  }
  const even = replay([5, 5, 5])
  const uneven = replay([0, 3, 2, 10])
  for (const [i, point] of even.entries()) {
    expect(uneven[i][0]).toBeCloseTo(point[0], 12)
    expect(uneven[i][1]).toBeCloseTo(point[1], 12)
  }
  expect(even[0][0]).toBeGreaterThan(0)
  expect(even[0][0]).toBeLessThan(1)
  expect(even.at(-1)![0]).toBeCloseTo(-2, 12)
  expect(even.at(-1)![1]).toBeCloseTo(-1, 12)
})

test('A reset discards both unfinished and newly queued motion', () => {
  const look = new LookSmoother()
  look.add(1, -1)
  look.update(0.004)
  look.add(2, 3)
  look.reset()
  look.update(0.08)
  expect([look.x, look.y]).toEqual([0, 0])
})

test('Late samples spread across visible frames with exact net angle and bounded edge motion', () => {
  for (const hz of [60, 90, 120, 165, 240, 300]) {
    for (const offset of [0, 1]) {
      const look = new LookSmoother()
      const x = .0035, y = -.0013
      let total = 0, rise = 0, peak = 0
      for (let i = 0; i < 105; i++) {
        const pixels = i === 50 + offset ? 32 : i < 90 ? 2 : 0
        look.add(pixels*x, pixels*y)
        look.update(i===50 ? .08 : 1/hz)
        if (i===50) expect(look.frameStep).toBeLessThan(1.2/hz)
        peak = Math.max(peak, look.x)
        total += look.x
        rise += look.y
      }
      for (let i = 0; i < Math.ceil(.08*hz); i++) {
        look.update(1/hz)
        total += look.x
        rise += look.y
      }
      expect(peak, hz + ' Hz').toBeLessThan(16*x)
      expect(total).toBeCloseTo(210*x,10)
      expect(rise).toBeCloseTo(210*y,10)
      expect(look.x).toBe(0)
      expect(look.y).toBe(0)
    }
  }
})
