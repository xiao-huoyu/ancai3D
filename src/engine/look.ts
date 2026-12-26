// Spread each angular delta over 25 ms, with a 12.5 ms moving average
// to soften the start and stop. At 300 Hz four frames cover only 13 ms.
const duration = 0.0375

// Integral of a trapezoidal speed curve. Equal inputs 25 ms apart
// overlap on the ramps and give constant speed, even across uneven frames.
function fraction(t: number) {
  if (t >= 1) return 1
  if (t < 1 / 3) return 2.25 * t * t
  if (t < 2 / 3) return 1.5 * t - 0.25
  return 1 - 2.25 * (1 - t) ** 2
}

export class LookSmoother {
  private pendingX = 0
  private pendingY = 0
  private active: { dx: number; dy: number; progress: number; catchUp: boolean }[] = []
  private cadence = 0
  private recovering = 0
  private samples = 0
  frameStep = 0
  x = 0
  y = 0

  get pending() {
    return !!(this.pendingX || this.pendingY || this.active.length)
  }

  add(dx: number, dy: number) {
    this.pendingX += dx
    this.pendingY += dy
  }

  reset() {
    this.pendingX = this.pendingY = this.x = this.y = 0
    this.active.length = this.cadence = this.recovering = this.samples = this.frameStep = 0
  }

  update(dt: number) {
    this.x = this.y = 0
    this.frameStep = 0
    if (dt <= 0) return
    // A delayed frame can contain previously queued input plus a burst of new
    // pointer events. Advancing both by the entire pause creates a jump. Use
    // recent display cadence for that single step and space the burst over a
    // few displayed frames. Keep every input delta, including reversals.
    const cadence = this.cadence || (dt > .04 ? 1/60 : dt)
    const gap = dt > Math.max(.011, cadence * 1.64)
    this.cadence = cadence + .19 * (Math.min(dt, cadence*1.85) - cadence)
    // Adjacent short/long pairs (e.g. 7 + 24 ms) otherwise drain almost
    // nothing, then almost everything. Estimate cadence even when idle.
    const step = ++this.samples > 16 ? this.cadence : dt
    this.frameStep = gap ? Math.min(cadence * 1.08, .024) : step
    if (gap && dt > .036) this.recovering = 2
    else if (this.recovering) this.recovering--
    if (this.pendingX || this.pendingY) {
      this.active.push({
        dx: this.pendingX, dy: this.pendingY, progress: 0,
        catchUp: !!this.recovering && Math.max(Math.abs(this.pendingX), Math.abs(this.pendingY)) > .058,
      })
      this.pendingX = this.pendingY = 0
    }
    let keep = 0
    for (const delta of this.active) {
      const before = delta.progress
      // At low refresh rates leave half for the next frame in case the
      // browser batches two frames of input. Older deltas can finish now.
      const portion = this.frameStep / duration
      const advance = delta.catchUp ? Math.min(.26, portion * .76) : portion
      delta.progress = before === 0 ? Math.min(0.5, advance) : before + advance
      const weight = fraction(delta.progress) - fraction(before)
      this.x += delta.dx * weight
      this.y += delta.dy * weight
      if (delta.progress < 1) this.active[keep++] = delta
    }
    this.active.length = keep
  }
}
