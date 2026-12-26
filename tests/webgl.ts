import { expect, type Page } from '@playwright/test'

export type Frame = {
  calls: number
  shadowCalls: number
  shadowTriangles: number
  triangles: number
  instances: number
  skin: number
  crystals: number[]
  camera: number[]
  view: number[]
}
declare global {
  interface Window {
    recentFrames: Frame[]
    firstCampusFrame?: Frame
    depthPasses: number
  }
}

// Observe the submitted GL commands, including instanced draws and skinned character draws.
// The application exposes no test-only variables or mock camera.
export async function openCampus(page: Page, hash = "") {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  // Use the exact HTML returned by the loopback server. Some desktop
  // environments inject unrelated navigation scripts in browser responses.
  await page.route(
    (url) => ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && url.pathname === '/',
    async (route) => {
      const response = await route.fetch()
      // The intercepted test document can connect to its own Vite hot-reload
      // socket only with this per-context, loopback-only Chrome permission.
      if ((await response.text()).includes('/@vite/client')) {
        const { origin } = new URL(route.request().url())
        await page.context().grantPermissions(['local-network-access'], { origin })
      }
      await route.fulfill({ response })
    },
  )
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype
    const { clear, drawArrays, drawElements, drawElementsInstanced, drawArraysInstanced } = gl
    window.recentFrames = []
    window.depthPasses = 0
    let current: Frame
    let shadowCalls = 0,
      shadowTriangles = 0,
      depthPass = false
    const flakePrograms = new WeakSet<WebGLProgram>()
    const cameraPrograms = new WeakSet<WebGLProgram>()
    const animated = new WeakMap<WebGLProgram, boolean>()
    gl.clear = function (mask) {
      // Depth-only clears start cached sunlight passes, not new frames.
      depthPass = mask === this.DEPTH_BUFFER_BIT
      if (depthPass) {
        window.depthPasses++
        return clear.call(this, mask)
      }
      if (current && current.calls > 0) {
        window.firstCampusFrame ??= current
        window.recentFrames.push(current)
        if (window.recentFrames.length > 5) window.recentFrames.shift()
      }
      current = {
        calls: shadowCalls,
        shadowCalls,
        shadowTriangles,
        triangles: shadowTriangles,
        instances: 0,
        skin: 0,
        crystals: [],
        camera: [],
        view: [],
      }
      shadowCalls = shadowTriangles = 0
      clear.call(this, mask)
    }
    function draw(ctx: WebGL2RenderingContext, mode: number, n: number, copies?: number) {
      if (depthPass) {
        shadowCalls++
        if (mode === ctx.TRIANGLES) shadowTriangles += (n * (copies ?? 1)) / 3
        return
      }
      if (!current || ctx.isContextLost()) return
      current.calls++
      if (mode === ctx.TRIANGLES) current.triangles += (n * (copies ?? 1)) / 3
      if (copies !== undefined) current.instances += copies
      const program = ctx.getParameter(ctx.CURRENT_PROGRAM)
      if (!animated.has(program)) {
        animated.set(program, !!ctx.getUniformLocation(program, 'boneTexture'))
        if (ctx.getUniformLocation(program, 'flakeClock')) flakePrograms.add(program)
        if (ctx.getUniformLocation(program, 'cameraPosition') && ctx.getUniformLocation(program,'viewMatrix'))
          cameraPrograms.add(program)
      }
      if (animated.get(program)) current.skin++
      if (mode === ctx.TRIANGLES && copies && flakePrograms.has(program)) current.crystals.push(copies)
      if (current.view.length===0 && cameraPrograms.has(program)) {
        const read = (name: string): number[] =>
          Array.from(ctx.getUniform(program, ctx.getUniformLocation(program, name)!))
        current.camera = read('cameraPosition')
        current.view = read('viewMatrix')
      }
    }
    gl.drawArrays = function (mode, first, count) {
      draw(this, mode, count)
      drawArrays.call(this, mode, first, count)
    }
    gl.drawElements = function (mode, count, type, offset) {
      draw(this, mode, count)
      drawElements.call(this, mode, count, type, offset)
    }
    gl.drawArraysInstanced = function (mode, first, count, instances) {
      draw(this, mode, count, instances)
      drawArraysInstanced.call(this, mode, first, count, instances)
    }
    gl.drawElementsInstanced = function (mode, count, type, offset, instances) {
      draw(this, mode, count, instances)
      drawElementsInstanced.call(this, mode, count, type, offset, instances)
    }
  })
  await page.goto('/'+hash)
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'first')
  await page.waitForFunction(() => window.recentFrames.length === 5)
  return errors
}

export async function frames(page: Page, minMs = 0) {
  // Allow the frame that was in progress before input to complete.
  const start = await page.evaluate(
    () =>
      new Promise<number>((done) =>
        requestAnimationFrame(() => {
          window.recentFrames = []
          done(performance.now())
        }),
      ),
  )
  await page.waitForFunction(
    (until) => window.recentFrames.length === 5 && performance.now() >= until,
    start + minMs,
  )
  return page.evaluate(() => window.recentFrames)
}

export async function pose(page: Page) {
  // On a 300 Hz display five frames are shorter than the 37.5 ms turn.
  const { view, camera } = (await frames(page, 40)).at(-1)!
  return { yaw: Math.atan2(view[8], view[0]), pitch: Math.atan2(-view[6], view[5]), camera }
}

export async function slider(page: Page, name: string, value: number) {
  await page.locator('#' + name).evaluate((input, v) => {
    ;(input as HTMLInputElement).value = String(v)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, value)
}

export async function checkBudget(page: Page, title: string, count: number) {
  const recent = await frames(page)
  for (const r of recent) {
    expect(r.crystals.length).toEqual(count > 0 ? 2 : 0)
    expect(r.crystals.reduce((a,b)=>a+b,0)).toEqual(count)
    expect(r.instances).toBeGreaterThan(40)
    expect(r.calls).toBeLessThan(150)
    expect(r.triangles).toBeGreaterThan(10000)
  }
  const calls = Math.max(...recent.map((f) => f.calls))
  const triangles = Math.max(...recent.map((f) => f.triangles))
  const instances = Math.max(...recent.map((f) => f.instances))
  const skin = recent.at(-1)!.skin
  console.log(title, JSON.stringify({ calls, triangles, instances, skin, snow: count }))
  return { calls, triangles, instances, skin }
}
