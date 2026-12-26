function noise(ctx: AudioContext, seconds: number, impulse = false) {
  const buffer = ctx.createBuffer(2, Math.round(ctx.sampleRate * seconds), ctx.sampleRate)
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel)
    for (let i = 0; i < samples.length; i++) {
      const envelope = impulse ? (1 - i / samples.length) ** 4 : 1
      samples[i] = (Math.random() * 2 - 1) * envelope
    }
  }
  return buffer
}

function createMix() {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)

  // Slowly move the cutoff so each pass through the wind loop sounds different.
  const wind = ctx.createBufferSource()
  wind.buffer = noise(ctx, 5)
  wind.loop = true
  const lowpass = ctx.createBiquadFilter()
  lowpass.frequency.value = 470
  const level = ctx.createGain()
  level.gain.value = 0.15
  wind.connect(lowpass).connect(level).connect(master)
  const gusts = ctx.createOscillator()
  gusts.frequency.value = 0.073
  const depth = ctx.createGain()
  depth.gain.value = 210
  gusts.connect(depth).connect(lowpass.frequency)
  gusts.start()
  wind.start()

  const reverb = ctx.createConvolver()
  reverb.buffer = noise(ctx, 2.4, true)
  const wet = ctx.createGain()
  wet.gain.value = 0.42
  reverb.connect(wet).connect(master)
  return { ctx, master, reverb }
}

type Mix = ReturnType<typeof createMix>
const notes = [523.25, 587.33, 659.25, 783.99, 880]
const partials = [
  [1, 0.026, 4],
  [2.01, 0.008, 2],
  [2.68, 0.003, 1],
] as const

function chime({ ctx, master, reverb }: Mix) {
  const frequency = notes[Math.floor(Math.random() * notes.length)]
  const now = ctx.currentTime
  for (const [ratio, amplitude, duration] of partials) {
    const tone = ctx.createOscillator()
    tone.frequency.value = frequency * ratio
    const envelope = ctx.createGain()
    envelope.gain.setValueAtTime(0, now)
    envelope.gain.linearRampToValueAtTime(amplitude, now + 0.04)
    envelope.gain.exponentialRampToValueAtTime(0.00001, now + duration)
    tone.connect(envelope)
    envelope.connect(master)
    envelope.connect(reverb)
    tone.start(now)
    tone.stop(now + duration)
  }
}

const levelKey = 'snow-aufe.ambient-percent.v1'
function readLevel() {
  try {
    const saved = localStorage.getItem(levelKey)
    if (saved !== null && /^(?:100|[1-9]?\d)$/.test(saved)) return Number(saved)
  } catch { /* Storage may be unavailable in embedded browsers. */ }
  return 40
}

export class Ambience {
  private percent = readLevel()
  private playing = false
  get level() { return this.percent }

  // This bus feeds only the wind, bells and their reverb. Voices have their own bus.
  setLevel(percent: number) {
    if (!Number.isFinite(percent)) return
    this.percent = Math.min(100, Math.max(0, Math.round(percent)))
    try { localStorage.setItem(levelKey, String(this.percent)) } catch { /* Keep the session setting. */ }
    if (this.playing && this.mix) {
      const { ctx, master } = this.mix
      master.gain.setTargetAtTime(this.percent / 100, ctx.currentTime, 0.025)
    }
  }

  private mix?: Mix
  private timer?: number
  private revision = 0

  async setEnabled(enabled: boolean): Promise<void> {
    const revision = ++this.revision
    this.playing = false
    clearTimeout(this.timer)
    if (!enabled && !this.mix) return
    const mix = (this.mix ??= createMix())
    const { ctx, master } = mix
    if (!enabled) {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.06)
      this.timer = window.setTimeout(() => void ctx.suspend(), 500)
      return
    }

    await ctx.resume()
    // A second tap or disposal may have superseded this gesture while resuming.
    if (revision !== this.revision) return
    this.playing = true
    master.gain.setTargetAtTime(this.percent / 100, ctx.currentTime, 0.2)
    const play = () => {
      chime(mix)
      this.timer = window.setTimeout(play, 5500 + Math.random() * 8000)
    }
    this.timer = window.setTimeout(play, 1200)
  }

  dispose(): void {
    this.revision++
    this.playing = false
    clearTimeout(this.timer)
    if (this.mix) void this.mix.ctx.close()
    this.mix = undefined
  }
}
