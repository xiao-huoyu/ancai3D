import * as THREE from 'three'
import { places } from './data/campus'
import { anglesOf } from './data/exteriors'
import { lakePhotoPose, surfaceY } from './data/minghu'
import { weather } from './data/scenery'
import { bindControls } from './engine/controls'
import { startCampusLoop } from './engine/frame-loop'
import { Guide } from './engine/guide'
import { JumpWalk } from './engine/jump-walk'
import { createRenderer, disposeScene, fitView, isLow, mobileAssets, type Quality } from './engine/renderer'
import { RideWalk } from './engine/ride-walk'
import { createHud } from './ui/hud'
import { RiderAvatar } from './world/rider-avatar'
import { treadY } from './world/treads'
import { createWeatherCampus } from './world/weather'
import { Snowfall } from './world/snowfall'
import './ui/responsive.css'

const canvas = document.querySelector<HTMLCanvasElement>('#view')!
const hudRoot = document.querySelector<HTMLElement>('#hud')!
const warning = document.querySelector<HTMLElement>('#graphics-notice')!

function mount(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene()
  let quality: Quality = 'auto',
    low = isLow(quality),
    amount = weather.snowPercent
  const campus = createWeatherCampus(scene, low, renderer)
  const guide = new Guide(campus.canWalk)
  const { walker, camera } = guide
  // Steps that people can make. In first person the walker stays at 4 and 8 m/s.
  walker.pace = [1.5, 4]
  const snow = new Snowfall()
  scene.add(snow.group)
  const avatar = new RiderAvatar(
    scene,
    () => {
      ride.wanted = false
      guide.setMode('first')
      hud.notify('角色加载失败，已切回第一人称')
    },
    campus.receiveSun,
    (what) => hud.loading(what),
  )
  // Both wrap the walker. The jump goes on the outside, and stays shut on the bicycle.
  const ride = new RideWalk(walker, campus.canWalk, surfaceY, () => hud.notify('这里太窄，请到开阔的地方再骑车'))
  const jump = new JumpWalk(walker, campus.canWalk, surfaceY)
  avatar.heightAt = surfaceY
  avatar.treadAt = treadY
  avatar.ride = ride.input
  avatar.hop = jump.hop
  const hud = createHud(hudRoot, guide, {
    suspend() {
      controls.suspend()
    },
    cancelLook() {
      controls.cancelLook()
    },
    quality(value) {
      quality = value
      resize()
    },
    snow(value) {
      amount = value
      campus.cover(amount > 0, low, walker.position)
      snow.setAmount(amount, low)
    },
    avatar(id) {
      avatar.outfit = id
    },
    get riding() {
      return ride.wanted
    },
    ride(on) {
      ride.wanted = on && ride.fitting
      return ride.wanted === on
    },
  })
  const controls = bindControls(guide, canvas, hud, () => jump.press())
  const events = new AbortController()
  const { signal } = events
  function resize() {
    low = isLow(quality)
    canvas.dataset.quality = low ? 'low' : 'high'
    fitView(renderer, camera, low)
    guide.resized()
    snow.setAmount(amount, low)
  }
  resize()
  window.addEventListener('resize', resize, { signal })
  // Existing hashes open the exterior. Append /walk for a direct ground arrival.
  function openExterior() {
    const match = /^#([a-z0-9_]+)(?:\/([1-4]|walk|photo))?$/.exec(location.hash)
    if (!match) return
    const p = places.find((p) => p.id === match[1])
    const pose = match[2] === 'photo' ? lakePhotoPose(match[1]) : undefined
    if (match[2] === 'photo' && !pose) return
    if (!p || (!pose && match[2] && match[2] !== 'walk' && Number(match[2]) > anglesOf(p).length)) return
    hud.clearResetNotice()
    controls.suspend()
    if (pose || match[2] === 'walk') guide.go(p, false, pose)
    else guide.inspect(p, Number(match[2] ?? '1') - 1)
  }
  openExterior()
  window.addEventListener('hashchange', openExterior, { signal })
  const loop = startCampusLoop({
    signal,
    mobile: mobileAssets(),
    active: () => controls.active || guide.animating || jump.hop.stage !== 'ready' || avatar.busy,
    lively: () => amount > 0,
    release() {
      controls.suspend()
    },
    navigate(dt) {
      controls.update(dt)
      guide.update(dt)
      if (guide.bird || guide.flying) {
        jump.hop.cancel()
        ride.halt()
      }
      avatar.riding = ride.wanted || ride.riding
      ride.ready = avatar.mounted
    },
    draw(dt, elapsed) {
      avatar.update(
        dt,
        walker.position,
        walker.bodyYaw,
        walker.speed,
        guide.mode === 'third' && walker.showBody && camera.position.distanceTo(walker.position) > 1.76,
      )
      campus.update(camera, low, guide.bird && !guide.inspecting, avatar.caster, elapsed)
      hud.update()
      snow.update(elapsed, canvas.height, campus.lampMap)
      renderer.render(scene, camera)
    },
  })
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      loop.context(false)
      warning.querySelector('p')!.textContent = '图形连接中断，正在恢复场景…'
      warning.hidden = false
    },
    { signal },
  )
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      campus.invalidate()
      warning.hidden = true
      resize()
      loop.context(true)
    },
    { signal },
  )
  return () => {
    events.abort()
    controls.dispose()
    hud.dispose()
    avatar.dispose()
    campus.dispose()
    disposeScene(scene)
    renderer.dispose()
  }
}
warning.querySelector('button')!.onclick = () => window.location.reload()
const renderer = createRenderer(canvas)
if (renderer) {
  const dispose = mount(renderer)
  if (import.meta.hot) import.meta.hot.dispose(dispose)
} else warning.hidden = false
