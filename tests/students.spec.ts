import { test, expect } from '@playwright/test'
import { openCampus, frames, pose } from './webgl'

for (const touch of [false, true]) {
  test(`Student switch retains outfit family and camera (${touch ? 'touch' : 'mouse'})`, async ({ browser }) => {
    const page = await browser.newPage({
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 360, height: 760 } : { width: 1280, height: 720 },
    })
    const errors = await openCampus(page)
    const seen: string[] = []
    page.on('response', (r) => {
      if (r.ok() && r.url().endsWith('.glb')) seen.push(r.url().split('/').pop()!)
    })
    const select = page.locator('#avatar')
    const click = (q: string) => (touch ? page.locator(q).tap() : page.locator(q).click())
    await expect(select).toHaveValue('male-winter')
    for (const [male, female] of [
      ['male-winter', 'female-winter'],
      ['male-daily', 'female-daily'],
    ]) {
      if (male !== 'male-winter') {
        await click('#mode')
        await select.selectOption(male)
      } else await click('[data-student=male]')
      await expect.poll(() => seen).toContain(male + '.glb')
      await page.waitForFunction(() => window.recentFrames.at(-1)!.skin > 0)
      await expect(page.locator('#hud')).toHaveAttribute('data-view', 'third')
      // Let the first-to-third 380 ms view interpolation and camera arm settle.
      await page.waitForFunction(() => {
        const f = window.recentFrames
        return f.length === 5 && f.every((r) => r.skin > 0 && r.camera.length === 3 &&
          r.camera.every((v, i) => Math.abs(v - f[0].camera[i]) < 0.0001) &&
          Math.abs(r.view[6] - f[0].view[6]) < 0.00001)
      })
      const before = await pose(page)
      for (const [gender, id] of [['female', female], ['male', male]]) {
        const button = '[data-student=' + gender + ']'
        await click(button)
        await expect(page.locator(button)).toHaveAttribute('aria-pressed', 'true')
        await expect(page.locator('[data-student][aria-pressed=true]')).toHaveCount(1)
        await expect(select).toHaveValue(id)
        await expect.poll(() => seen).toContain(id + '.glb')
        expect((await frames(page)).every((r) => r.skin > 0)).toBeTruthy()
        const after = await pose(page)
        expect(after.yaw).toBeCloseTo(before.yaw, 4)
        expect(after.pitch).toBeCloseTo(before.pitch, 4)
        after.camera.forEach((v, i) => expect(v).toBeCloseTo(before.camera[i], 2))
      }
    }
    expect(seen).toHaveLength(4)
    expect(errors).toEqual([])
    await page.close()
  })
}
