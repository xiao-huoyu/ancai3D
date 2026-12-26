import { expect, test, type Page } from '@playwright/test'
import { Vector3 } from 'three'
import { Walker } from '../src/engine/walker'
import { Flight } from '../src/engine/flight'
import { checkBudget, openCampus, pose } from './webgl'

test('A free camera travels beyond the campus and along a vertical sightline without moving the walker', () => {
  const walker = new Walker(() => false, { x: 125, z: 320, yaw: 0, pitch: 0 })
  const flight = new Flight()
  const advance = (sec: number) => {
    for (let i = 0; i < 60 * sec; i++) flight.update(1 / 60, walker)
  }
  const origin = walker.position.clone()
  const lens = walker.camera.position
  walker.keys.add('KeyW')
  const start = lens.z
  advance(1)
  expect(start - lens.z).toBeCloseTo(16)
  walker.keys.add('ShiftLeft')
  const boosted = lens.z
  advance(1)
  expect(boosted - lens.z).toBeCloseTo(48)
  advance(60)
  expect(lens.z).toBeLessThan(-1500)
  const beyond = lens.clone()
  flight.start(1.2, Math.PI / 2)
  advance(12)
  expect(lens.y).toBeGreaterThan(1500)
  expect(lens.x).toBeCloseTo(beyond.x)
  expect(lens.z).toBeCloseTo(beyond.z)
  flight.start(2.14, Math.PI * 2.92)
  const high = lens.clone()
  advance(1)
  const displacement = lens.clone().sub(high).normalize()
  expect(displacement.dot(walker.camera.getWorldDirection(new Vector3()))).toBeCloseTo(1)
  walker.keys.delete('KeyW')
  walker.keys.add('KeyQ')
  advance(60)
  expect(lens.y).toBeCloseTo(0.32)
  expect(walker.position.equals(origin)).toBe(true)
})

async function keyMove(page: Page, key: string, axis: number, amount: number) {
  const start = (await pose(page)).camera[axis]
  await page.keyboard.down(key)
  await page.waitForFunction(
    ({ axis, start, amount }) =>
      (window.recentFrames.at(-1)!.camera[axis] - start) * Math.sign(amount) > Math.abs(amount),
    { axis, start, amount },
    { timeout: 3500 },
  )
  await page.keyboard.up(key)
}

test('Space jumps on the ground and climbs in flight, and both Controls release, cancel and respect focus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors = await openCampus(page)
  const keyboard = page.keyboard
  const at = async () => (await pose(page)).camera
  const still = async () => {
    const a = await at()
    await page.waitForTimeout(150)
    expect(await at()).toEqual(a)
  }
  const start = await at()
  // On the ground a held Space is one jump, straight back to the same spot.
  await keyboard.down('Space')
  await page.waitForFunction((y) => window.recentFrames.at(-1)!.camera[1] > y + 0.05, start[1], { polling: 'raf' })
  await page.waitForTimeout(1800)
  await still()
  expect(await at()).toEqual(start)
  await keyboard.up('Space')
  await keyboard.press('v')
  await keyMove(page, 'Space', 1, 8)
  await still()
  for (const key of ['ControlLeft', 'ControlRight']) {
    await keyMove(page, key, 1, -1)
    await still()
  }
  await keyboard.down('ControlLeft')
  await keyboard.down('Space')
  await still()
  await keyboard.up('ControlLeft')
  const before = await at()
  await keyMove(page, 'w', 0, 2)
  await keyboard.up('Space')
  expect((await at())[1]).toBeGreaterThan(before[1])
  await keyboard.down('ControlRight')
  const high = await at()
  await keyMove(page, 'ArrowRight', 2, 1)
  await keyboard.up('ControlRight')
  expect((await at())[1]).toBeLessThan(high[1])
  await keyboard.down('Space')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await still()
  await keyboard.up('Space')
  await page.locator('#query').focus()
  await keyboard.type('a b')
  await keyboard.down('ControlLeft')
  await still()
  await keyboard.up('ControlLeft')
  await expect(page.locator('#query')).toHaveValue('a b')
  await keyboard.press('Escape')
  await page.locator('#mode').focus()
  await keyboard.down('Space')
  await still()
  await keyboard.up('Space')
  await keyboard.press('Escape')
  await page.locator('#view').focus()
  await keyboard.down('Space')
  await keyboard.press('v')
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'first')
  await keyboard.press('v')
  await still()
  await keyboard.up('Space')
  await keyboard.press('v')
  expect(await at()).toEqual(start)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  expect(errors).toEqual([])
})

test('V flies from the exact view, keeps mouse look, climbs and returns to a parked first or third person', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors = await openCampus(page)
  await page.mouse.click(620, 350)
  await page.waitForFunction(() => document.pointerLockElement?.id === 'view')
  for (const mode of ['first', 'third']) {
    const parked = await pose(page)
    await page.keyboard.press('v')
    await expect(page.locator('#hud')).toHaveAttribute('data-view', 'fly')
    const start = await pose(page)
    expect(start).toEqual(parked)
    await keyMove(page, 'e', 1, 3)
    await keyMove(page, 'w', 0, 4)
    await keyMove(page, 'q', 1, -1.5)
    await keyMove(page, 'd', 2, 2)
    await page.mouse.move(620, -1445)
    const upended = await pose(page)
    await expect(page.locator('#upright')).toBeVisible()
    await page.keyboard.press('f')
    const corrected = await pose(page)
    expect(corrected.pitch).toBeCloseTo(0, 5)
    expect(corrected.camera).toEqual(upended.camera)
    await page.mouse.move(620, 350)
    await page.keyboard.press('v')
    expect(await page.evaluate(() => document.pointerLockElement?.id)).toBe('view')
    await expect(page.locator('#hud')).toHaveAttribute('data-view', mode)
    expect(await pose(page)).toEqual(parked)
    if (mode === 'first') {
      await page.keyboard.press('Tab')
      await page.waitForFunction(() => window.recentFrames.at(-1)!.skin > 0)
    }
  }
  await page.keyboard.press('Escape')
  expect(errors).toEqual([])
})

test('Leaving aerial orbit and returning preserves the pan, zoom and rotation. Reset and travel rejoin the ground', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors = await openCampus(page)
  await page.locator('#mode').click()
  await page.locator('[data-mode=bird]').click()
  await page.locator('#closer').click()
  await keyMove(page, 'a', 0, -12)
  await page.mouse.move(350, 260)
  await page.mouse.down()
  await page.mouse.move(421, 316)
  await page.mouse.up()
  const aerial = await pose(page)
  await page.keyboard.press('v')
  expect(await pose(page)).toEqual(aerial)
  await keyMove(page, 'w', 1, -30)
  await page.keyboard.press('v')
  expect(await pose(page)).toEqual(aerial)
  await page.keyboard.press('v')
  await page.keyboard.press('r')
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'first')
  expect((await pose(page)).camera[1]).toBeCloseTo(1.7)
  await page.keyboard.press('v')
  await page.locator('#next').click()
  await page.locator('#jump').click()
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'first')
  await expect(page.locator('#destination strong')).toHaveText('青春市集')
  expect(errors).toEqual([])
})

test.describe('Flight on touch screens', () => {
  test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 2, viewport: { width: 390, height: 844 } })
  test('Travel, look and climb simultaneously, then descend and return to the walker', async ({ page }) => {
    const errors = await openCampus(page)
    const parked = await pose(page)
    await page.locator('#mode').tap()
    await page.locator('[data-mode=fly]').tap()
    await expect(page.locator('#altitude')).toHaveText('1.7 m')
    const center = async (selector: string, id: number) => {
      const box = (await page.locator(selector).boundingBox())!
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
    }
    const cdp = await page.context().newCDPSession(page)
    const pad = await center('#joystick', 1),
      thumb = { x: 200, y: 324, id: 2 },
      rise = await center('#rise', 3)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pad, thumb, rise] })
    pad.y -= 29
    thumb.x += 70
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [pad, thumb, rise] })
    await page.waitForFunction(() => window.recentFrames.at(-1)!.camera[1] > 7, null, { timeout: 4000 })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const high = await pose(page)
    expect(high.yaw-parked.yaw).toBeCloseTo(0.0054 * 70, 2)
    expect(high.camera[0]).toBeGreaterThan(parked.camera[0] + 2)
    expect(high.camera[0]).toBeGreaterThan(parked.camera[0] + 0.4)
    expect(await pose(page)).toEqual(high)
    const sink = await center('#sink', 4)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [sink] })
    await page.waitForFunction((y) => window.recentFrames.at(-1)!.camera[1] < y - 1.5, high.camera[1], {
      timeout: 3000,
    })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.keyboard.down('Shift')
    await keyMove(page, 'e', 1, 145)
    await page.keyboard.up('Shift')
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 206, y: 209, id: 5 }],
    })
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: 206, y: 372, id: 5 }],
    })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const budget = await checkBudget(page, 'Mobile flight', 2952)
    expect(budget.skin).toBe(0)
    expect(budget.triangles).toBeLessThan(500000)
    await page.locator('#mode').tap()
    await page.locator('[data-mode=first]').tap()
    expect(await pose(page)).toEqual(parked)
    expect(errors).toEqual([])
  })
})
