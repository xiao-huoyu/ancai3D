import { test, expect, type Page } from '@playwright/test'
import { places, byId, viewpoint, startPlace } from '../src/data/campus'
import { outfits, defaultOutfit } from '../src/world/rider-avatar'
import { openCampus, frames, pose, slider, checkBudget } from './webgl'

async function switchMode(page: Page, mode: 'first' | 'third' | 'bird') {
  await page.locator('#mode').click()
  await page.locator('[data-mode=' + mode + ']').click()
  await expect(page.locator('#hud')).toHaveAttribute('data-view', mode)
}

async function arrive(page: Page, id: string, portrait = false) {
  const p = byId[id],
    { x, z } = viewpoint(p, portrait)
  await expect(page.locator('#destination strong')).toHaveText(p.title)
  await page.waitForFunction(
    ([x, z]) => {
      const camera = window.recentFrames.at(-1)?.camera
      return (
        !!camera &&
        Math.abs(camera[0] - x) < 0.001 &&
        Math.abs(camera[2] - z) < 0.001 &&
        (Number(document.getElementById('fade')?.style.opacity) || 0) === 0
      )
    },
    [x, z],
  )
}

test('Search, aliases, audit-only entries, flat map selection and transport', async ({ page }) => {
  const errors = await openCampus(page)
  await expect(page).toHaveTitle(/雪落安财/)
  await expect(page.locator('footer')).toContainText('© OpenStreetMap contributors')
  await page.keyboard.press('/')
  await expect(page.locator('#search-panel [data-id]')).toHaveCount(30)
  const dev = await page.locator('script[src="/@vite/client"]').count() > 0
  await expect(page.locator('#search-panel .pending:disabled')).toHaveCount(dev ? 3 : 0)
  for (const [term, id] of [
    ['西大门', 'west_gate'],
    ['东校区大门', 'south_gate'],
    ['校史馆', 'qiuzhen'],
    ['计算机与信息工程学院', 'hongde'],
    ['小吃街', 'qingchun_market'],
    ['2号行政楼', 'office_2'],
    ['日月桥', 'riyue_bridge'],
    ['博学广场', 'boxue_plaza'],
    ['实训楼', 'duxing'],
    ['图书馆', 'library'],
  ]) {
    await page.locator('#query').fill(term)
    await expect(page.locator('#search-panel [data-id=' + id + ']')).toBeVisible()
  }
  await page.keyboard.press('Enter')
  await arrive(page, 'library')
  await page.locator('#destination').click()
  await expect(page.locator('#detail-panel')).toContainText('东校区图书馆')
  await page.locator('#show-on-map').click()
  await expect(page.locator('.map-point')).toHaveCount(30)
  await expect(page.locator('#visit')).toContainText('图书馆')
  await page.locator('#filter').fill('快递')
  await expect(page.locator('#visit')).toBeDisabled()
  if (dev) await expect(page.locator('#map-panel .pending')).toContainText('待补位')
  else await expect(page.locator('#map-panel .list')).toHaveText('没有匹配的地点，请尝试简称或别名')
  await page.locator('#filter').fill('青年宫')
  await expect(page.locator('#visit')).toBeDisabled()
  await page.locator('#filter').fill('新食堂')
  await expect(page.locator('#visit')).toContainText('南苑食堂')
  await page.locator('.map-point[aria-label=西门]').click()
  await expect(page.locator('#visit')).toContainText('西门')
  await page.locator('#visit').click()
  await arrive(page, 'west_gate')
  await page.locator('#next').click()
  await expect(page.locator('#destination')).toContainText('青春市集')
  await page.locator('#next').click()
  await expect(page.locator('#destination')).toContainText('弘德楼')
  await page.locator('#next').click()
  await expect(page.locator('#destination')).toContainText('博学广场')
  await page.locator('#next').click()
  await expect(page.locator('#destination')).toContainText('日月桥')
  await page.locator('#next').click()
  await expect(page.locator('#destination')).toContainText('南门')
  await page.locator('#prev').click()
  await page.locator('#prev').click()
  await page.locator('#prev').click()
  await page.locator('#prev').click()
  await page.locator('#jump').click()
  await arrive(page, 'qingchun_market')
  expect(errors).toEqual([])
})

test('Every landmark can be reached by the UI with reduced motion', async ({ page }) => {
  test.setTimeout(90000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors = await openCampus(page)
  await arrive(page, startPlace.id)
  for (const p of [...places.slice(places.indexOf(startPlace)+1), ...places.slice(0,places.indexOf(startPlace))]) {
    await page.locator('#next').click()
    await page.locator('#jump').click()
    await arrive(page, p.id)
  }
  await page.keyboard.press('r')
  await arrive(page, startPlace.id)
  expect(errors).toEqual([])
})

test('The compass turns with the view without repainting the mini map on a stationary drag', async ({ page }) => {
  const errors = await openCampus(page)
  const dial = page.locator('.mini-compass canvas')
  await expect(dial).toBeVisible()
  await page.locator('#mini').evaluate((el: HTMLCanvasElement) => {
    const pen = el.getContext('2d')!
    el.dataset.repaints = '0'
    pen.drawImage = new Proxy(pen.drawImage, {
      apply(draw, ctx, args) {
        el.dataset.repaints = String(Number(el.dataset.repaints) + 1)
        return Reflect.apply(draw, ctx, args)
      },
    })
  })
  const heading = () => dial.evaluate(el => {
    const m = new DOMMatrix(getComputedStyle(el).transform)
    const c = el.getBoundingClientRect()
    const a = document.querySelector('#mini')!.getBoundingClientRect()
    return { yaw: Math.atan2(m.b, m.a), x: (c.x+c.width/2-a.x)/a.width, z: (c.y+c.height/2-a.y)/a.height }
  })
  const start = await heading()
  expect(start.x).toBeCloseTo(.5+(-341+294)/344, 2)
  expect(start.z).toBeCloseTo(.5, 2)
  await page.mouse.move(520, 350)
  await page.mouse.down()
  await page.mouse.move(680, 350, { steps: 24 })
  await page.mouse.up()
  const camera = await pose(page)
  const end = await heading()
  expect(end.yaw-start.yaw).toBeCloseTo(.56, 2)
  expect(end.yaw).toBeCloseTo(camera.yaw, 2)
  expect(end.x).toBeCloseTo(start.x, 3)
  await expect(page.locator('#mini')).toHaveAttribute('data-repaints', '0')
  await page.keyboard.down('w')
  await page.waitForFunction(() => Number(document.querySelector<HTMLElement>('#mini')?.dataset.repaints) > 1)
  await page.keyboard.up('w')
  expect((await heading()).x).toBeGreaterThan(start.x)
  await page.locator('.minimap').click()
  await expect(page.locator('#campus-map')).toBeVisible()
  await page.keyboard.press('Escape')
  expect(errors).toEqual([])
})

test('First-person view, drag, pointer lock, sensitivity, walking and reset', async ({ page }) => {
  const errors = await openCampus(page)
  const start = await pose(page)
  expect(start.camera[1]).toBeCloseTo(1.7)
  const drag = async () => {
    await page.mouse.move(500, 300)
    await page.mouse.down()
    await page.mouse.move(660, 256, { steps: 4 })
    await page.mouse.up()
  }
  await drag()
  const turned = await pose(page)
  expect(turned.yaw-start.yaw).toBeCloseTo(0.56, 2)
  expect(turned.pitch).toBeGreaterThan(start.pitch)
  await page.locator('#options').click()
  await slider(page, 'speed', 25)
  await page.keyboard.press('Escape')
  await drag()
  expect((await pose(page)).yaw-start.yaw).toBeCloseTo(0.84, 2)
  await page.keyboard.down('w')
  await page.waitForFunction((z) => window.recentFrames.at(-1)!.camera[2] > z + 0.35, start.camera[2])
  await page.keyboard.up('w')
  expect((await pose(page)).camera[0]).toBeGreaterThan(start.camera[0])
  await page.keyboard.press('r')
  expect((await pose(page)).camera).toEqual(start.camera)
  await page.mouse.dblclick(600, 335)
  await page.waitForFunction(() => document.pointerLockElement?.id === 'view')
  await page.mouse.move(715, 335, { steps: 3 })
  expect((await pose(page)).yaw-start.yaw).toBeGreaterThan(0.03)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.pointerLockElement)
  expect(errors).toEqual([])
})

test('Tab, outfit switching, GLB caching, skinned draws and camera restoration', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (r) => {
    if (r.url().endsWith('.glb')) requests.push(r.url().split('/').at(-1)!)
  })
  const errors = await openCampus(page)
  expect(requests).toEqual([])
  await page.keyboard.press('Tab')
  await page.waitForFunction(() => window.recentFrames.at(-1)!.skin > 0)
  expect(requests).toEqual([defaultOutfit + '.glb'])
  const ids = Object.keys(outfits)
  for (const id of [...ids.filter((x) => x !== defaultOutfit), defaultOutfit]) {
    await page.locator('#mode').click()
    await page.locator('#avatar').selectOption(id)
    await expect(page.locator('#hud')).toHaveAttribute('data-view', 'third')
    await expect.poll(() => requests).toContain(id + '.glb')
    expect((await frames(page)).every((f) => f.skin > 0)).toBe(true)
    expect((await pose(page)).camera[0]).toBeLessThan(viewpoint(startPlace).x - 3)
  }
  expect(requests.sort()).toEqual(ids.map((id) => id + '.glb').sort())
  await page.keyboard.press('Tab')
  await arrive(page, startPlace.id)
  expect((await frames(page)).every((f) => f.skin === 0)).toBe(true)
  expect(errors).toEqual([])
})

test('Aerial labels, zoom, orbit, selection and returning to the ground', async ({ page }) => {
  const errors = await openCampus(page)
  await switchMode(page, 'bird')
  const initial = await pose(page)
  expect(initial.camera[1]).toBeGreaterThan(600)
  const label = page.locator('.flag').filter({ hasText: '图书馆' })
  await expect(label).toBeVisible()
  await page.locator('#closer').click()
  expect((await pose(page)).camera[1]).toBeLessThan(initial.camera[1] * 0.78)
  await page.mouse.move(420, 225)
  await page.mouse.down()
  await page.mouse.move(460, 267, { steps: 3 })
  await page.mouse.up()
  expect(Math.abs((await pose(page)).yaw)).toBeGreaterThan(0.07)
  await page.locator('#reset').click()
  await label.click()
  await page.locator('#visit-here').click()
  await arrive(page, 'library')
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'first')
  expect(errors).toEqual([])
})

test('Two instanced snow layers, auto quality, sound, full screen, and hidden UI', async ({ page }) => {
  const errors = await openCampus(page)
  await expect(page.locator('#view')).toHaveAttribute('data-quality', 'high')
  await checkBudget(page, 'PC', 9000)
  // The next clear closes the frame queued before the input. On a high
  // refresh display a requestAnimationFrame can occur without any draw.
  // Inspect the first complete changed frame (including a possible shadow
  // rebuild), then retain the five ordinary steady-state budget checks.
  async function afterChange(label: string, count: number) {
    const changed = await page.evaluate(async () => {
      let last = window.recentFrames.at(-1)!
      for (let i = 0; i < 2; ) {
        await new Promise(requestAnimationFrame)
        const frame = window.recentFrames.at(-1)!
        if (frame !== last) {
          last = frame
          i++
        }
      }
      return last
    })
    expect(changed.crystals.reduce((a, b) => a + b, 0)).toBe(count)
    expect(changed.calls - changed.shadowCalls).toBeLessThan(150)
    console.log('Desktop transition', label, changed.calls, 'including shadows', changed.shadowCalls)
    await checkBudget(page, label, count)
  }
  await page.locator('#options').click()
  await slider(page, 'amount', 100)
  await afterChange('PC max snow', 12500)
  await page.locator('[data-quality=low]').click()
  await afterChange('Low max snow', 4100)
  await slider(page, 'amount', 0)
  await afterChange('No snow', 0)
  await page.locator('#hide').click()
  await expect(page.locator('#mode')).toBeHidden()
  await page.locator('#restore').click()
  await page.locator('#sound').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#sound').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false')
  if (await page.locator('#fullscreen').isVisible()) {
    await page.locator('#fullscreen').click()
    await expect(page.locator('#fullscreen')).toHaveAttribute('aria-label', '退出全屏')
    await page.locator('#fullscreen').click()
    await expect(page.locator('#fullscreen')).toHaveAttribute('aria-label', '全屏')
  }
  expect(errors).toEqual([])
})

test('The tour advances and responds to manual input', async ({ page }) => {
  const errors = await openCampus(page)
  await page.locator('#tour').click()
  await expect(page.locator('.tour-card')).toBeVisible()
  await page.waitForFunction(() => window.recentFrames.at(-1)!.camera[2] < 517)
  await page.keyboard.press('w')
  await expect(page.locator('.tour-card')).toBeHidden()
  await page.locator('#tour').click()
  await expect(page.locator('.tour-card')).toBeVisible()
  await page.locator('#stop-tour').click()
  await expect(page.locator('#tour')).toHaveAttribute('aria-pressed', 'false')
  expect(errors).toEqual([])
})

test('WebGL context recovery keeps the camera and restarts the animation', async ({ page }) => {
  const errors = await openCampus(page)
  const before = await pose(page)
  await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!
    const ext = gl.getExtension('WEBGL_lose_context')!
    ext.loseContext()
    setTimeout(() => ext.restoreContext(), 450)
  })
  await expect(page.locator('#graphics-notice')).toBeVisible()
  await expect(page.locator('#graphics-notice')).toBeHidden()
  expect((await pose(page)).camera).toEqual(before.camera)
  expect(errors).toEqual([])
})

test('Devices without WebGL 2 get an explanation and retry action', async ({ page }) => {
  await page.addInitScript(() => {
    const proto = HTMLCanvasElement.prototype
    const before = proto.getContext
    proto.getContext = function (this: HTMLCanvasElement, id: string, ...args: unknown[]) {
      return id === 'webgl2' ? null : Reflect.apply(before, this, [id, ...args])
    } as typeof before
  })
  await page.goto('/')
  await expect(page.locator('#graphics-notice')).toContainText('WebGL 2')
  await expect(page.locator('#graphics-notice button')).toBeVisible()
})

test('A failed animated asset leaves the player in first person and can be retried', async ({ page }) => {
  await page.route('**/' + defaultOutfit + '.glb', (route) => route.abort('failed'))
  const errors = await openCampus(page)
  await page.keyboard.press('Tab')
  await expect(page.locator('.notice')).toHaveText('角色加载失败，已切回第一人称')
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'first')
  await page.unroute('**/' + defaultOutfit + '.glb')
  await page.keyboard.press('Tab')
  await page.waitForFunction(() => window.recentFrames.at(-1)!.skin > 0)
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'third')
  expect(errors.filter((e) => !e.includes('ERR_FAILED'))).toEqual([])
})

test('Wind and chimes produce a measurable signal, then suspend after being switched off', async ({
  page,
}) => {
  await page.addInitScript(() => {
    type Probe = Window & { masterAnalyser?: AnalyserNode }
    const w = window as Probe
    const original = AudioContext.prototype.createGain
    AudioContext.prototype.createGain = function () {
      const node = original.call(this)
      if (!w.masterAnalyser) {
        w.masterAnalyser = this.createAnalyser()
        node.connect(w.masterAnalyser)
      }
      return node
    }
  })
  const errors = await openCampus(page)
  await page.locator('#sound').click()
  await page.waitForFunction(() => {
    const a = (window as Window & { masterAnalyser?: AnalyserNode }).masterAnalyser
    if (!a) return false
    const samples = new Float32Array(a.fftSize)
    a.getFloatTimeDomainData(samples)
    return a.context.state === 'running' && samples.some((v) => Math.abs(v) > 0.001)
  })
  await page.locator('#sound').click()
  await page.waitForFunction(
    () => (window as Window & { masterAnalyser?: AnalyserNode }).masterAnalyser?.context.state === 'suspended',
  )
  expect(errors).toEqual([])
})
