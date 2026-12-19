// Elevator music for the Space Needle ride, synthesized live with the Web Audio API: no files, no
// samples, an original loop. A soft bossa-ish comp on electric piano, a round bass, a vibraphone melody
// and a quiet shaker over a ii–V–I–vi turnaround. It only ever starts from a button press.

type Chord = { root: number; tones: number[] }

// MIDI numbers. Dm9 – G13 – Cmaj9 – A7(b9), then a variation.
const BARS: Chord[] = [
  { root: 38, tones: [53, 57, 60, 64] },
  { root: 43, tones: [53, 59, 64, 69] },
  { root: 36, tones: [52, 55, 59, 62] },
  { root: 45, tones: [55, 58, 61, 64] },
  { root: 38, tones: [53, 57, 60, 65] },
  { root: 43, tones: [53, 59, 62, 64] },
  { root: 36, tones: [52, 55, 59, 64] },
  { root: 43, tones: [53, 59, 62, 65] },
]
// One melody line (MIDI or null for rest), eight eighth-notes per bar.
const MELODY: (number | null)[][] = [
  [77, null, 76, 74, null, 72, null, null],
  [71, null, 72, 74, null, null, 76, null],
  [76, null, 74, 71, null, 72, null, null],
  [73, null, null, 76, null, 74, 73, null],
  [74, null, 77, 81, null, 79, null, 77],
  [76, null, null, 74, 71, null, 74, null],
  [72, null, 71, 72, null, 76, null, null],
  [74, null, 72, null, 71, null, 67, null],
]
// Bossa comping: which eighth-notes get a chord.
const COMP = [0, 3, 6]
const BPM = 100
const EIGHTH = 60 / BPM / 2

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

export class ElevatorMusic {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noise: AudioBuffer | null = null
  private timer = 0
  private next = 0
  private step = 0

  get playing() {
    return !!this.ctx
  }

  start() {
    if (this.ctx) return
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    const master = ctx.createGain()
    master.gain.value = 0
    master.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 1.2)
    // A little room: a short feedback delay.
    const delay = ctx.createDelay()
    delay.delayTime.value = EIGHTH * 3
    const fb = ctx.createGain()
    fb.gain.value = 0.22
    const wet = ctx.createGain()
    wet.gain.value = 0.25
    master.connect(ctx.destination)
    master.connect(delay)
    delay.connect(fb)
    fb.connect(delay)
    delay.connect(wet)
    wet.connect(ctx.destination)
    const len = ctx.sampleRate * 0.2
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    this.ctx = ctx
    this.master = master
    this.next = ctx.currentTime + 0.1
    this.step = 0
    this.timer = window.setInterval(() => this.schedule(), 25)
  }

  stop() {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    window.clearInterval(this.timer)
    this.master.gain.cancelScheduledValues(ctx.currentTime)
    this.master.gain.setValueAtTime(this.master.gain.value, ctx.currentTime)
    this.master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5)
    this.ctx = null
    this.master = null
    window.setTimeout(() => ctx.close(), 700)
  }

  private schedule() {
    const ctx = this.ctx
    if (!ctx) return
    while (this.next < ctx.currentTime + 0.15) {
      this.play(this.step, this.next)
      this.step = (this.step + 1) % (BARS.length * 8)
      this.next += EIGHTH * (this.step % 2 ? 1.08 : 0.92) // a lazy swing
    }
  }

  private play(step: number, at: number) {
    const bar = Math.floor(step / 8)
    const e = step % 8
    const chord = BARS[bar]
    if (COMP.includes(e)) for (const n of chord.tones) this.keys(hz(n), at, e === 0 ? 0.055 : 0.04)
    if (e === 0) this.bass(hz(chord.root), at, 0.9)
    if (e === 5) this.bass(hz(chord.root + 7), at, 0.6)
    const m = MELODY[bar][e]
    if (m !== null) this.vibes(hz(m), at)
    this.shaker(at, e % 2 ? 0.018 : 0.03)
  }

  private voice(type: OscillatorType, f: number, at: number, peak: number, decay: number, detune = 0) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = f
    o.detune.value = detune
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(peak, at + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay)
    o.connect(g)
    g.connect(this.master!)
    o.start(at)
    o.stop(at + decay + 0.05)
  }

  private keys(f: number, at: number, peak: number) {
    this.voice("sine", f, at, peak, 1.1, -4)
    this.voice("triangle", f, at, peak * 0.35, 0.5, 5)
  }

  private bass(f: number, at: number, len: number) {
    this.voice("triangle", f, at, 0.22, len)
    this.voice("sine", f / 2, at, 0.12, len)
  }

  private vibes(f: number, at: number) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    o.type = "sine"
    o.frequency.value = f
    const trem = ctx.createOscillator()
    trem.frequency.value = 5.5
    // Tremolo in its own gain stage (0.75–1.25), so it never outlives the note's envelope.
    const tremDepth = ctx.createGain()
    tremDepth.gain.value = 0.25
    const tremGain = ctx.createGain()
    tremGain.gain.value = 1
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(0.09, at + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, at + 1.4)
    trem.connect(tremDepth)
    tremDepth.connect(tremGain.gain)
    o.connect(tremGain)
    tremGain.connect(g)
    g.connect(this.master!)
    o.start(at)
    trem.start(at)
    o.stop(at + 1.5)
    trem.stop(at + 1.5)
  }

  private shaker(at: number, peak: number) {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const hp = ctx.createBiquadFilter()
    hp.type = "highpass"
    hp.frequency.value = 6000
    const g = ctx.createGain()
    g.gain.setValueAtTime(peak, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.06)
    src.connect(hp)
    hp.connect(g)
    g.connect(this.master!)
    src.start(at)
    src.stop(at + 0.08)
  }
}
