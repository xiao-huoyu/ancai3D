import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { Texture, Vector3, type Group } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { places, viewpoint } from '../src/data/campus'
import { quayZ, surfaceY } from '../src/data/minghu'
import { createWalkTest } from '../src/engine/collisions'
import { Facing, JumpWalk } from '../src/engine/jump-walk'
import { RideWalk } from '../src/engine/ride-walk'
import { Walker } from '../src/engine/walker'
import { gravity } from '../src/riders/hop'
import { outfits, Rider, type RiderId } from '../src/riders/rider'
import { planCampus, snowman } from '../src/world/layout'
import { treadY } from '../src/world/treads'
import { openCampus, pose } from './webgl'

const canWalk = createWalkTest([...planCampus(), snowman])
const home = { x: 0, z: 0, yaw: 0, pitch: 0 }
function onFoot(can = (_x: number, _z: number) => true, spawn = home) {
  const walker = new Walker(can, spawn)
  walker.thirdPerson = true
  walker.pace = [1.5, 4]
  return walker
}

test('One press is one jump: a true parabola at the speed of the run, and no second jump in the air', () => {
  for (const [keys, speed] of [[[], 0], [['KeyW'], 1.5], [['KeyW', 'ShiftLeft'], 4]] as const) {
    const walker = onFoot(), jump = new JumpWalk(walker, () => true), { hop } = jump
    for (const key of keys) walker.keys.add(key)
    for (let i = 0; i < 120; i++) walker.update(1 / 60)
    expect(walker.speed).toBeCloseTo(speed, 2)
    expect(jump.press()).toBe(true)
    let flew = 0, again = 0, slowest = 9
    const heights: number[] = []
    for (let i = 0; i < 600 && hop.stage !== 'ready'; i++) {
      const from = walker.position.clone()
      walker.update(1 / 240)
      if (hop.steady) {
        if (jump.press()) again++
        // Letting go of a key does not brake anyone in the air.
        walker.keys.clear()
      }
      if (!hop.airborne) continue
      flew += 1 / 240
      slowest = Math.min(slowest, walker.position.distanceTo(from) * 240)
      heights.push(hop.eye)
    }
    expect(again).toBe(0)
    expect(hop.count).toBe(1)
    expect(flew).toBeGreaterThan(0.36)
    expect(slowest).toBeCloseTo(speed, 1)
    // The second difference of the height is the pull of the earth, all the way.
    const fall = heights.slice(2, -2).map((h, i) => (heights[i + 1] - 2 * h + heights[i + 3]) * 240 ** 2)
    expect(Math.max(...fall)).toBeCloseTo(-gravity, 1)
    expect(Math.min(...fall)).toBeCloseTo(-gravity, 1)
    expect(hop.eye).toBe(0)
    expect(walker.position.y).toBe(0)
  }
})

test('A sprint jump neither passes a wall nor hangs in the air behind it', () => {
  const wall = (_x: number, z: number) => z > -6
  const walker = onFoot(wall), jump = new JumpWalk(walker, wall)
  walker.keys.add('KeyW').add('ShiftLeft')
  while (walker.position.z > -4.4) walker.update(1 / 20)
  jump.press()
  for (let i = 0; i < 60; i++) {
    walker.update(1 / 20)
    expect(wall(walker.position.x, walker.position.z)).toBe(true)
  }
  expect(jump.hop.stage).toBe('ready')
  expect(walker.position.z).toBeLessThan(-5.5)
})

test('The bicycle leaves all 30 arrivals, keeps both wheels clear of everything and never jumps', () => {
  let metres = 0
  const inside: string[] = [], jumped: string[] = []
  for (const place of places) {
    const walker = onFoot(canWalk, viewpoint(place)), ride = new RideWalk(walker, canWalk, surfaceY), jump = new JumpWalk(walker, canWalk, surfaceY)
    jump.hop.locked = ride.wanted = ride.ready = true
    let far = 0
    for (let i = 0; i < 60 * 14; i++) {
      walker.keys.clear()
      walker.keys.add('KeyW')
      if (i % 420 > 300) walker.keys.add(i % 840 > 420 ? 'KeyA' : 'KeyD')
      if (i % 200 > 120) walker.keys.add('ShiftLeft')
      const from = walker.position.clone()
      walker.update(1 / 60)
      metres += Math.hypot(walker.position.x - from.x, walker.position.z - from.z)
      far = Math.max(far, Math.hypot(walker.position.x - viewpoint(place).x, walker.position.z - viewpoint(place).z))
      if (jump.press()) jumped.push(place.id)
      const s = Math.sin(ride.heading), c = Math.cos(ride.heading)
      if ([0.54, 0, -0.54].some((d) => !canWalk(walker.position.x + s * d, walker.position.z - c * d))) inside.push(place.id)
    }
    expect(far, place.id).toBeGreaterThan(8)
    // Getting off brakes first.
    ride.wanted = false
    for (let i = 0; i < 150; i++) walker.update(1 / 60)
    expect(ride.riding).toBe(false)
  }
  console.log('Ridden', metres.toFixed(0), 'm from 30 arrivals')
  expect(inside).toEqual([])
  expect(jumped).toEqual([])
})

type Loads = (name: string) => Promise<Group>
const loads = (request: APIRequestContext): Loads => async (name) => {
  const file = new Uint8Array(await (await request.get('/assets/riders/' + name + '.glb')).body())
  // Node cannot decode pictures, and the skeleton does not need them.
  const loader = new GLTFLoader().register(() => ({ name: 'no-pictures', loadTexture: async () => new Texture() }))
  return (await loader.parseAsync(file.buffer, '')).scene
}
/** Two points under each shoe of the resting person: at the heel and at the ball of the foot. */
function solesOf(person: Group) {
  person.updateMatrixWorld(true)
  return (['Left', 'Right'] as const).flatMap((side) =>
    [['Foot', -0.03], ['ToeBase', 0]].map(([name, back]) => {
      const bone = person.getObjectByName(side + name)!, at = bone.getWorldPosition(new Vector3())
      return { bone, point: bone.worldToLocal(at.set(at.x, 0, at.z + Number(back))) }
    }),
  )
}

for (const id of Object.keys(outfits) as RiderId[])
  test(id + ' keeps the standing foot in place, leaves the ground only in a jump and stays on the bicycle', async ({ request }) => {
    const load = loads(request), person = await load('phone/' + id), soles = solesOf(person)
    const rider = new Rider(id, person, await load('bicycle'))
    const walker = onFoot(), jump = new JumpWalk(walker, () => true), facing = new Facing()
    rider.stride.hop = jump.hop
    const bone = (name: string) => rider.root.getObjectByName(name)!.getWorldPosition(new Vector3())
    const step = () => {
      walker.update(1 / 60)
      rider.update(1 / 60, walker.position, Math.PI - facing.update(1 / 60, walker.bodyYaw, jump.hop))
      rider.root.updateMatrixWorld(true)
      return soles.map(({ bone, point }) => bone.localToWorld(point.clone()))
    }
    for (const [keys, speed] of [[['KeyW'], 1.5], [['KeyW', 'ShiftLeft'], 4]] as const) {
      walker.keys.clear()
      for (const key of keys) walker.keys.add(key)
      for (let i = 0; i < 90; i++) step()
      let before = step(), planted = 0, slip = 0, lowest = 9
      for (let i = 0; i < 180; i++) {
        const now = step()
        for (const [k, p] of now.entries()) {
          lowest = Math.min(lowest, p.y)
          if (Math.max(p.y, before[k].y) > 0.0015) continue
          planted++
          slip = Math.max(slip, Math.hypot(p.x - before[k].x, p.z - before[k].z))
        }
        before = now
      }
      console.log(id, speed, 'm/s: planted', planted, 'slip', (slip * 1000).toFixed(1), 'mm per frame, lowest', (lowest * 1000).toFixed(1), 'mm')
      expect(planted, speed + ' m/s').toBeGreaterThan(30)
      expect(slip, speed + ' m/s').toBeLessThan(0.004)
      expect(lowest).toBeGreaterThan(-0.006)
      jump.press()
      let top = 0
      for (let i = 0; i < 90; i++) {
        top = Math.max(top, Math.min(...step().map((p) => p.y)))
      }
      expect(top, 'both feet up').toBeGreaterThan(0.1)
      expect(jump.hop.stage).toBe('ready')
    }
    walker.stop()
    for (let i = 0; i < 120; i++) step()
    expect(rider.busy).toBe(false)
    // --- on the bicycle: hands and feet keep their place, and the wheels turn as far as the ground passes
    rider.onBicycle = true
    const { bike } = rider.cycling!, at = new Vector3(), pedal = new Vector3()
    let wheel = 0
    const reach: number[][] = [[], []]
    for (let i = 0; i < 480; i++) {
      at.z += Math.min(i / 60, 4.5) / 60
      rider.update(1 / 60, at, 0, { coast: false, steer: 0.2 * Math.sin(i / 40) })
      if (i === 60) wheel = bike.wheel * bike.spec.wheelRadius[1] - at.z
      rider.root.updateMatrixWorld(true)
      if (i < 60) continue
      const bicycle = rider.root.getObjectByName('Bicycle')!
      for (const s of [0, 1] as const) {
        const side = s ? 'Right' : 'Left'
        reach[0].push(bone(side + 'Hand').distanceTo(bicycle.parent!.localToWorld(bike.grip(s).centre.clone())))
        reach[1].push(bone(side + 'ToeBase').distanceTo(bicycle.parent!.localToWorld(bike.pedal(s, pedal).clone())))
      }
    }
    expect(bike.wheel * bike.spec.wheelRadius[1] - at.z).toBeCloseTo(wheel, 3)
    for (const [i, name] of ['wrist to grip', 'ball of the foot to pedal'].entries()) {
      expect(Math.max(...reach[i]) - Math.min(...reach[i]), name).toBeLessThan(0.04)
    }
  })

const flights = { quay: [[62, quayZ(22) - 3], [69.4, quayZ(29.4) - 3]], 'north door of B209': [[-248, 121.5], [-248, 126.9]] }
for (const id of Object.keys(outfits) as RiderId[])
  test(id + ' stands on the treads of both flights of stairs, up and down, also after a jump', async ({ request }) => {
    const person = await loads(request)('phone/' + id), soles = solesOf(person), rider = new Rider(id, person)
    rider.stride.ground = treadY
    for (const [name, line] of Object.entries(flights))
      for (const keys of [['KeyW'], ['KeyW', 'ShiftLeft']])
        for (const [a, b] of [line, [...line].reverse()])
          for (const leap of [false, true]) {
            const spawn = { x: a[0], z: a[1], yaw: Math.atan2(b[0] - a[0], a[1] - b[1]), pitch: 0 }
            const walker = onFoot(undefined, spawn), jump = new JumpWalk(walker, () => true, surfaceY), facing = new Facing()
            rider.stride.hop = jump.hop
            rider.restart()
            facing.reset(spawn.yaw)
            for (const key of keys) walker.keys.add(key)
            const way = Math.hypot(b[0] - a[0], b[1] - a[1])
            let before: Vector3[] | undefined, planted = 0, deepest = 0, cut = 0
            for (let i = 0; i < 900 && Math.hypot(walker.position.x - a[0], walker.position.z - a[1]) < way; i++) {
              if (leap && Math.hypot(walker.position.x - a[0], walker.position.z - a[1]) > way * 0.45) jump.press()
              walker.update(1 / 60)
              rider.update(1 / 60, walker.position, Math.PI - facing.update(1 / 60, walker.bodyYaw, jump.hop))
              rider.root.updateMatrixWorld(true)
              const now = soles.map(({ bone, point }) => bone.localToWorld(point.clone()))
              for (const [k, p] of now.entries()) {
                const into = treadY(p.x, p.z) - p.y
                cut = Math.max(cut, into)
                if (!before || before[k].distanceTo(p) > 0.002) continue
                planted++
                deepest = Math.max(deepest, into)
              }
              before = now
            }
            const label = [name, a === line[0] ? 'up' : 'down', keys.length > 1 ? 'running' : 'walking', leap ? 'with a jump' : ''].join(' ')
            expect(planted, label).toBeGreaterThan(20)
            expect(deepest, label + ': a standing shoe in the step').toBeLessThan(0.02)
            expect(cut, label + ': a swinging shoe through an edge').toBeLessThan(0.09)
          }
  })

async function height(page: Page, ms: number) {
  return page.evaluate(async (ms) => {
    const end = performance.now() + ms, seen: number[] = []
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame)
      seen.push(window.recentFrames.at(-1)!.camera[1])
    }
    return { top: Math.max(...seen), low: Math.min(...seen), ups: seen.filter((y, i) => i && y > seen[0] + 0.1 && seen[i - 1] <= seen[0] + 0.1).length }
  }, ms)
}

test('Space jumps once per press on foot, and never while typing, with a panel open, in flight or on the bicycle', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors = await openCampus(page)
  const { keyboard } = page, start = await pose(page), y = start.camera[1]
  const still = async () => {
    const { top, low } = await height(page, 700)
    expect(top - low).toBeLessThan(0.002)
  }
  // Held down for two seconds: one jump.
  await keyboard.down('Space')
  const held = await height(page, 2200)
  await keyboard.up('Space')
  expect(held.ups).toBe(1)
  expect(held.top - y).toBeGreaterThan(0.15)
  expect((await pose(page)).camera).toEqual(start.camera)
  // Pressed again in the air: still one jump.
  await keyboard.press('Space')
  const twice = height(page, 1700)
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(120)
    await keyboard.press('Space')
  }
  expect((await twice).ups).toBe(1)
  await page.waitForTimeout(1500)
  await page.locator('#query').focus()
  await keyboard.type('a b')
  await still()
  await expect(page.locator('#query')).toHaveValue('a b')
  await keyboard.press('Escape')
  await page.locator('#options').click()
  await keyboard.press('Space')
  await still()
  await keyboard.press('Escape')
  // --- the bicycle
  await page.locator('#view').focus()
  await keyboard.press('b')
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'third')
  await expect(page.locator('#ride')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.hints')).toContainText('下车')
  const stood = (await pose(page)).camera
  await keyboard.down('w')
  await page.waitForFunction(([x, z]) => {
    const [a, , b] = window.recentFrames.at(-1)!.camera
    return Math.hypot(a - x, b - z) > 6
  }, [stood[0], stood[2]])
  await keyboard.press('Space')
  await still()
  await keyboard.up('w')
  await keyboard.down('s')
  await page.waitForTimeout(1700)
  await keyboard.up('s')
  await keyboard.press('b')
  await expect(page.locator('#ride')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.hints')).toContainText('跳跃')
  await page.waitForTimeout(600)
  await keyboard.press('Tab')
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'first')
  await keyboard.press('Space')
  expect((await height(page, 1500)).ups).toBe(1)
  // --- in flight Space climbs for as long as it is held
  await keyboard.press('v')
  const low = (await pose(page)).camera[1]
  await keyboard.down('Space')
  await page.waitForFunction((low) => window.recentFrames.at(-1)!.camera[1] > low + 3, low)
  await keyboard.up('Space')
  const high = (await pose(page)).camera[1]
  await still()
  expect((await pose(page)).camera[1]).toBeCloseTo(high, 5)
  expect(errors).toEqual([])
})

test.describe('Touch', () => {
  test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 2, viewport: { width: 390, height: 844 } })
  test('The jump button works beside the joystick and gives way to the bicycle', async ({ page }) => {
    const requests: string[] = []
    page.on('request', (r) => {
      if (r.url().endsWith('.glb')) requests.push(new URL(r.url()).pathname)
    })
    const errors = await openCampus(page)
    const y = (await pose(page)).camera[1]
    await expect(page.locator('#leap')).toBeInViewport()
    const middle = async (q: string) => {
      const box = (await page.locator(q).boundingBox())!
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }
    const pad = { ...(await middle('#joystick')), id: 1 }, thumb = { ...(await middle('#leap')), id: 2 }
    const cdp = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: (typeof pad)[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    await touch('touchStart', [pad])
    pad.y -= 40
    await touch('touchMove', [pad])
    await touch('touchStart', [pad, thumb])
    const jumped = await height(page, 1900)
    await touch('touchEnd', [])
    expect(jumped.ups).toBe(1)
    expect(jumped.top - y).toBeGreaterThan(0.15)
    await page.locator('#ride').tap()
    await expect(page.locator('#hud')).toHaveAttribute('data-view', 'third')
    await expect(page.locator('#leap')).toBeHidden()
    await expect.poll(() => requests.sort()).toEqual(['/assets/riders/bicycle.glb', '/assets/riders/phone/male-winter.glb'])
    await page.locator('#ride').tap()
    await expect(page.locator('#leap')).toBeVisible()
    expect(errors).toEqual([])
  })
})
