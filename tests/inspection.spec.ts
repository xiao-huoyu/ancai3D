import { expect, test } from '@playwright/test'
import { buildings, byId, places, south, siteOf, viewpoint } from '../src/data/campus'
import { exterior, anglesOf } from '../src/data/exteriors'
import { contains, edgeDistance } from '../src/data/geometry'
import { openCampus, pose, slider, frames } from './webgl'

const separation = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]))
test('Shared links open every place, including numbered buildings, and ignore invalid views', async ({ page }) => {
  const errors = await openCampus(page)
  const title = page.locator('#destination strong')
  for (const p of places) {
    await page.goto('/#' + p.id)
    await expect(page.locator('#hud')).toHaveAttribute('data-view', 'bird')
    await expect(title).toHaveText(p.title)
  }
  await page.goto('/#library')
  await expect(title).toHaveText(byId.library.title)
  for (const hash of ['#nanyuan_canteen/4', '#gym/5', '#unknown']) {
    await page.goto('/' + hash)
    await expect(title).toHaveText(byId.library.title)
  }
  expect(errors).toEqual([])
})

test('Hongde entrance lettering clears the angle controls after resize', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors = await openCampus(page)
  await page.goto('/#hongde/2')
  const buttons = page.locator('#angles')
  await expect(buttons.locator('[aria-pressed="true"]')).toHaveText('正门')
  for (const [width, height] of [[1360, 930], [1280, 720], [1366, 640], [1024, 768], [1920, 1080], [390, 844]]) {
    await page.setViewportSize({ width, height })
    const { view: m } = (await frames(page, 80)).at(-1)!
    const controls = (await buttons.boundingBox())!
    const aspect = width / height
    const fov = Math.max(56, Math.min(76, 60 / Math.pow(aspect / 1.6, 0.46)))
    const slope = Math.tan((Math.PI * fov) / 360)
    // Envelope of the eight red meshes on the east-facing stone, in world metres.
    for (const z of [431.47, 438.53]) {
      for (const y of [0.26, 1.22]) {
        const eye = (j: number) => -227.42 * m[j] + y * m[4 + j] + z * m[8 + j] + m[12 + j]
        const depth = -eye(2)
        const u = (width + (height * eye(0)) / (depth * slope)) / 2
        const v = (height - (height * eye(1)) / (depth * slope)) / 2
        expect(depth).toBeGreaterThan(0)
        expect(u).toBeGreaterThan(0)
        expect(u).toBeLessThan(width)
        expect(v).toBeGreaterThan(0)
        expect(v, String(width)).toBeLessThan(controls.y - 6)
      }
    }
  }
  expect(errors).toEqual([])
})

test('The centre ray of a horizontal orbit clears neighbouring buildings at any bearing', () => {
  // A line from a fixed pivot rises with horizontal distance. Its lowest possible
  // height above any adjacent footprint occurs at that polygon's nearest edge.
  // Test the complete turn, including when the user has zoomed far enough out
  // that a second building is between the camera and the subject.
  for (const p of places) {
    const shot = exterior(p)
    expect(shot.tilt).toBeGreaterThan(0)
    expect(shot.tilt).toBeLessThan(Math.PI / 2)
    for (const b of buildings) {
      if (b.placeId === siteOf(p).id) continue
      // Allow for the gym's high vaults and the projecting eaves of the dormitories.
      const roof = b.kind === 'gym' ? 8.6 : b.kind === 'shop' ? 1 : 4
      const eaves = b.kind === 'gym' ? 2 : b.kind === 'dorm' ? 1 : 0
      const distance = edgeDistance(b.ring, shot.x, shot.z) - eaves
      const clearance = shot.y + distance * Math.tan(shot.tilt) - b.height - roof
      expect(
        !contains(b.ring, shot.x, shot.z) && clearance > 0,
        `${p.id} behind ${b.id} (${clearance} m)`,
      ).toBe(true)
    }
  }
})

test('Exterior orbit zooms, pans, returns from flight and keeps the walker parked', async ({ page }) => {
  await page.emulateMedia({ reducedMotion:'reduce' })
  const errors = await openCampus(page,'#south_gate/walk')
  const parked = await pose(page)
  const hud = page.locator('#hud')
  await page.locator('#destination').click()
  await expect(page.locator('#detail-panel')).toContainText('校名立在草地上')
  await page.locator('#inspect').click()
  await expect(hud).toHaveAttribute('data-inspecting', '')
  await expect(page.locator('.flag:visible')).toHaveCount(0)
  const gate = await pose(page)
  const pivot = exterior(south)
  const distance = separation(gate.camera, [pivot.x, pivot.y, pivot.z])
  expect(gate.camera[1]).toBeCloseTo(pivot.y + distance * Math.sin(pivot.tilt), 3)
  expect(distance).toBeLessThan(pivot.span * 1.5)
  await page.mouse.move(560, 360)
  await page.mouse.down()
  await page.mouse.move(864, 400, { steps: 6 })
  await page.mouse.up()
  const rotated = await pose(page)
  expect(Math.abs(rotated.yaw - gate.yaw)).toBeGreaterThan(0.95)
  await page.mouse.wheel(0, -150)
  const close = await pose(page)
  const { x, y, z } = exterior(south)
  expect(separation(close.camera, [x, y, z])).toBeLessThan(separation(rotated.camera, [x, y, z]) * 0.86)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(520, 400, { steps: 4 })
  await page.mouse.up({ button: 'right' })
  const moved = await pose(page)
  expect(separation(moved.camera, close.camera)).toBeGreaterThan(2)
  await page.keyboard.press('v')
  await expect(hud).toHaveAttribute('data-view', 'fly')
  await page.keyboard.down('e')
  await page.waitForFunction((height) => window.recentFrames.at(-1)!.camera[1] > height + 1, moved.camera[1])
  await page.keyboard.up('e')
  await page.keyboard.press('v')
  await expect(hud).toHaveAttribute('data-inspecting', '')
  expect(separation((await pose(page)).camera, moved.camera)).toBeLessThan(0.001)
  await page.locator('#next').click()
  await page.locator('#next').click()
  await expect(page.locator('#destination strong')).toHaveText('明德楼')
  await page.keyboard.press('Tab')
  await expect(hud).toHaveAttribute('data-view', 'first')
  expect(separation((await pose(page)).camera, parked.camera)).toBeLessThan(0.001)
  await expect(page.locator('#destination strong')).toHaveText('南门')
  await page.locator('#destination').click()
  await page.locator('#inspect').click()
  await page.keyboard.press('r')
  await expect(hud).not.toHaveAttribute('data-inspecting', '')
  await expect(page.locator('.flag:visible').first()).toBeVisible()
  expect((await pose(page)).camera[1]).toBeGreaterThan(800)
  expect(errors).toEqual([])
})

test('Orbit can start from the view menu and return to the same composition with O', async ({ page }) => {
  await page.emulateMedia({ reducedMotion:'reduce' })
  const errors = await openCampus(page,'#south_gate/walk')
  await page.locator('#next').click()
  await page.locator('#next').click()
  await page.locator('#mode').click()
  await page.locator('#inspect-mode').click()
  const hud = page.locator('#hud')
  await expect(hud).toHaveAttribute('data-inspecting', '')
  await expect(page.locator('#destination strong')).toHaveText('明德楼')
  await expect(page.locator('#inspect-mode')).toHaveAttribute('aria-pressed', 'true')
  const start = await pose(page)
  await page.locator('#closer').click()
  const zoom = await pose(page)
  expect(separation(start.camera, zoom.camera)).toBeGreaterThan(5)
  await page.keyboard.press('o')
  expect(separation((await pose(page)).camera, start.camera)).toBeLessThan(0.001)
  await page.keyboard.press('Tab')
  await expect(page.locator('#destination strong')).toHaveText('南门')
  await page.keyboard.press('o')
  await expect(hud).toHaveAttribute('data-inspecting', '')
  await expect(page.locator('#destination strong')).toHaveText('南门')
  expect(errors).toEqual([])
})

test.describe('Phone exteriors', () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 320, height: 568 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  })
  test('30 unobstructed starting shots, pinch, drag, landscape resize and landing', async ({ page }) => {
    const errors = await openCampus(page,'#south_gate/walk')
    await slider(page, 'amount', 100)
    await page.locator('#destination').tap()
    const detail = page.locator('#detail-panel')
    expect(await detail.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await page.locator('#inspect').tap()
    let peak = 0,
      instances = 0,
      triangles = 0
    for (const p of places) {
      await expect(page.locator('#destination strong')).toHaveText(p.title)
      const shot = exterior(p)
      const recent = await frames(page)
      for (const f of recent) {
        expect(f.crystals).toEqual([4000,100])
        peak = Math.max(peak, f.calls)
        instances = Math.max(instances, f.instances)
        triangles = Math.max(triangles, f.triangles)
      }
      const {
        camera: [x, y, z],
        view,
      } = recent.at(-1)!
      // Verify the submitted GL view matrix points at this landmark, not the previous one.
      const r = Math.hypot(x - shot.x, y - shot.y, z - shot.z)
      expect(
        separation([x - view[2] * r, y - view[6] * r, z - view[10] * r], [shot.x, shot.y, shot.z]),
        p.name,
      ).toBeLessThan(0.003)
      for (let i = 0; i < 100; i++) {
        const t = i / 100
        const obstructing = buildings.find(
          (b) =>
            b.placeId !== siteOf(p).id &&
            b.height > y + (shot.y - y) * t &&
            contains(b.ring, x + (shot.x - x) * t, z + (shot.z - z) * t),
        )
        expect(obstructing?.id, p.name).toBeUndefined()
      }
      await page.locator('#next').tap()
    }
    expect(peak).toBeLessThan(150)
    expect(triangles).toBeLessThan(500000)
    const far = await page.locator('#farther').boundingBox(),
      sound = await page.locator('#sound').boundingBox()
    expect(far!.y + far!.height).toBeLessThan(sound!.y)
    console.log('30 exterior views, touch, full snow', JSON.stringify({ peak, triangles, instances }))
    await page.locator('#prev').tap()
    await page.locator('#prev').tap()
    await page.locator('#prev').tap()
    await page.locator('#prev').tap()
    await page.locator('#prev').tap()
    const west = await pose(page)
    const cdp = await page.context().newCDPSession(page)
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', xs: number[]) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: xs.map((x, id) => ({ id: id + 1, x, y: 280 })),
      })
    await send('touchStart', [108, 212])
    await send('touchMove', [65, 255])
    await send('touchEnd', [])
    const zoom = await pose(page)
    expect(zoom.camera[1]).toBeLessThan(west.camera[1] * 0.84)
    await send('touchStart', [180])
    await send('touchMove', [70])
    await send('touchEnd', [])
    expect(Math.abs((await pose(page)).yaw - zoom.yaw)).toBeGreaterThan(0.45)
    await page.setViewportSize({ width: 844, height: 390 })
    await page.locator('#destination').tap()
    await expect(detail).toContainText('门梁')
    await page.locator('#inspect').tap()
    expect((await pose(page)).camera[1]).toBeLessThan(west.camera[1])
    await page.locator('#jump').tap()
    await expect(page.locator('#hud')).toHaveAttribute('data-view', 'first')
    expect((await pose(page)).camera[0]).toBeCloseTo(viewpoint(byId.west_gate).x, 3)
    expect(errors).toEqual([])
  })
})

for (const phone of [false, true]) {
  test.describe(phone ? 'Touch orbit' : 'Mouse orbit', () => {
    test.use({
      viewport: phone ? { width: 320, height: 568 } : { width: 1440, height: 900 },
      deviceScaleFactor: phone ? 2 : 1,
      hasTouch: phone,
      isMobile: phone,
      reducedMotion: 'reduce',
    })
    test('Complete one revolution at each of 30 places with maximum snow', async ({ page }) => {
      test.setTimeout(120000)
      const errors = await openCampus(page,'#south_gate/walk')
      await slider(page, 'amount', 100)
      await page.keyboard.press('o')
      const cdp = await page.context().newCDPSession(page)
      const step = Math.PI / 4
      const swipe = async () => {
        if (!phone) {
          await page.mouse.move(840, 435)
          await page.mouse.down()
          await page.mouse.move(840 - step / 0.0035, 435)
          await page.mouse.up()
          return
        }
        const point = (x: number) => ({ x, y: 208, id: 7 })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(236)] })
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [point(236 - step / 0.0054)],
        })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      }
      let calls = 0,
        triangles = 0,
        instances = 0
      for (const p of places) {
        const shot = exterior(p)
        await expect(page.locator('#destination strong')).toHaveText(p.title)
        const initial = await pose(page)
        for (let i = 1; i <= 8; i++) {
          await swipe()
          // A long frame can defer part of the 37.5 ms curve to the next
          // displayed frames. Keep the first batch for the draw budget and
          // require the actual camera to come to rest before measuring yaw.
          const recent = await frames(page, 50)
          const moving = () => separation(recent.at(-2)!.camera, recent.at(-1)!.camera) > 1e-6
          if (moving()) recent.push(...await frames(page, 40))
          expect(moving(), p.id + ' orbit should settle after release').toBe(false)
          const { camera, view } = recent.at(-1)!
          const delta = Math.atan2(view[8], view[0]) - shot.yaw - i * step
          expect(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))), p.id).toBeLessThan(0.001)
          const pivot = [shot.x, shot.y, shot.z]
          const radius = separation(camera, pivot)
          const target = camera.map((v, index) => v - view[index * 4 + 2] * radius)
          expect(separation(pivot, target), p.id).toBeLessThan(0.003)
          if (i === 8) expect(separation(camera, initial.camera), p.id).toBeLessThan(0.003)
          for (const f of recent) {
            expect(f.crystals).toEqual(phone ? [4000,100] : [12254,246])
            calls = Math.max(calls, f.calls)
            triangles = Math.max(triangles, f.triangles)
            instances = Math.max(instances, f.instances)
          }
        }
        if (phone) await page.locator('#next').tap()
        else await page.locator('#next').click()
      }
      console.log(
        phone ? 'Touch 240 orbit steps' : 'Mouse 240 orbit steps',
        JSON.stringify({ calls, triangles, instances }),
      )
      if (phone) expect(calls).toBeLessThan(150)
      expect(errors).toEqual([])
    })
  })
}

for (const phone of [false, true]) {
  test.describe('Landmark comparisons ' + (phone ? 'touch' : 'mouse'), () => {
    test.use({
      viewport: phone ? { width: 320, height: 568 } : { width: 1440, height: 900 },
      hasTouch: phone,
      isMobile: phone,
      deviceScaleFactor: phone ? 2 : 1,
      reducedMotion: 'reduce',
    })
    test('All 20 fixed angles, direct links, reframe and landing', async ({ page }) => {
      const errors = await openCampus(page,'#south_gate/walk')
      await slider(page, 'amount', 100)
      const buttons = page.locator('#angles button')
      const select = async (i: number) => {
        if (phone) await buttons.nth(i).tap()
        else await buttons.nth(i).click()
      }
      let peak = 0,
        triangles = 0
      for (const id of ['library', 'gym', 'west_gate', 'hongde', 'qiuzhen']) {
        const p = byId[id]
        await page.goto('/#' + id + '/3')
        await expect(page.locator('#destination strong')).toHaveText(p.title)
        await expect(buttons.nth(2)).toHaveAttribute('aria-pressed', 'true')
        await expect(buttons).toHaveText(anglesOf(p))
        const angles = new Set<string>()
        for (let i = 0; i < 4; i++) {
          await select(i)
          await expect(buttons.nth(i)).toHaveAttribute('aria-pressed', 'true')
          const shot = exterior(p, i)
          const recent = await frames(page)
          const { camera, view } = recent.at(-1)!
          // Only the 1440×900 entrance shot uses the lower foreground pivot.
          const aimY = id === 'hongde' && i === 1 && !phone ? shot.y - 1.68 : shot.y
          const pivot = [shot.x, aimY, shot.z]
          const r = separation(camera, pivot)
          expect(
            separation(
              pivot,
              camera.map((v, j) => v - view[j * 4 + 2] * r),
            ),
          ).toBeLessThan(0.003)
          expect(Math.atan2(view[8], view[0])).toBeCloseTo(shot.yaw, 4)
          expect(camera[1]).toBeCloseTo(aimY + r * Math.sin(shot.tilt), 3)
          // A portrait view pulls back farther and can put the lens inside a neighbour.
          if (id === 'hongde' || id === 'qiuzhen') {
            for (let sample = 0; sample < 100; sample++) {
              const [x, y, z] = camera.map((v, j) => v + (pivot[j] - v) * sample / 100)
              const blocker = buildings.find((b) =>
                b.placeId !== id && y < b.height && contains(b.ring, x, z))
              expect(blocker?.id, id + '/' + (i + 1)).toBeUndefined()
            }
          }
          angles.add(camera.map((c) => Math.round(c * 10)).join())
          for (const f of recent) {
            peak = Math.max(peak, f.calls)
            triangles = Math.max(triangles, f.triangles)
            expect(f.crystals).toEqual(phone ? [4000,100] : [12254,246])
          }
        }
        expect(angles.size).toBe(4)
        await page.keyboard.press('o')
        await expect(buttons.first()).toHaveAttribute('aria-pressed', 'true')
        await page.locator('#jump').click()
        await expect(page.locator('#angles')).not.toBeVisible()
        const end = await pose(page),
          target = viewpoint(p, phone)
        expect(end.camera[0]).toBeCloseTo(target.x, 3)
        expect(end.camera[2]).toBeCloseTo(target.z, 3)
      }
      if (phone) {
        expect(peak).toBeLessThan(150)
        expect(triangles).toBeLessThan(500000)
      }
      console.log(phone ? 'Touch 20 views' : 'Mouse 20 views', JSON.stringify({ peak, triangles }))
      expect(errors).toEqual([])
    })
  })
}
