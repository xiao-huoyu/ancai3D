import { expect, test, type Page } from '@playwright/test'
import { Vector3 } from 'three'
import { Walker } from '../src/engine/walker'
import { openCampus, pose } from './webgl'

const tau = Math.PI * 2
const arc = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

test('The lens crosses both poles smoothly and closes two full turns in either direction', () => {
  for (const third of [false, true]) {
    for (const sign of [-1, 1]) {
      const w = new Walker(() => true, { x: 0, z: 0, yaw: 0.32, pitch: 0.106 })
      w.thirdPerson = third
      w.update(0)
      const start = w.camera.position.clone(),
        original = w.camera.quaternion.clone()
      const previous = original.clone(),
        v = new Vector3()
      let minY = Infinity,
        maxY = -Infinity,
        smallestHeight = Infinity,
        biggestStep = 0
      for (let i = 0; i < 720; i++) {
        w.look(0, (sign * tau) / 360)
        w.update(1 / 60)
        w.camera.getWorldDirection(v)
        minY = Math.min(minY, v.y)
        maxY = Math.max(maxY, v.y)
        smallestHeight = Math.min(smallestHeight, w.camera.position.y)
        biggestStep = Math.max(biggestStep, previous.angleTo(w.camera.quaternion))
        previous.copy(w.camera.quaternion)
      }
      expect(minY).toBeLessThan(-0.9999)
      expect(maxY).toBeGreaterThan(0.9999)
      expect(smallestHeight).toBeGreaterThan(0.3)
      expect(biggestStep).toBeCloseTo(tau / 360, 6)
      expect(start.distanceTo(w.camera.position)).toBeLessThan(1e-7)
      expect(original.angleTo(w.camera.quaternion)).toBeLessThan(1e-6)
    }
  }
})

test('Orbit the stationary character, walk towards the inverted view, then level on the spot', () => {
  const w = new Walker(() => true, { x: 0, z: 0, yaw: 0, pitch: 0 })
  w.thirdPerson = true
  w.look(Math.PI, 0)
  for (let i = 0; i < 120; i++) w.update(1 / 60)
  expect(w.bodyYaw).toBe(0)
  expect(w.camera.position.z).toBeLessThan(-4)
  w.look(0, Math.PI - w.viewPitch)
  w.update(0)
  const ahead = w.camera.getWorldDirection(new Vector3())
  expect(ahead.z).toBeLessThan(-0.9999)
  w.keys.add('KeyW')
  for (let i = 0; i < 60; i++) w.update(1 / 60)
  expect(w.position.dot(ahead)).toBeGreaterThan(2)
  w.stop()
  const pos = w.position.clone()
  w.level()
  w.update(0)
  expect(w.position.equals(pos)).toBe(true)
  expect(w.camera.getWorldDirection(new Vector3()).dot(ahead)).toBeCloseTo(1)
  expect(w.camera.up.clone().applyQuaternion(w.camera.quaternion).y).toBeCloseTo(1)
})

async function fullTurns(
  page: Page,
  axis: 'yaw' | 'pitch',
  steps: number,
  input: (i: number) => Promise<void>,
) {
  let last = (await pose(page))[axis],
    angle = 0
  for (let i = 1; i <= steps; i++) {
    await input(i)
    const actual = await pose(page)
    const diff = arc(actual[axis] - last)
    expect(actual.camera[1]).toBeGreaterThan(0.3)
    expect(Math.abs(diff)).toBeGreaterThan(0.1)
    angle += diff
    last = actual[axis]
  }
  return angle / tau
}

test('One click enables continuous mouse look on both axes, even while walking and changing view', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors = await openCampus(page)
  const start = await pose(page)
  await page.keyboard.down('w')
  await page.mouse.click(620, 350)
  await page.waitForFunction(() => document.pointerLockElement?.id === 'view', null, { timeout: 3500 })
  await page.waitForFunction((x) => window.recentFrames.at(-1)!.camera[0] > x + 0.45, start.camera[0])
  await page.keyboard.press('Tab')
  await page.waitForFunction(() => window.recentFrames.at(-1)!.skin > 0)
  expect(await page.evaluate(() => document.pointerLockElement?.id)).toBe('view')
  const third = await pose(page)
  await page.waitForFunction((x) => window.recentFrames.at(-1)!.camera[0] > x + 0.3, third.camera[0])
  await page.keyboard.up('w')
  const turns = await fullTurns(page, 'yaw', 13, (i) => page.mouse.move(620 + i * 600, 350))
  await page.keyboard.press('Tab')
  const pitch = await fullTurns(page, 'pitch', 13, (i) => page.mouse.move(8420, 350 - i * 600))
  console.log('Locked mouse revolutions', { turns, pitch })
  expect(turns).toBeGreaterThan(2)
  expect(pitch).toBeGreaterThan(2)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.pointerLockElement)
  expect(errors).toEqual([])
})

// Mimic a compositor delivering two samples as one every other display frame.
// Read the camera submitted to WebGL, not the input accumulator.
for (const touch of [false, true]) {
  test('Bundled ' + (touch ? 'touch' : 'mouse') + ' input turns continuously while walking and settles exactly', async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: touch, viewport: { width: 820, height: 512 } })
    try {
      const page = await context.newPage()
      // A fixed input every other 60 Hz display frame. Playwright's 16 ms
      // clock is 62.5 Hz, so it would sample skipped callbacks as stalls.
      // Give all observers of one refresh the same exact timestamp.
      await page.addInitScript(() => {
        const request = window.requestAnimationFrame.bind(window)
        let previous = -1, now = 0
        window.requestAnimationFrame = fn => request(t => {
          if (t !== previous) {
            now = previous < 0 ? t : now + 1000 / 60
            previous = t
          }
          fn(now)
        })
      })
      const errors = await openCampus(page)
      const client = await context.newCDPSession(page)
      await page.evaluate(() => {
        document.querySelector<HTMLCanvasElement>('#view')!.addEventListener('pointerdown', e => {
          document.body.dataset.dragId = String(e.pointerId)
        }, { once: true })
      })
      const x = 326, y = 255
      if (touch) await client.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ x, y, id: 2 }],
      })
      else {
        await page.mouse.move(x, y)
        await page.mouse.down()
      }
      await page.keyboard.down('w')
      const result = await page.evaluate(async ({ x, y, touch }) => {
        const view = document.querySelector('#view')!
        const samples = []
        let lastInput = 0, settled = 0
        for (let i = 0; i < 43 || settled < 6; i++) {
          const now = await new Promise<number>(requestAnimationFrame)
          const { camera, view: m } = window.recentFrames.at(-1)!
          samples.push({ now, yaw: Math.atan2(m[8], m[0]), px: camera[0], pz: camera[2] })
          if (i < 32 && i % 2 === 0) {
            lastInput = now
            view.dispatchEvent(new PointerEvent('pointermove', {
              pointerId: Number(document.body.dataset.dragId),
              pointerType: touch ? 'touch' : 'mouse', buttons: 1, clientX: x += 10, clientY: y,
            }))
          } else if (i >= 32 && now - lastInput >= 40) settled++
        }
        return samples
      }, { x, y, touch })
      await page.keyboard.up('w')
      if (touch) await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      else await page.mouse.up()
      const offset = result.slice(1).map((s, i) => arc(s.yaw - result[i].yaw))
      const total = offset.reduce((a,b) => a + b, 0)
      const middle = offset.slice(7, 32)
      const stalls = middle.filter(v => Math.abs(v) < 1e-5).length
      const drift = offset.slice(-4).reduce((s,v) => s + Math.abs(v), 0)
      const step = (touch ? 0.0054 : 0.0035) * 5
      const peak = Math.max(...middle) / step
      const end = result.at(-1)!
      console.log('Measured camera', { touch, stalls, total, peak, drift })
      expect(Math.hypot(end.px - result[0].px, end.pz - result[0].pz)).toBeGreaterThan(0.12)
      expect(total).toBeCloseTo(32 * step, 4)
      expect(stalls).toEqual(0)
      if (peak >= 1.4) console.log('Submitted dt and scaled turn per sample', JSON.stringify(
        offset.map((value,i)=>[result[i+1].now-result[i].now,+(value/step).toFixed(3)])))
      expect(peak).toBeLessThan(1.4)
      expect(drift).toBeLessThan(1e-5)
      expect(errors).toEqual([])
    } finally {
      await context.close()
    }
  })
}

test('Aerial rotation passes directly overhead and below the horizon with a safe camera height', async ({
  page,
}) => {
  const errors = await openCampus(page)
  await page.locator('#mode').click()
  await page.locator('[data-mode=bird]').click()
  await page.keyboard.press('h')
  const start = await pose(page)
  const turns = await fullTurns(page, 'pitch', 13, async () => {
    await page.mouse.move(610, 540)
    await page.mouse.down()
    await page.mouse.move(610, 240, { steps: 2 })
    await page.mouse.up()
  })
  console.log('Aerial pitch revolutions', turns)
  expect(turns).toBeLessThan(-2)
  await page.keyboard.press('h')
  await page.keyboard.press('f')
  const after = await pose(page)
  expect(after.pitch).toBeCloseTo(start.pitch)
  expect(after.camera[1]).toBeCloseTo(start.camera[1])
  await expect(page.locator('.flag:visible').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('Dragging to an edge continues turning without lock and stops on release', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.requestPointerLock = async () => {
      throw Error('Unavailable')
    }
  })
  const errors = await openCampus(page)
  await page.mouse.click(600, 320)
  await expect(page.locator('.notice')).toContainText('屏幕边缘')
  await page.mouse.move(720, 400)
  await page.mouse.down()
  await page.mouse.move(720, 1)
  const a = await pose(page)
  await page.waitForFunction((angle) => {
    const m = window.recentFrames.at(-1)!.view
    const diff = Math.atan2(-m[6], m[5]) - angle
    return Math.atan2(Math.sin(diff), Math.cos(diff)) > 0.6
  }, a.pitch)
  await page.mouse.up()
  const b = await pose(page)
  expect((await pose(page)).pitch).toBeCloseTo(b.pitch, 5)
  await expect(page.locator('#upright')).toBeVisible()
  await page.locator('#upright').click()
  const c = await pose(page)
  expect(c.pitch).toBeCloseTo(0)
  expect(c.camera).toEqual(a.camera)
  await expect(page.locator('#upright')).toBeHidden()
  expect(errors).toEqual([])
})
