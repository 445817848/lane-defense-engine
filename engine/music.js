// The music engine: composes a looping tune from a few numbers in a pack. No sound here, only notes,
// so the same file runs in the page (sound.js plays the notes) and in node (tests, MIDI export).
//   compose({ seed, tempo, root, scale }) -> { tempo, beats, events: [{ t, d, n, v, voice, layer }] }
// t and d are in beats, n is a MIDI note number, v is loudness 0..1.
// layer 0 always plays; layer 1 (drums and a driving bass) is added when the fight is on.

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
}
// four-bar chord walks, as steps of the scale (0 = the home chord)
const WALKS = [[0, 5, 3, 4], [0, 3, 4, 0], [0, 6, 5, 6], [0, 4, 5, 3], [0, 2, 3, 4], [0, 5, 6, 4]]
const ARPS = [[0, 1, 2, 1, 0, 1, 2, 1], [0, 2, 1, 2, 0, 2, 1, 2], [0, 1, 2, 3, 2, 1, 0, 1], [0, 2, 3, 2, 1, 2, 0, 2]]

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function compose(spec) {
  const r = rng(spec.seed), scale = SCALES[spec.scale] || SCALES.dorian
  const note = (step, octave = 0) => spec.root + 12 * (octave + Math.floor(step / 7)) + scale[((step % 7) + 7) % 7]
  const pickOf = (list) => list[Math.floor(r() * list.length)]
  const A = pickOf(WALKS)
  let B = pickOf(WALKS); if (B === A) B = WALKS[(WALKS.indexOf(A) + 1) % WALKS.length]
  const chords = [...A, ...A, ...B, ...A]                    // 16 bars: A A B A
  const arp = pickOf(ARPS)
  const events = []
  const add = (t, d, n, v, voice, layer = 0) => events.push({ t, d, n, v, voice, layer })

  // a two-bar tune: which of the 16 half-beats sound, and how the line moves
  const motif = (start) => {
    const out = []
    let step = start
    for (let i = 0; i < 16; i++) {
      const strong = i % 4 === 0
      if (r() < (strong ? 0.9 : i % 2 === 0 ? 0.55 : 0.3)) { step += pickOf([-2, -1, -1, 0, 1, 1, 2]); step = Math.max(start - 4, Math.min(start + 6, step)); out.push({ i, step }) }
    }
    return out
  }
  const tuneA = motif(4), tuneB = motif(7)

  for (let bar = 0; bar < 16; bar++) {
    const c = chords[bar], t0 = bar * 4, tones = [c, c + 2, c + 4, c + 7]
    // bass: the chord's root on beats 1 and 3, a lift into the next bar
    add(t0, 1.5, note(c, -2), 0.8, 'bass'); add(t0 + 2, 1.5, note(c, -2), 0.7, 'bass')
    if (r() < 0.5) add(t0 + 3.5, 0.5, note(c + 4, -2), 0.6, 'bass')
    for (let i = 0; i < 8; i++) add(t0 + i * 0.5, 0.25, note(c, -2), 0.55, 'bass', 1)
    // accompaniment: the chord's notes one after another
    for (let i = 0; i < 8; i++) add(t0 + i * 0.5, 0.45, note(tones[arp[i]], 0), i % 4 === 0 ? 0.42 : 0.3, 'arp')
    // the tune: on strong beats it lands on a note of the chord
    const section = Math.floor(bar / 4), tune = section === 2 ? tuneB : tuneA
    const half = bar % 2
    for (let k = 0; k < tune.length; k++) {
      const m = tune[k]
      if (Math.floor(m.i / 8) !== half) continue
      let step = m.step
      if (m.i % 4 === 0) { const near = [c, c + 2, c + 4, c + 7, c + 9].reduce((a, b) => (Math.abs(b - step) < Math.abs(a - step) ? b : a)); step = near }
      if (bar % 4 === 3 && m.i >= 12) step = section === 3 ? 7 : c + 4       // phrase endings; the very last one comes home
      const nextI = tune[k + 1] && Math.floor(tune[k + 1].i / 8) === half ? tune[k + 1].i : (half + 1) * 8
      add(t0 + (m.i % 8) * 0.5, Math.min(2, (nextI - m.i) * 0.5) * 0.92, note(step, 1), 0.62, 'lead')
    }
    // drums, only when the fight is on
    for (let b = 0; b < 4; b++) {
      add(t0 + b, 0.2, 36, b % 2 === 0 ? 0.9 : 0.5, b % 2 === 0 ? 'kick' : 'snare', 1)
      add(t0 + b + 0.5, 0.1, 42, 0.35, 'hat', 1)
    }
  }
  events.sort((a, b) => a.t - b.t)
  return { tempo: spec.tempo, beats: 64, events }
}

// A standard MIDI file (format 0) of one pass through the tune, both layers.
export function toMidi(song) {
  const TPQ = 480, CH = { bass: [0, 33], arp: [1, 46], lead: [2, 73] }, DRUM = { kick: 36, snare: 38, hat: 42 }
  const msgs = []
  for (const [, [ch, prog]] of Object.entries(CH)) msgs.push([0, 0, [0xc0 | ch, prog]])
  for (const e of song.events) {
    const drum = DRUM[e.voice], ch = drum ? 9 : CH[e.voice][0], n = drum || e.n, v = Math.max(1, Math.min(127, Math.round(e.v * 127)))
    msgs.push([Math.round(e.t * TPQ), 2, [0x90 | ch, n, v]]); msgs.push([Math.round((e.t + e.d) * TPQ), 1, [0x80 | ch, n, 0]])
  }
  msgs.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const varlen = (v) => { const out = [v & 0x7f]; while ((v >>= 7)) out.unshift((v & 0x7f) | 0x80); return out }
  const us = Math.round(60000000 / song.tempo)
  const track = [0, 0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255]
  let at = 0
  for (const [tick, , bytes] of msgs) { track.push(...varlen(tick - at), ...bytes); at = tick }
  track.push(...varlen(Math.round(song.beats * TPQ) - at), 0xff, 0x2f, 0)
  const u32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]
  return new Uint8Array([0x4d, 0x54, 0x68, 0x64, ...u32(6), 0, 0, 0, 1, TPQ >> 8, TPQ & 255, 0x4d, 0x54, 0x72, 0x6b, ...u32(track.length), ...track])
}
