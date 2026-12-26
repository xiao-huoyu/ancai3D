import { test, expect } from '@playwright/test'
import { places, viewpoint, startPlace } from '../src/data/campus'
import { defaultOutfit, outfits } from '../src/world/rider-avatar'
import { openCampus, pose, checkBudget, frames, slider } from './webgl'

test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 2, viewport: { width: 390, height: 844 } })

test('Touch joystick and simultaneous drags turn in the direction of the swipe', async ({ page }) => {
  const errors = await openCampus(page)
  const start = await pose(page)
  expect(start.camera[2]).toBeCloseTo(viewpoint(startPlace, true).z)
  const box = (await page.locator('#joystick').boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  const pad = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }
  const thumb = { x: 297, y: 374, id: 2 }
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd') =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [pad, thumb],
    })
  await send('touchStart')
  pad.y -= 31
  thumb.x -= 91
  thumb.y -= 24
  await send('touchMove')
  const left = await pose(page)
  expect(left.yaw-start.yaw).toBeCloseTo(-0.0054 * 91, 2)
  expect(left.pitch).toBeGreaterThan(start.pitch)
  expect(left.camera[2]).toBeLessThan(start.camera[2])
  thumb.x += 149
  thumb.y += 72
  await send('touchMove')
  const right = await pose(page)
  expect(right.yaw-start.yaw).toBeCloseTo(0.0054 * 58, 2)
  expect(right.pitch).toBeLessThan(start.pitch)
  expect(right.camera[0]).toBeGreaterThan(left.camera[0])
  await send('touchEnd')
  await expect(page.locator('#joystick div')).toHaveCSS('transform', 'none')
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForFunction(
    () => innerWidth === 844 && innerHeight === 390 && document.querySelector('canvas')!.clientWidth === 844,
  )
  await page.locator('#reset').tap()
  await expect(page.locator('.notice')).toHaveText('已回到西门')
  expect((await pose(page)).camera[2]).toBeCloseTo(viewpoint(startPlace).z)
  expect(errors).toEqual([])
})

test('While walking, hold one touch at the right and top edges for full turns, release and level', async ({
  page,
}) => {
  const errors = await openCampus(page)
  const box = (await page.locator('#joystick').boundingBox())!
  const pad = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }
  const thumb = { x: 284, y: 380, id: 2 }
  const cdp = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd') =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [pad, thumb],
    })
  const revolution = (axis: 'pitch' | 'yaw') =>
    page.evaluate(async (axis) => {
      const read = () => window.recentFrames.at(-1)!
      const angle = () => {
        const m = read().view
        return axis === 'pitch' ? Math.atan2(-m[6], m[5]) : Math.atan2(m[8], m[0])
      }
      const [x, , z] = read().camera,
        start = performance.now()
      let last = angle(),
        total = 0,
        moved = 0
      do {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        const a = angle()
        total += Math.atan2(Math.sin(a - last), Math.cos(a - last))
        last = a
        const p = read().camera
        moved = Math.max(moved, Math.hypot(p[0] - x, p[2] - z))
        // Release mid-inversion to exercise the contextual recovery button. A whole
        // revolution on its own can finish upright, when that button stays hidden.
      } while (
        (total < Math.PI * 2 + 0.18 || (axis === 'pitch' && Math.cos(last) > -0.8)) &&
        performance.now() - start < 12000
      )
      return { turns: total / (Math.PI * 2), moved }
    }, axis)
  await touch('touchStart')
  pad.y -= 25
  thumb.x = 388
  await touch('touchMove')
  const yaw = await revolution('yaw')
  thumb.x = 284
  thumb.y = 2
  await touch('touchMove')
  const pitch = await revolution('pitch')
  await touch('touchEnd')
  console.log('Two-finger revolutions', { yaw, pitch })
  for (const result of [yaw, pitch]) {
    expect(result.turns).toBeGreaterThan(1)
    expect(result.moved).toBeGreaterThan(0.5)
  }
  await expect(page.locator('#joystick div')).toHaveCSS('transform', 'none')
  await page.waitForFunction(() => {
    const a = window.recentFrames[0]?.camera,
      b = window.recentFrames.at(-1)?.camera
    return a && b && Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.0001
  })
  const stopped = await pose(page)
  expect((await pose(page)).pitch).toBeCloseTo(stopped.pitch, 5)
  await expect(page.locator('#upright')).toBeVisible()
  await page.locator('#upright').tap()
  await expect(page.locator('#upright')).toBeHidden()
  const leveled = await pose(page)
  expect(leveled.pitch).toBeCloseTo(0)
  expect(leveled.camera[0]).toBeCloseTo(stopped.camera[0], 3)
  expect(leveled.camera[2]).toBeCloseTo(stopped.camera[2], 3)
  expect(errors).toEqual([])
})

test('Immediate level discards the last swipe without stopping the walker', async ({ page }) => {
  const errors = await openCampus(page)
  const cdp = await page.context().newCDPSession(page)
  await page.keyboard.down('w')
  await page.locator('#upright').evaluate((button) => {
    if (!(button instanceof HTMLButtonElement)) throw new Error('Missing recovery button')
    // Press on the first frame the recovery button becomes available,
    // even if the remainder of the swipe is still queued for later frames.
    const observer = new MutationObserver(() => {
      if (button.hidden) return
      observer.disconnect()
      button.click()
      button.dataset.earlyLevel = 'done'
    })
    observer.observe(button, { attributes: true, attributeFilter: ['hidden'] })
  })
  const touch = (y: number) => [{ x: 265, y, id: 2 }]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touch(545) })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touch(155) })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(page.locator('#upright')).toHaveAttribute('data-early-level', 'done')
  const a = await pose(page)
  const b = await frames(page, 125)
  await page.keyboard.up('w')
  for (const { view } of b) expect(Math.abs(Math.atan2(-view[6], view[5]))).toBeLessThan(0.0001)
  const last = b.at(-1)!.camera
  expect(Math.hypot(last[0] - a.camera[0], last[2] - a.camera[2])).toBeGreaterThan(0.2)
  await expect(page.locator('#upright')).toBeHidden()
  expect(errors).toEqual([])
})

test('Aerial pinch zoom, map, settings and phone search', async ({ page }) => {
  const errors = await openCampus(page)
  await page.locator('#find').tap()
  await page.locator('#query').fill('图书馆')
  await page.locator('#search-panel .row').tap()
  await page.waitForFunction(() => window.recentFrames.at(-1)!.camera[2] < 160)
  await page.locator('.minimap').tap()
  await expect(page.locator('#visit')).toContainText('图书馆')
  await page.locator('#filter').fill('快递')
  await expect(page.locator('#visit')).toBeDisabled()
  await page.locator('#map-panel .close').tap()
  await page.locator('#mode').tap()
  await page.locator('[data-mode=bird]').tap()
  await expect(page.locator('#joystick')).toBeHidden()
  const start = await pose(page)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: 155, y: 234, id: 1 },
      { x: 235, y: 234, id: 2 },
    ],
  })
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: 111, y: 234, id: 1 },
      { x: 279, y: 234, id: 2 },
    ],
  })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  expect((await pose(page)).camera[1]).toBeLessThan(start.camera[1] * 0.6)
  await page.locator('#options').tap()
  await expect(page.locator('#tier')).toContainText('流畅')
  await page.locator('[data-quality=high]').tap()
  await expect(page.locator('#view')).toHaveAttribute('data-quality', 'high')
  await page.locator('[data-quality=auto]').tap()
  await expect(page.locator('#view')).toHaveAttribute('data-quality', 'low')
  expect(errors).toEqual([])
})

test('Automatic mobile tier stays below the total draw budget across every landmark and outfit', async ({
  page,
}) => {
  test.setTimeout(90000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors = await openCampus(page)
  await expect(page.locator('#view')).toHaveAttribute('data-quality', 'low')
  const initial = await checkBudget(page, 'Mobile gate', 2952)
  expect(initial.skin).toBe(0)
  await page.locator('#options').click()
  await slider(page, 'amount', 100)
  await page.locator('#settings-panel .close').click()
  await page.locator('#mode').click()
  await page.locator('[data-mode=third]').click()
  await page.waitForFunction(() => window.recentFrames.at(-1)!.skin > 0)
  for (const id of Object.keys(outfits)) {
    if ((await page.locator('#avatar').inputValue()) !== id) {
      await page.locator('#mode').click()
      // The default person is there already.
      const loaded = id === defaultOutfit ? undefined : page.waitForResponse((r) => r.url().endsWith('/' + id + '.glb'))
      await page.locator('#avatar').selectOption(id)
      await loaded
    }
    const model = await checkBudget(page, 'Mobile ' + id, 4100)
    expect(model.skin).toBeGreaterThan(0)
  }
  let maxCalls = 0,
    maxTri = 0,
    maxInstances = 0
  for (const p of [...places.slice(places.indexOf(startPlace)), ...places.slice(0,places.indexOf(startPlace))]) {
    if (p !== startPlace) {
      await page.locator('#next').click()
      await page.locator('#jump').click()
      await expect(page.locator('#destination strong')).toHaveText(p.title)
    }
    const shots = await frames(page)
    for (const shot of shots) {
      expect(shot.skin, p.id).toBeGreaterThan(0)
      maxCalls = Math.max(maxCalls, shot.calls)
      maxTri = Math.max(maxTri, shot.triangles)
      maxInstances = Math.max(maxInstances, shot.instances)
    }
  }
  console.log('30 mobile third-person views', JSON.stringify({ maxCalls, maxTri, maxInstances }))
  expect(maxCalls).toBeLessThan(150)
  expect(maxTri).toBeLessThan(500000)
  await page.locator('#mode').click()
  await page.locator('[data-mode=bird]').click()
  const bird = await checkBudget(page, 'Mobile aerial', 4100)
  expect(bird.skin).toBe(0)
  expect(bird.triangles).toBeLessThan(500000)
  expect(errors).toEqual([])
})
