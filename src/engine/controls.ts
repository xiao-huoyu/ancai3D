import type { Guide } from './guide'
import { LookSmoother } from './look'

interface ControlSurface {
  joystick: HTMLElement
  rise: HTMLElement
  sink: HTMLElement
  leap: HTMLElement
  isOpen(): boolean
  lockChanged(locked: boolean): void
  notify(text: string): void
  pick(x: number, y: number): void
}

export function bindControls(guide: Guide, canvas: HTMLCanvasElement, surface: ControlSurface, jump?: () => void) {
  const events = new AbortController()
  const { signal } = events
  const walker = guide.walker
  const pad = surface.joystick
  const knob = pad.firstElementChild as HTMLElement
  let thumb: number | undefined
  const liftPointers = new Map<'rise' | 'sink', number>()
  const pointers = new Map<number, { x: number; y: number; distance: number }>()
  let edgeX = 0,
    edgeY = 0,
    locking = false

  // Continue a deliberate drag at any screen edge, even without Pointer Lock.
  function edgeRate(value: number, size: number) {
    const margin = Math.min(36, size * 0.075)
    const depth = 1 - Math.min(value, size - value) / margin
    if (depth <= 0) return 0
    return Math.sign(value - size / 2) * Math.min(1, depth) ** 2 * 2.25
  }
  function stopEdge() {
    edgeX = edgeY = 0
  }
  const look = new LookSmoother()
  function cancelLook() {
    look.reset()
    stopEdge()
  }
  let lookMode = guide.mode
  function syncMode() {
    if (lookMode === guide.mode) return
    cancelLook()
    lookMode = guide.mode
  }
  function queueLook(dx: number, dy: number) {
    syncMode()
    look.add(dx, dy)
  }
  function update(dt: number) {
    syncMode()
    look.update(dt)
    const x = look.x + edgeX * look.frameStep
    const y = look.y + edgeY * look.frameStep
    if (x || y) guide.turn(x, y)
  }
  const span = () => {
    const [a, b] = pointers.values()
    return Math.max(2, Math.hypot(b.x - a.x, b.y - a.y))
  }

  function clearPad() {
    thumb = undefined
    walker.stick.set(0, 0)
    knob.style.transform = ''
  }
  function release() {
    pointers.clear()
    liftPointers.clear()
    cancelLook()
    walker.stop()
    clearPad()
  }
  function suspend() {
    release()
    if (document.pointerLockElement === canvas) document.exitPointerLock()
  }
  async function lock() {
    if (surface.isOpen() || guide.bird || guide.moving || locking || document.pointerLockElement) return
    locking = true
    guide.stopTour()
    canvas.focus({ preventScroll: true })
    try {
      if (!canvas.requestPointerLock) throw Error()
      await canvas.requestPointerLock()
    } catch {
      surface.notify('可按住左键拖到屏幕边缘，持续环视')
    } finally {
      locking = false
    }
  }
  document.addEventListener(
    'pointerlockchange',
    () => {
      const locked = document.pointerLockElement === canvas
      if (locked) {
        pointers.clear()
        cancelLook()
        if (surface.isOpen() || guide.bird || document.hidden) return suspend()
      } else release()
      surface.lockChanged(locked)
    },
    { signal },
  )
  document.addEventListener(
    'mousemove',
    (e) => {
      if (document.pointerLockElement === canvas && !surface.isOpen())
        queueLook(e.movementX * 0.00175, -e.movementY * 0.00175)
    },
    { signal },
  )
  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      // A second click can arrive while Chrome is still acquiring pointer lock.
      if (locking || document.pointerLockElement || surface.isOpen() || guide.moving) return
      if (!guide.bird && (pointers.size || e.button !== 0)) return
      guide.stopTour()
      stopEdge()
      canvas.focus({ preventScroll: true })
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, distance: 0 })
    },
    { signal },
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const p = pointers.get(e.pointerId)
      if (!p) return
      stopEdge()
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y
      const before = pointers.size > 1 ? span() : 0
      p.distance += Math.hypot(dx, dy)
      p.x = e.clientX
      p.y = e.clientY
      if (before) {
        look.reset()
        guide.zoom(span() / before)
        guide.pan(-dx * 0.88, -dy * 0.88)
        for (const point of pointers.values()) point.distance = 10
        return
      }
      if (guide.bird && (e.buttons === 2 || e.shiftKey)) return guide.pan(-dx * 1.65, -dy * 1.65)
      // Drag the campus to orbit in the aerial view. At eye level look towards the swipe.
      const direction = guide.bird ? -1 : 1
      const scale = (e.pointerType === 'mouse' ? 0.0035 : 0.0054) * direction
      queueLook(dx * scale, -dy * scale)
      if (p.distance > 5) {
        edgeX = direction * edgeRate(p.x, innerWidth)
        edgeY = -direction * edgeRate(p.y, innerHeight)
      }
    },
    { signal },
  )
  canvas.addEventListener(
    'pointerup',
    (e) => {
      const p = pointers.get(e.pointerId)
      stopEdge()
      pointers.delete(e.pointerId)
      if (!p || p.distance >= 5 || e.button !== 0) return
      if (guide.bird) surface.pick(p.x, p.y)
      else if (e.pointerType === 'mouse') void lock()
    },
    { signal },
  )
  function cancel(e: PointerEvent) {
    if (pointers.delete(e.pointerId)) {
      stopEdge()
      look.reset()
    }
  }
  canvas.addEventListener('pointercancel', cancel, { signal })
  canvas.addEventListener('lostpointercapture', cancel, { signal })
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (guide.bird) {
        e.preventDefault()
        guide.zoom(Math.exp(-Math.max(-170, Math.min(170, e.deltaY)) * 0.0028))
      }
    },
    { passive: false, signal },
  )
  function movePad(e: PointerEvent) {
    if (thumb !== e.pointerId) return
    const { left, top, width } = pad.getBoundingClientRect()
    const r = width * 0.31
    const v = walker.stick
      .set(e.clientX - left - width / 2, e.clientY - top - width / 2)
      .divideScalar(r)
      .clampLength(0, 1)
    knob.style.transform = 'translate(' + v.x * r + 'px,' + v.y * r + 'px)'
  }
  pad.addEventListener(
    'pointerdown',
    (e) => {
      if (thumb !== undefined || guide.moving) return
      guide.stopTour()
      thumb = e.pointerId
      pad.setPointerCapture(thumb)
      movePad(e)
    },
    { signal },
  )
  pad.addEventListener('pointermove', movePad, { signal })
  pad.addEventListener('lostpointercapture', clearPad, { signal })

  for (const action of ['rise', 'sink'] as const) {
    const button = surface[action]
    button.addEventListener(
      'pointerdown',
      (e) => {
        if (!guide.flying || guide.moving || liftPointers.has(action) || e.button !== 0) return
        liftPointers.set(action, e.pointerId)
        button.setPointerCapture(e.pointerId)
        walker.keys.add(action)
      },
      { signal },
    )
    function end(e: PointerEvent) {
      if (liftPointers.get(action) !== e.pointerId) return
      liftPointers.delete(action)
      walker.keys.delete(action)
    }
    button.addEventListener('pointerup', end, { signal })
    button.addEventListener('pointercancel', end, { signal })
    button.addEventListener('lostpointercapture', end, { signal })
  }

  function leap() {
    if (guide.bird || guide.flying || guide.moving) return
    guide.stopTour()
    jump?.()
  }
  // Under the thumb a jump starts at once. A click without a pointer comes from the keyboard or a screen reader.
  surface.leap.addEventListener('pointerdown', (e) => e.button === 0 && leap(), { signal })
  surface.leap.addEventListener('click', (e) => e.detail || leap(), { signal })

  const keys = new Set([
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'ArrowUp',
    'ArrowLeft',
    'ArrowRight',
    'ArrowDown',
    'ShiftLeft',
    'ShiftRight',
  ])
  const flightKeys = new Set(['Space', 'ControlLeft', 'ControlRight'])
  const interactive = (target: EventTarget | null) =>
    target instanceof Element &&
    (target.closest('button, a[href], input, textarea, select, [role="button"], [role="slider"]') ||
      (target instanceof HTMLElement && target.isContentEditable))
  document.addEventListener('focusin', (e) => {
    if (guide.flying && interactive(e.target)) {
      for (const code of flightKeys) walker.keys.delete(code)
    }
  }, { signal })
  window.addEventListener(
    'keydown',
    (e) => {
      if (document.hidden || (e.repeat && !walker.keys.has(e.code))) return
      if (surface.isOpen() || e.isComposing || e.metaKey || e.altKey || e.target instanceof HTMLInputElement)
        return
      if (guide.flying && !guide.moving && !document.hidden && !interactive(e.target)) {
        if (flightKeys.has(e.code)) {
          if (e.code === 'Space') e.preventDefault()
          // A repeat after blur or a mode switch must not restart movement.
          if (!e.repeat) walker.keys.add(e.code)
          return
        }
        if (e.ctrlKey) {
          const descending = walker.keys.has('ControlLeft') || walker.keys.has('ControlRight')
          if (descending && keys.has(e.code)) {
            if (!e.code.startsWith('Shift')) e.preventDefault()
            walker.keys.add(e.code)
          } else if (!walker.keys.has(e.code)) {
            // Let unrelated browser shortcuts through without continuing to descend.
            walker.keys.delete('ControlLeft')
            walker.keys.delete('ControlRight')
          }
          return
        }
      }
      if (e.ctrlKey) return
      if (e.code === 'Space') {
        // One press, one jump: a held key repeats and has already returned above. A button in focus keeps its Space.
        if (guide.bird || interactive(e.target)) return
        e.preventDefault()
        return leap()
      }
      if (e.code === 'KeyL' && !e.repeat) void lock()
      if (e.code === 'Escape') suspend()
      if (['KeyF', 'Tab', 'KeyV', 'KeyR'].includes(e.code)) look.reset()
      if (guide.flying && (e.code === 'KeyE' || e.code === 'KeyQ')) {
        walker.keys.add(e.code)
        return
      }
      if (!keys.has(e.code)) return
      guide.stopTour()
      if (e.code.startsWith('Arrow')) e.preventDefault()
      walker.keys.add(e.code)
    },
    { signal },
  )
  window.addEventListener('keyup', (e) => walker.keys.delete(e.code), { signal })
  window.addEventListener('blur', suspend, { signal })
  window.addEventListener('resize', release, { signal })
  return {
    get active() {
      return !!(pointers.size || thumb !== undefined || walker.keys.size || look.pending || walker.speed > .01)
    },
    update,
    release,
    cancelLook,
    suspend,
    dispose() {
      events.abort()
      suspend()
    },
  }
}
