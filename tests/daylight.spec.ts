import { test, expect, type Page } from '@playwright/test'
import { frames, openCampus, slider } from './webgl'

// Read rendered snow in the foreground at the gate and the wooded Duxing approach. The test does not compare
// sky colour or HUD elements, and tolerates antialiasing and driver differences.
async function foregroundSnow(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ warm: number; blue: number }>((resolve) => {
        const previous = window.recentFrames.at(-1)
        requestAnimationFrame(function sample() {
          // With a non-preserved drawing buffer an idle refresh has no pixels.
          if (window.recentFrames.at(-1) === previous) return void requestAnimationFrame(sample)
          const view = document.querySelector<HTMLCanvasElement>('#view')!
          const target = document.createElement('canvas')
          target.width = 160
          target.height = 100
          const ctx = target.getContext('2d')!
          ctx.drawImage(view, 0, 0, 160, 100)
          const pixels = ctx.getImageData(28, 68, 104, 25).data
          let warm = 0,
            blue = 0
          for (let i = 0; i < pixels.length; i += 4) {
            const r = pixels[i],
              g = pixels[i + 1],
              b = pixels[i + 2]
            if (r > 190 && r > b + 14 && g > b) warm++
            if (b > 142 && b > r + 22 && g > r) blue++
          }
          resolve({ warm, blue })
        })
      }),
  )
}

test('Snow receives warm direct sun and cool shadows after switching tiers and restoring WebGL', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 750 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors = await openCampus(page, '#south_gate/walk')
  await slider(page, 'amount', 1)
  const inspect = async () => {
    await frames(page)
    const sample = await foregroundSnow(page)
    expect(sample.warm).toBeGreaterThan(340)
    expect(sample.blue).toBeGreaterThan(340)
    return sample
  }
  // The south forecourt is open paving in the panorama. Keep the direct
  // illumination check there and test the same ROI under actual tree cover.
  await frames(page)
  const gate = await foregroundSnow(page)
  expect(gate.warm).toBeGreaterThan(340)
  expect(await page.evaluate(() => window.depthPasses)).toBe(2)
  await page.keyboard.press('/')
  await page.locator('#query').fill('笃行楼')
  await page.keyboard.press('Enter')
  await expect(page.locator('#destination')).toContainText('笃行楼')
  const high = await inspect()
  expect(await page.evaluate(() => window.depthPasses)).toBe(3)
  await page.locator('#options').click()
  await page.locator('[data-quality=low]').click()
  const low = await inspect()
  expect(await page.evaluate(() => window.depthPasses)).toBe(5)
  await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!
    const lose = gl.getExtension('WEBGL_lose_context')!
    lose.loseContext()
    setTimeout(() => lose.restoreContext(), 400)
  })
  await expect(page.locator('#graphics-notice')).toBeVisible()
  await expect(page.locator('#graphics-notice')).toBeHidden()
  const restored = await inspect()
  expect(await page.evaluate(() => window.depthPasses)).toBe(7)
  expect(Math.abs(restored.warm - low.warm)).toBeLessThan(55)
  expect(Math.abs(restored.blue - low.blue)).toBeLessThan(55)
  console.log('Foreground snow pixels', { gate, high, low, restored })
  expect(errors).toEqual([])
})

test.describe('Touch device light budget', () => {
  test.use({ isMobile: true, hasTouch: true })
  for (const [width, height] of [[390, 844], [844, 390]]) {
    test(`West gate starts inside the light budget at ${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      const errors = await openCampus(page)
      await expect(page.locator('#destination strong')).toHaveText('西门')
      const initial = await page.evaluate(() => window.firstCampusFrame!)
      expect(initial.shadowCalls).toBeGreaterThan(2)
      expect(initial.triangles).toBeLessThan(500000)
      expect(initial.calls).toBeLessThan(150)
      expect((await frames(page)).every((f) => f.shadowCalls === 0)).toBe(true)
      console.log('Cold west gate', width, initial.calls, initial.triangles, initial.shadowTriangles)
      expect(errors).toEqual([])
    })
  }
  test('Static light maps are cached and animated shadows stop with third person', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const errors = await openCampus(page, '#south_gate/walk')
    const initial = await page.evaluate(() => window.firstCampusFrame!)
    expect(initial.shadowCalls).toBeGreaterThan(2)
    expect(initial.triangles).toBeLessThan(500000)
    expect(initial.calls).toBeLessThan(150)
    expect((await frames(page)).every((f) => f.shadowCalls === 0)).toBe(true)
    await page.keyboard.press('Tab')
    await page.waitForFunction(() => window.recentFrames.at(-1)!.skin > 0)
    const third = await frames(page)
    expect(third.every((f) => f.shadowCalls > 0 && f.shadowTriangles > 100 && f.shadowTriangles < 20000)).toBe(
      true,
    )
    expect(third.every((f) => f.calls < 150 && f.triangles < 500000)).toBe(true)
    await page.keyboard.press('Tab')
    expect((await frames(page)).every((f) => f.shadowCalls === 0 && f.skin === 0)).toBe(true)
    console.log(
      'Low initial light maps + view',
      JSON.stringify({
        calls: initial.calls,
        triangles: initial.triangles,
        shadowCalls: initial.shadowCalls,
        shadowTriangles: initial.shadowTriangles,
      }),
    )
    expect(errors).toEqual([])
  })
})
