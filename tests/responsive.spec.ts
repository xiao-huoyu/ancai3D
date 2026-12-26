import { expect, test, type Page } from '@playwright/test'
import { openCampus } from './webgl'

async function inspectLayout(page: Page, sizes: number[][]) {
  const errors = await openCampus(page)
  const faults: string[] = []
  for (const [width, height] of sizes) {
    const viewport = width + '×' + height + ' '
    await page.setViewportSize({ width, height })
    await page.waitForFunction(
      ([w, h]) =>
        innerWidth === w && innerHeight === h && document.querySelector('canvas')!.clientWidth === w,
      [width, height],
    )
    const blocked = () =>
      page.evaluate(() => {
        const controls =
          '.brand,.finder,nav button,.minimap,.right-tools button,.journey,.hints,#joystick,#leap,.lift,footer'
        const boxes = Array.from(document.querySelectorAll<HTMLElement>(controls), (el) => ({
          r: el.getBoundingClientRect(),
          name: el.id || el.className || el.tagName,
        })).filter((o) => o.r.width > 0)
        const problems: string[] = []
        for (const [i, { r: a, name }] of boxes.entries()) {
          if (a.x < -0.5 || a.y < -0.5 || a.right > innerWidth + 0.5 || a.bottom > innerHeight + 0.5)
            problems.push(name + ' cropped')
          for (const { r: b, name: other } of boxes.slice(i + 1)) {
            if (a.left + 1 < b.right && b.left + 1 < a.right && a.top + 1 < b.bottom && b.top + 1 < a.bottom)
              problems.push(name + ' overlaps ' + other)
          }
        }
        return problems
      })
    faults.push(...(await blocked()).map((b) => viewport + b))
    await page.keyboard.press('v')
    await expect(page.locator('.lift')).toBeVisible()
    faults.push(...(await blocked()).map((b) => viewport + 'flight ' + b))
    await page.keyboard.press('v')
    await expect(page.locator('.lift')).toBeHidden()
    await page.locator('#open-map').click()
    await expect(page.locator('.map-point')).toHaveCount(30)
    const obscured = await page.evaluate(() => {
      const problems: string[] = []
      const buttons = Array.from(
        document.querySelectorAll<HTMLElement>('.map-point,.directory .box,#visit,#map-panel .close'),
      )
      for (const b of buttons) {
        const r = b.getBoundingClientRect()
        if (!b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
          problems.push((b.dataset.pin || b.id || b.className) + ' cannot be pressed')
        if (b.dataset.pin) {
          const paper = document.querySelector('.plan')!.getBoundingClientRect()
          if (
            r.x < paper.left - 0.5 ||
            r.y < paper.top - 0.5 ||
            r.right > paper.right + 0.5 ||
            r.bottom > paper.bottom + 0.5
          )
            problems.push(b.dataset.pin + ' clipped')
          for (const c of buttons) {
            if (c === b || !c.dataset.pin) continue
            const s = c.getBoundingClientRect()
            if (Math.hypot(r.left - s.left, r.top - s.top) < r.width - 0.3)
              problems.push(b.dataset.pin + ' overlaps ' + c.dataset.pin)
          }
        }
      }
      return problems
    })
    faults.push(...obscured.map((b) => viewport + b))
    await page.locator('#map-panel .close').click()
  }
  expect(faults).toEqual([])
  expect(errors).toEqual([])
}

test.describe('Controls and 30 map markers', () => {
  test.setTimeout(65000)
  test('Desktop', async ({ page }) =>
    inspectLayout(page, [
      [800, 600],
      [1024, 768],
      [1280, 720],
      [1366, 768],
      [1440, 900],
      [1920, 1080],
    ]))
  test.describe('Touch', () => {
    test.use({ hasTouch: true, isMobile: true })
    test('Portrait and landscape', async ({ page }) =>
      inspectLayout(page, [
        [320, 568],
        [375, 667],
        [390, 844],
        [430, 932],
        [768, 1024],
        [568, 320],
        [667, 375],
        [844, 390],
        [932, 430],
        [1024, 768],
      ]))
    test('Adjacent map numbers select the correct hospital, office, gate and market', async ({ page }) => {
      const errors = await openCampus(page)
      await page.setViewportSize({ width: 320, height: 568 })
      await page.locator('#open-map').tap()
      for (const id of ['hospital', 'office_2', 'qingchun_market', 'west_gate', 'south_gate']) {
        const button = page.locator('[data-pin=' + id + ']')
        await button.tap()
        await expect(button).toHaveAttribute('aria-pressed', 'true')
        await expect(page.locator('#map-panel [data-id=' + id + ']')).toHaveAttribute('aria-pressed', 'true')
        await expect(page.locator('#map-panel [data-id=' + id + ']')).toBeInViewport()
      }
      expect(errors).toEqual([])
    })
  })
})
