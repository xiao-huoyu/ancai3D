import { expect, test } from '@playwright/test'
import { FramePacer } from '../src/engine/frame-loop'

test('Desktop rendering carries fractional deadlines across display refreshes', () => {
  for (const refresh of [24, 30, 50, 59.94, 60, 62.5, 75, 90, 120, 144, 165, 240, 300, 360]) {
    for (const rate of [20, 30, 60]) {
      const pacer = new FramePacer()
      let count = 0, previous = 0, maxGap = 0
      for (let i = 0; i < refresh * 60; i++) {
        const now = Math.round(i * 10000 / refresh) / 10
        if (pacer.take(now, rate)) {
          count++
          maxGap = Math.max(maxGap, now - previous)
          previous = now
        }
      }
      const target = Math.min(refresh, rate)
      expect(Math.abs(count - target * 60)).toBeLessThanOrEqual(1)
      expect(maxGap).toBeLessThan(1000 / target + 1000 / refresh + 0.2)
      if (rate === 60 && (refresh === 60 || refresh === 59.94)) expect(maxGap).toBeLessThan(17)
    }
  }
})

test('One millisecond of timestamp jitter does not swallow refreshes at 60 Hz', () => {
  for (const hz of [59.94, 60, 120, 144, 240]) {
    const pacer = new FramePacer()
    let count = 0, last = 0, gap = 0
    for (let i = 0; i < hz * 60; i++) {
      const t = i * 1000 / hz + Math.cos(i * 8.132)
      if (pacer.take(t, 60)) {
        count++
        gap = Math.max(gap, t - last)
        last = t
      }
    }
    expect(count).toBe(Math.ceil(60 * Math.min(hz, 60)))
    expect(gap).toBeLessThan(22)
  }
})

test('Waking late in a stationary interval never doubles the first active submission', () => {
  for (const rate of [20, 30]) {
    for (const delay of [17, 22, 27, 29, 31, 32, 35, 44, 48]) {
      const pacer = new FramePacer()
      pacer.take(0, rate)
      const stamps = []
      for (let i = 0; i < 240; i++) {
        const t = delay + i * 1000 / 240
        if (pacer.take(t, 60)) stamps.push(t)
      }
      expect(stamps).toHaveLength(60)
      expect(stamps[0]).toBe(delay)
      expect(stamps[1] - stamps[0]).toBeCloseTo(1000 / 60)
    }
  }
})

test('A first gesture advances the idle deadline and stalls never queue a render burst', () => {
  const pacer = new FramePacer()
  expect(pacer.take(0, 20)).toBe(true)
  expect(pacer.take(5, 60)).toBe(false)
  expect(pacer.take(16.666, 60)).toBe(true)
  expect(pacer.take(31, 60)).toBe(false)
  expect(pacer.take(33.33, 60)).toBe(true)
  expect(pacer.take(50, 20)).toBe(false)
  expect(pacer.take(83.33, 20)).toBe(true)
  expect(pacer.take(125, 60)).toBe(true)
  expect(pacer.take(126, 60)).toBe(false)
  expect(pacer.take(3500, 60)).toBe(true)
  expect(pacer.take(3501, 60)).toBe(false)
  expect(pacer.take(3516.6, 60)).toBe(true)
})
