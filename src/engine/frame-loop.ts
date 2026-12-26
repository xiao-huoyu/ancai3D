// Carry the fractional deadline across refresh ticks (e.g. 2/3 ticks at
// 144 Hz). Reset after a missed slot instead of drawing a burst to catch up.
export class FramePacer {
  private last = -Infinity
  private due = -Infinity
  private rate = 0

  take(now: number, hz: number) {
    const period = 1000 / hz
    // Jitter of +/-1 ms at the ends of a slot must not drop a 60 Hz
    // display to half rate. Do not subtract this allowance from the period.
    const tolerance = 2
    if (this.rate !== hz) {
      // A first gesture can arrive almost a full idle slot after the previous
      // draw. Start the new rhythm here, without inheriting expired deadlines.
      if (now + tolerance < this.last + period) return false
      this.rate = hz
      this.due = now
    }
    if (now + tolerance < this.due || now + .5 < this.last + period / 2) return false
    this.last = now
    this.due += period
    // A late tick straddling the next deadline gets half a slot of phase
    // headroom. A longer stall discards the entire backlog.
    if (this.due <= now - period / 2) this.due = now + period
    else if (this.due <= now + tolerance) this.due = now + period / 2
    return true
  }
}

interface CampusLoop {
  signal: AbortSignal
  mobile: boolean
  active(): boolean
  lively(): boolean
  navigate(dt: number): void
  draw(dt: number, elapsed: number): void
  release(): void
}

// Own exactly one request, including across bfcache and WebGL recovery.
// An inactive desktop skips the entire scene, HUD, lighting and render path.
// Mobile keeps its native refresh policy. Neither path modifies render quality.
export function startCampusLoop(loop: CampusLoop) {
  const { signal, mobile } = loop
  let request: number | undefined
  let contextReady = true, onPage = true
  let pacer = new FramePacer()
  let tick: number | undefined, drawn: number | undefined
  let until = -Infinity, elapsed = 0

  function wake() {
    until = performance.now() + 500
  }
  if (!mobile) {
    const options = { signal, capture: true, passive: true }
    for (const type of ['keydown', 'keyup', 'wheel', 'pointerdown', 'pointerup', 'pointercancel',
      'click', 'input', 'hashchange', 'resize', 'pointerlockchange']) {
      window.addEventListener(type, wake, options)
    }
    window.addEventListener('pointermove', e => {
      if (e.buttons || document.pointerLockElement) wake()
    }, options)
    document.addEventListener('mousemove', () => {
      if (document.pointerLockElement) wake()
    }, options)
  }

  function visible() {
    return contextReady && onPage && !document.hidden && !signal.aborted
  }
  function frame(now: number) {
    request = undefined
    if (!visible()) return
    const moving = mobile || loop.active() || now < until
    const draw = mobile || pacer.take(now, moving ? 60 : loop.lively() ? 30 : 20)
    const inputStep = Math.max(0, now - (tick ?? now))
    tick = now

    // Keep sampling held keys, inertia and pointer deltas at the browser's
    // cadence during activity. Don't charge a newly pressed key for idle time.
    if (moving || draw) loop.navigate(Math.min(80, inputStep) / 1000)
    if (draw) {
      const gap = Math.max(0, now - (drawn ?? now))
      drawn = now
      elapsed += gap / 1000
      loop.draw(Math.min(80, gap) / 1000, elapsed)
    }
    if (visible() && request === undefined) request = requestAnimationFrame(frame)
  }
  function sync() {
    if (!visible()) {
      if (request !== undefined) cancelAnimationFrame(request)
      request = tick = drawn = undefined
      until = -Infinity
      loop.release()
    } else if (request === undefined) {
      pacer = new FramePacer()
      request = requestAnimationFrame(frame)
    }
  }
  document.addEventListener('visibilitychange', sync, { signal })
  window.addEventListener('pagehide', () => { onPage = false; sync() }, { signal })
  window.addEventListener('pageshow', () => { onPage = true; sync() }, { signal })
  signal.addEventListener('abort', sync, { once: true })
  sync()
  return {
    context(ready: boolean) {
      contextReady = ready
      sync()
    },
  }
}
