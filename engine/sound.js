// Turns the notes from music.js into sound with the browser's Web Audio, and makes the few sound
// effects. No sound files anywhere: every sound is made here from oscillators and noise.
import { compose } from './music.js'

const hz = (n) => 440 * 2 ** ((n - 69) / 12)
let noiseBuf = null
function noise(ctx) {
  if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const d = noiseBuf.getChannelData(0)
  let a = 12345
  for (let i = 0; i < d.length; i++) { a = (a * 1664525 + 1013904223) >>> 0; d[i] = a / 2147483648 - 1 }
  return noiseBuf
}
function env(ctx, out, t, d, peak, attack = 0.01, release = 0.08) {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack)
  g.gain.setValueAtTime(peak, t + Math.max(attack, d - release)); g.gain.linearRampToValueAtTime(0, t + d + 0.02)
  g.connect(out)
  return g
}
function tone(ctx, out, type, f, t, d, peak, attack, release, cutoff) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t)
  let dest = env(ctx, out, t, d, peak, attack, release)
  if (cutoff) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cutoff; lp.connect(dest); dest = lp }
  o.connect(dest); o.start(t); o.stop(t + d + 0.05)
  return o
}
// one note of the tune, at time t (seconds), lasting d seconds
export function playNote(ctx, out, e, t, d) {
  if (e.voice === 'lead') {
    const o = tone(ctx, out, 'triangle', hz(e.n), t, d, e.v * 0.5, 0.02, 0.1)
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.5; lg.gain.value = 3; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + d + 0.05)
    tone(ctx, out, 'sine', hz(e.n) * 2, t, d, e.v * 0.12, 0.02, 0.1)
  } else if (e.voice === 'arp') tone(ctx, out, 'triangle', hz(e.n), t, Math.max(0.12, d), e.v * 0.34, 0.005, d * 0.8)
  else if (e.voice === 'bass') tone(ctx, out, 'sawtooth', hz(e.n), t, d, e.v * 0.4, 0.01, 0.06, 420)
  else if (e.voice === 'kick') { const o = tone(ctx, out, 'sine', 150, t, 0.16, e.v * 0.9, 0.002, 0.12); o.frequency.exponentialRampToValueAtTime(45, t + 0.12) }
  else {
    const src = ctx.createBufferSource(); src.buffer = noise(ctx)
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = e.voice === 'hat' ? 7000 : 1800
    const len = e.voice === 'hat' ? 0.04 : 0.12
    src.connect(f); f.connect(env(ctx, out, t, len, e.v * (e.voice === 'hat' ? 0.25 : 0.5), 0.001, len * 0.8)); src.start(t, 0, len + 0.05)
  }
}

// Renders the tune with no speakers and reports how loud it is; a test uses it to prove there is sound.
export async function renderLoudness(spec, seconds = 6, tense = true) {
  const song = compose(spec), spb = 60 / song.tempo
  const ctx = new OfflineAudioContext(1, Math.round(44100 * seconds), 44100)
  let notes = 0
  for (const e of song.events) { if (e.t * spb >= seconds - 0.5 || (e.layer === 1 && !tense)) continue; playNote(ctx, ctx.destination, e, e.t * spb, e.d * spb); notes++ }
  const d = (await ctx.startRendering()).getChannelData(0)
  let sum = 0, peak = 0
  for (let i = 0; i < d.length; i++) { sum += d[i] * d[i]; peak = Math.max(peak, Math.abs(d[i])) }
  return { notes, rms: +Math.sqrt(sum / d.length).toFixed(4), peak: +peak.toFixed(3) }
}

// The player. Browsers allow sound only after a click or key press, so start() is called from one.
export function makePlayer() {
  let ctx = null, master = null, song = null, spec = null, timer = null, pos = 0, next = 0, tense = false, on = true, volume = 0.5
  const schedule = () => {
    if (!ctx || !song) return
    const spb = 60 / song.tempo, until = ctx.currentTime + 0.35
    while (next < until) {
      const loopStart = next
      const beat = pos                                   // schedule everything in the half-beat starting at `beat`
      for (const e of song.events) if (e.t >= beat && e.t < beat + 0.5 && (e.layer === 0 || tense)) playNote(ctx, master, e, loopStart + (e.t - beat) * spb, e.d * spb)
      pos += 0.5; next += 0.5 * spb
      if (pos >= song.beats) pos = 0
    }
  }
  const blip = (type, f0, f1, d, peak, delay = 0) => {
    if (!ctx || !on) return
    const t = ctx.currentTime + delay, o = tone(ctx, master, type, f0, t, d, peak, 0.004, d * 0.7)
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d)
  }
  return {
    get started() { return !!ctx }, get on() { return on }, get playing() { return !!ctx && ctx.state === 'running' && on && !!song },
    get spec() { return spec },
    start() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return }
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      master = ctx.createGain(); master.gain.value = on ? volume : 0
      const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination)
      next = ctx.currentTime + 0.1
      timer = setInterval(schedule, 100)
    },
    setTune(s) { if (spec && JSON.stringify(s) === JSON.stringify(spec)) return; spec = s; song = compose(s); pos = 0; if (ctx) next = ctx.currentTime + 0.15 },
    setTense(v) { tense = !!v },
    setOn(v) { on = !!v; if (master) master.gain.setTargetAtTime(on ? volume : 0, ctx.currentTime, 0.05) },
    sfx(name) {
      if (name === 'coin') { blip('triangle', 880, 0, 0.07, 0.35); blip('triangle', 1320, 0, 0.12, 0.35, 0.07) }
      else if (name === 'place') blip('sine', 220, 150, 0.1, 0.5)
      else if (name === 'no') blip('square', 140, 110, 0.12, 0.2)
      else if (name === 'boom') blip('sawtooth', 120, 35, 0.4, 0.6)
      else if (name === 'won') [523, 659, 784, 1047].forEach((f, i) => blip('triangle', f, 0, 0.22, 0.45, i * 0.14))
      else if (name === 'lost') [392, 330, 262, 196].forEach((f, i) => blip('sawtooth', f, 0, 0.3, 0.3, i * 0.2))
    },
  }
}
