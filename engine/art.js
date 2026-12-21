// The painter. It holds NO figure art: every unit picture comes from a loadable file (a kit's or an
// art pack's drawing code, recorded as a display list and replayed here, or a picture sheet). The one
// unit picture built in is token(): a plain disc or box with a letter, for a unit nothing loadable draws.
// What is drawn here by code: display-list replay, the token, contact shadows, health bars, the
// currency, shots, effects (dust, speed streaks, a flying bee, speech, numbers) and banners.
// Each unit is drawn in its own small frame: feet at (0, 0), up is negative y, defenders face right.
let g = null
export const use = (ctx) => { g = ctx }
export const ctx = () => g
export let INK = '#3a2719'

// ---- colour
const rgbMemo = new Map(), mixMemo = new Map()
export function rgb(hex) {
  let v = rgbMemo.get(hex)
  if (!v) {
    let h = String(hex).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&')
    v = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0); rgbMemo.set(hex, v)
  }
  return v
}
const h2 = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
export function mix(a, b, t) {
  const key = a + b + (t = Math.round(t * 40) / 40)
  let v = mixMemo.get(key)
  if (!v) { const A = rgb(a), B = rgb(b); v = '#' + h2(A[0] + (B[0] - A[0]) * t) + h2(A[1] + (B[1] - A[1]) * t) + h2(A[2] + (B[2] - A[2]) * t); mixMemo.set(key, v) }
  return v
}
// ---- the active style sheet (artpack.js: resolveStyle). Every colour, weight and proportion below
// comes from it, so changing the style alone re-skins every figure, prop and effect.
let P = { ink: '#3a2719', skin: '#f6d3a8', skin_foe: '#d6a47a', legs: '#6a5038', legs_foe: '#4a3a34', metal: '#b9bfcc', wood: '#9a6b3c', straw: '#e9cd72', accent: '#f2c63c', shadow: '#2b1a38', light: '#fff2c2', paper: '#fbf1d6' }
let OW = 1, HEAD = 1, BUILD = 1, SHADE = 1, WASH = '#ffffff', WASH_A = 0, COIN = { kind: 'coin', colour: '#f5c93a', mark: '' }, FX = { spark: '#fff3b0', dust: '#f3ead6', blast: '#ff7a2a', number: '#ffffff' }
export const FONTS = { serif: 'Georgia, "Palatino Linotype", "Book Antiqua", "Times New Roman", serif', sans: '"Trebuchet MS", "Segoe UI", "DejaVu Sans", Verdana, sans-serif', slab: 'Rockwell, "Roboto Slab", "DejaVu Serif", "Courier New", serif', script: '"Segoe Print", "Comic Sans MS", "URW Chancery L", cursive', mono: 'ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace' }
export let FONT = FONTS.serif
export function setStyle(st) {
  P = { ...st.palette }; INK = P.ink
  OW = st.outline / 2.2; HEAD = st.head; BUILD = st.build; SHADE = st.shading === 'flat' ? 0.3 : st.shading === 'bold' ? 1.4 : 1
  WASH = st.wash.colour; WASH_A = st.wash.amount; COIN = { ...st.coin }; FX = { ...st.effects }; FONT = FONTS[st.font] || FONTS.serif
  WOOD = P.wood; WOOD_D = mix(P.wood, P.shadow, 0.34); IRON = P.metal; IRON_D = mix(P.metal, P.shadow, 0.36); STRAW = P.straw; GOLD = P.accent
}
export const fx = () => FX
const ow = (w) => Math.max(0.01, w * (0.3 + 0.7 * OW))          // an ink line drawn by hand, in the style's weight
export const dark = (hex, t = 0.3) => mix(hex, P.shadow, Math.min(1, t * SHADE))      // shadows lean to the style's shadow tint
export const lite = (hex, t = 0.3) => mix(hex, P.light, Math.min(1, t * SHADE))       // lights lean to its light tint
export function hsl(hex) {
  const [r, gg, b] = rgb(hex).map((v) => v / 255), mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, d = mx - mn
  if (!d) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1)), h = mx === r ? ((gg - b) / d + 6) % 6 : mx === gg ? (b - r) / d + 2 : (r - gg) / d + 4
  return [h * 60, s, l]
}
// a hurt figure is drawn whitened for an instant, a ghost may be tinted; every fill goes through tone()
let FLASH = 0, TINT = null
const tone = (c) => { if (WASH_A) c = mix(c, WASH, WASH_A); if (TINT) c = mix(c, TINT, 0.6); return FLASH ? mix(c, '#ffffff', FLASH) : c }

// ---- small path helpers
const circ = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.2832) }
const ell = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 6.2832) }
const path = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]) }
const line = (...p) => { path(...p); g.stroke() }
const F = (c) => { g.fillStyle = tone(c); g.fill() }
const S = (c = INK, w = 2.2) => { if (c === INK) { if (!OW) return; w *= OW } g.strokeStyle = c; g.lineWidth = w; g.stroke() }
const FS = (c, w = 2.2) => { F(c); S(INK, w) }
export function shadow(w, a = 0.3) {          // soft contact shadow: two flat ellipses
  const c = rgb(mix(P.shadow, '#000000', 0.25)).join(',')
  g.fillStyle = `rgba(${c},${a * 0.55})`; ell(0, 1, w * 1.12, w * 0.34); g.fill()
  g.fillStyle = `rgba(${c},${a})`; ell(0, 1, w * 0.8, w * 0.22); g.fill()
}
let WOOD = '#9a6b3c', WOOD_D = '#6e4a28', IRON = '#b9bfcc', IRON_D = '#7d8496', STRAW = '#e9cd72', GOLD = '#f2c63c'
// a small bee in flight (an effect the page draws between a hive and its target)
export function bee(x, y, t) {
  g.fillStyle = 'rgba(255,255,255,0.75)'; ell(x - 1, y - 3 - Math.abs(Math.sin(t * 40)) * 1.5, 3, 1.8, -0.5); g.fill()
  ell(x, y, 3.8, 2.7); g.fillStyle = '#f8d83a'; g.fill(); S(INK, 1.2); g.strokeStyle = INK; g.lineWidth = ow(1.3); line(x - 0.5, y - 2.4, x - 0.5, y + 2.4); line(x + 1.6, y - 2, x + 1.6, y + 2)
}

// ---- the token: the only unit picture the game holds. A plain disc (defender) or box (attacker) in the
// unit's colour with its letter. Drawn upright at the origin; the caller scales an attacker by its size.
export function token(side, def, tint) {
  const L = def.look || {}, fill = tint || (/^#[0-9a-fA-F]{6}$/.test(L.fill) ? L.fill : '#888888'), mark = String(L.mark || def.name || '?').trim().slice(0, 1).toUpperCase()
  shadow(side === 'attacker' ? 20 : 19, 0.28)
  g.beginPath()
  if (side === 'attacker') g.roundRect(-19, -46, 38, 44, 7); else g.arc(0, -24, 21, 0, 6.2832)
  g.fillStyle = tone(fill); g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(1.5, 2.4 * OW); g.stroke()
  g.fillStyle = rgb(fill)[0] * 0.3 + rgb(fill)[1] * 0.59 + rgb(fill)[2] * 0.11 > 150 ? INK : '#ffffff'
  g.font = `bold 20px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(mark, 0, side === 'attacker' ? -23 : -23)
}
// tar on the feet of an attacker that has been slowed (an effect; r = the attacker's size)
export function tar(r) { g.fillStyle = 'rgba(24,22,30,0.6)'; ell(0, 0, r * 0.95, r * 0.26); g.fill() }
// streaks of speed behind an attacker that has been hurried
export function hurry(L, t) {
  const k = L.r / 22
  g.strokeStyle = 'rgba(255,232,120,0.9)'; g.lineWidth = 2.5; g.lineCap = 'round'; for (const [y, n] of [[-46, 16], [-32, 22], [-18, 14]]) { const o = (t * 60 + y) % 10; line(L.r * 0.9 + o, y * k, L.r * 0.9 + o + n, y * k) } g.lineCap = 'butt'
}

// ---- small things the page draws on top
export function star(x, y, r, n = 5, rot = 0) {
  g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) } g.closePath()
}
export function bar(x, y, w, frac) {           // a small health bar
  g.beginPath(); g.roundRect(x - w / 2 - 1.5, y - 1.5, w + 3, 8, 4); g.fillStyle = INK; g.fill()
  g.beginPath(); g.roundRect(x - w / 2, y, Math.max(3, w * Math.max(0, frac)), 5, 2.5); g.fillStyle = frac > 0.5 ? '#8ad04a' : frac > 0.25 ? '#f2c63c' : '#e4553c'; g.fill()
  g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(x - w / 2 + 2, y + 0.8, Math.max(0, w * Math.max(0, frac) - 4), 1.4)
}
// the currency. `spin` turns it, `gl` 0..1 moves the glint across. Its kind and colour are the style's.
export function coin(x, y, r, amount, spin, gl) {
  const w = Math.max(0.18, Math.abs(Math.cos(spin))), col = COIN.colour, rim = mix(col, '#000000', 0.45), face = mix(col, '#ffffff', 0.38), label = amount != null ? String(amount) : COIN.mark
  g.save(); g.translate(x, y)
  if (COIN.kind === 'gem') {                   // a cut stone
    const k = COIN.kind === 'gem' ? w : 1, pts = [0, -r * 1.1, r * 0.9 * k, -r * 0.3, r * 0.55 * k, r * 1.0, -r * 0.55 * k, r * 1.0, -r * 0.9 * k, -r * 0.3]
    path(...pts.map((v, i) => v + (i % 2 ? 1.5 : 1.5 * (1 - k)))); g.closePath(); g.fillStyle = rim; g.fill()
    path(...pts); g.closePath(); g.fillStyle = col; g.fill(); S(rim, 2)
    if (k > 0.35) {
      path(0, -r * 1.1, r * 0.9 * k, -r * 0.3, 0, -r * 0.1); g.closePath(); g.fillStyle = face; g.fill()
      path(-r * 0.9 * k, -r * 0.3, 0, -r * 0.1, -r * 0.55 * k, r * 1.0); g.closePath(); g.fillStyle = mix(col, '#000000', 0.2); g.fill()
      g.strokeStyle = mix(col, '#ffffff', 0.7); g.lineWidth = 1.2; line(-r * 0.9 * k, -r * 0.3, 0, -r * 0.1, r * 0.9 * k, -r * 0.3); line(0, -r * 0.1, 0, r * 0.95)
      if (k > 0.8 && label) inkLabel(label, r, rim)
    }
  } else if (COIN.kind === 'sack') {           // a tied pouch
    g.beginPath(); g.moveTo(-r * 0.3, -r * 0.62); g.quadraticCurveTo(-r * 1.15, -r * 0.1, -r * 0.85, r * 0.75); g.quadraticCurveTo(0, r * 1.2, r * 0.85, r * 0.75); g.quadraticCurveTo(r * 1.15, -r * 0.1, r * 0.3, -r * 0.62); g.closePath(); g.fillStyle = col; g.fill(); S(rim, 2.2)
    g.fillStyle = face; ell(r * 0.3, r * 0.1, r * 0.22, r * 0.42, 0.2); g.fill()
    path(-r * 0.5, -r * 1.15, 0, -r * 0.7, r * 0.5, -r * 1.15, r * 0.3, -r * 0.6, -r * 0.3, -r * 0.6); g.closePath(); g.fillStyle = mix(col, '#000000', 0.15); g.fill(); S(rim, 1.8)
    g.strokeStyle = rim; g.lineWidth = 2.4; g.lineCap = 'round'; line(-r * 0.36, -r * 0.6, r * 0.36, -r * 0.6); g.lineCap = 'butt'
    if (label) inkLabel(label, r * 0.9, rim, r * 0.2)
  } else {                                     // a round coin
    ell(2 * (1 - w), 1.5, r * w + 1, r + 1); g.fillStyle = rim; g.fill()
    ell(0, 0, r * w, r); g.fillStyle = col; g.fill(); S(rim, 2.2)
    if (w > 0.35) {
      ell(0, 0, r * w * 0.72, r * 0.72); g.fillStyle = face; g.fill(); S(mix(col, '#000000', 0.2), 1.2)
      if (w > 0.8 && label) inkLabel(label, r, rim)
      g.strokeStyle = mix(col, '#ffffff', 0.85); g.lineWidth = 1.8; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, r * 0.84, Math.PI * 1.1, Math.PI * 1.45); g.stroke(); g.lineCap = 'butt'
    }
  }
  if (gl > 0 && gl < 1) { const a = Math.sin(gl * Math.PI); g.fillStyle = `rgba(255,255,255,${a})`; star(r * 0.55, -r * 0.6, 2 + a * 6, 4, gl * 2); g.fill() }
  g.restore()
}
function inkLabel(label, r, col, dy = 0) { g.fillStyle = col; g.font = `bold ${Math.round(r * 0.82)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, 1 + dy) }
// an arrow, a ball, a star or a shard in flight. L = the shot's look (rule pack, or the art pack's).
export function shot(x, y, L, t) {
  const trail = L.trail || null
  if (L.shape === 'ball' || L.shape === 'star' || L.shape === 'shard') {
    const r = L.size + 1.5
    for (let i = 3; i >= 1; i--) { g.globalAlpha = 0.16 * (4 - i); g.fillStyle = trail || L.fill; circ(x - i * (r + 3), y + Math.sin(t * 30 + i) * 0.8, r * (1 - i * 0.18)); g.fill() }
    g.globalAlpha = 1
    if (L.shape === 'star') { star(x, y, r * 1.5, 5, t * 9); g.fillStyle = L.fill; g.fill(); S(INK, 1.6); g.fillStyle = mix(L.fill, '#ffffff', 0.7); circ(x, y, r * 0.4); g.fill() }
    else if (L.shape === 'shard') { path(x + r * 2.2, y, x - r * 0.4, y - r * 0.95, x - r * 1.6, y, x - r * 0.4, y + r * 0.95); g.closePath(); g.fillStyle = L.fill; g.fill(); S(INK, 1.6); g.strokeStyle = mix(L.fill, '#ffffff', 0.75); g.lineWidth = 1.2; line(x - r * 1.2, y, x + r * 1.7, y) }
    else { circ(x, y, r); g.fillStyle = L.fill; g.fill(); S(INK, 1.8); g.fillStyle = mix(L.fill, '#ffffff', 0.6); circ(x - r * 0.3, y - r * 0.3, r * 0.38); g.fill() }
  } else {
    const w = Math.max(1.8, L.size * 0.9), n = 20 + L.size * 2
    g.lineCap = 'round'
    g.strokeStyle = trail ? mix(trail, '#ffffff', 0.2) : 'rgba(255,255,255,0.35)'; g.globalAlpha = trail ? 0.5 : 1; g.lineWidth = w + 1; line(x - n - 16, y, x - n, y); g.globalAlpha = 1
    g.strokeStyle = INK; g.lineWidth = w + 2.4 * OW; line(x - n, y, x, y); g.strokeStyle = L.fill; g.lineWidth = w; line(x - n, y, x, y)
    g.lineCap = 'butt'
    path(x + 7 + w, y, x - 2, y - 3.2 - w * 0.5, x - 2, y + 3.2 + w * 0.5); g.closePath(); g.fillStyle = mix(IRON, '#ffffff', 0.55); g.fill(); S(INK, 1.4)
    g.fillStyle = mix(L.fill, '#c0452e', 0.55); path(x - n - 2, y, x - n - 7, y - 4, x - n + 3, y - 4, x - n + 7, y); g.fill(); path(x - n - 2, y, x - n - 7, y + 4, x - n + 3, y + 4, x - n + 7, y); g.fill()
  }
}
// a parchment speech bubble
export function bubble(x, y, text, a) {
  g.font = `bold 13px ${FONT}`
  const w = g.measureText(text).width + 16
  g.globalAlpha = a
  g.beginPath(); g.roundRect(x - w / 2, y - 12, w, 22, 9); g.moveTo(x - 5, y + 9); g.lineTo(x - 1, y + 17); g.lineTo(x + 5, y + 9); g.fillStyle = P.paper; g.fill()
  g.strokeStyle = INK; g.lineWidth = ow(2); g.beginPath(); g.roundRect(x - w / 2, y - 12, w, 22, 9); g.stroke(); g.fillStyle = P.paper; g.fillRect(x - 5, y + 7, 10, 3.4); line(x - 5.5, y + 10, x - 1, y + 17, x + 5.5, y + 10)
  g.fillStyle = INK; g.fillText(text, x, y - 0.5); g.globalAlpha = 1
}
// text with a dark outline, for numbers that float up
export function inked(text, x, y, size, fill, a = 1) {
  g.globalAlpha = a; g.font = `bold ${size}px ${FONT}`; g.lineJoin = 'round'
  g.lineWidth = Math.max(3, size * 0.24); g.strokeStyle = INK; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y); g.globalAlpha = 1; g.lineJoin = 'miter'
}
export function puff(x, y, r, a, col = FX.dust) {   // a ring of dust clouds, a = 0..1 through its life
  g.globalAlpha = Math.max(0, 1 - a) * 0.85
  for (let i = 0; i < 7; i++) { const an = i * 0.9 + 0.3, d = r * (0.3 + a * 1.2), rr = r * 0.42 * (1 - a * 0.55); circ(x + Math.cos(an) * d, y + Math.sin(an) * d * 0.55 - a * 8, rr); g.fillStyle = col; g.fill(); g.strokeStyle = 'rgba(58,39,25,0.35)'; g.lineWidth = 1.2; g.stroke() }
  g.globalAlpha = 1
}

// ---------------------------------------------------------------- display lists and pictures
function blobPath(p) {                         // a closed smooth shape through its points
  const n = p.length / 2, mx = (i) => (p[(i % n) * 2] + p[((i + 1) % n) * 2]) / 2, my = (i) => (p[(i % n) * 2 + 1] + p[((i + 1) % n) * 2 + 1]) / 2
  g.beginPath(); g.moveTo(mx(n - 1), my(n - 1))
  for (let i = 0; i < n; i++) g.quadraticCurveTo(p[i * 2], p[i * 2 + 1], mx(i), my(i))
  g.closePath()
}
function stepsPath(p) {                        // the steps of a path() or clip() entry (artpack.js: PATH)
  g.beginPath()
  for (let i = 0; i < p.length;) {
    switch (p[i]) {
      case 'M': g.moveTo(p[i + 1], p[i + 2]); i += 3; break
      case 'L': g.lineTo(p[i + 1], p[i + 2]); i += 3; break
      case 'Q': g.quadraticCurveTo(p[i + 1], p[i + 2], p[i + 3], p[i + 4]); i += 5; break
      case 'C': g.bezierCurveTo(p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5], p[i + 6]); i += 7; break
      case 'A': g.arc(p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5]); i += 6; break
      case 'O': g.moveTo(p[i + 1] + p[i + 3], p[i + 2]); g.arc(p[i + 1], p[i + 2], p[i + 3], 0, 6.2832); i += 4; break
      case 'E': g.moveTo(p[i + 1] + p[i + 3] * Math.cos(p[i + 5]), p[i + 2] + p[i + 3] * Math.sin(p[i + 5])); g.ellipse(p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5], 0, 6.2832); i += 6; break
      case 'R': g.roundRect(p[i + 1], p[i + 2], p[i + 3], p[i + 4], Math.min(p[i + 5], p[i + 3] / 2, p[i + 4] / 2)); i += 6; break
      case 'Z': g.closePath(); i += 1; break
      default: i = p.length
    }
  }
}
// Two recorded drawings can be blended when they are the same drawing with other numbers.
const alike = new WeakMap()
function sameShape(A, B) {
  let hit = alike.get(A)
  if (hit && hit.b === B) return hit.ok
  let ok = A.ops.length === B.ops.length
  for (let i = 0; ok && i < A.ops.length; i++) {
    const a = A.ops[i], b = B.ops[i]
    if (a.length !== b.length || a[0] !== b[0]) { ok = false; break }
    for (let j = 1; j < a.length; j++) {
      const x = a[j], y = b[j]
      if (Array.isArray(x)) { if (!Array.isArray(y) || x.length !== y.length) { ok = false; break } for (let n = 0; n < x.length; n++) if (typeof x[n] === 'string' && x[n] !== y[n]) { ok = false; break } }
      else if (typeof x !== typeof y) { ok = false; break }
    }
  }
  alike.set(A, { b: B, ok })
  return ok
}
function between(a, b, f) {                    // one entry, a fraction f of the way from a to b
  const q = new Array(a.length)
  q[0] = a[0]
  for (let j = 1; j < a.length; j++) {
    const x = a[j]
    if (typeof x === 'number') q[j] = x + (b[j] - x) * f
    else if (Array.isArray(x)) { const y = b[j], r = new Array(x.length); for (let n = 0; n < x.length; n++) r[n] = typeof x[n] === 'number' ? x[n] + (y[n] - x[n]) * f : x[n]; q[j] = r }
    else q[j] = x
  }
  return q
}
// Replays a recorded display list (artpack.js) at the current origin. o: { to, f, flash, tint }
//   to, f  a second list and how far (0..1) to blend towards it: this is what makes 32 recorded steps move smoothly
//   flash  0..1 whitens every fill for an instant (a hit);  tint  a colour laid over every fill (a ghost)
export function replay(list, o = {}) {
  const foe = list.side === 'attacker'
  let to = o.to && o.f > 0 ? o.to : null, f = o.f || 0
  if (to && !sameShape(list, to)) { if (f >= 0.5) list = to; to = null }
  let depth = 0
  const a0 = g.globalAlpha
  FLASH = o.flash || 0; TINT = o.tint || null
  g.save(); g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'
  const paint = (fill, w) => { if (fill) { g.fillStyle = fill === INK ? INK : tone(fill); g.fill() } if (w > 0) { g.strokeStyle = INK; g.lineWidth = w; g.stroke() } }
  const ops = list.ops, n = ops.length
  for (let i = 0; i < n; i++) {
    const op = to ? between(ops[i], to.ops[i], f) : ops[i]
    switch (op[0]) {
      case 'path':
        stepsPath(op[1])
        if (op[2]) { g.fillStyle = op[2] === INK ? INK : tone(op[2]); g.fill() }
        if (op[3] > 0) {
          if (op[5]) { g.lineCap = 'round' } else { g.lineJoin = 'miter' }
          g.strokeStyle = op[4] === null || op[4] === INK ? INK : tone(op[4]); g.lineWidth = op[3]; g.stroke()
          g.lineCap = 'butt'; g.lineJoin = 'round'
        }
        break
      case 'clip': if (depth > 0) { stepsPath(op[1]); g.clip() } break
      case 'circle': circ(op[1], op[2], op[3]); paint(op[4], op[5]); break
      case 'ellipse': ell(op[1], op[2], op[3], op[4], op[5]); paint(op[6], op[7]); break
      case 'rect': g.beginPath(); g.roundRect(op[1], op[2], op[3], op[4], Math.min(op[5], op[3] / 2, op[4] / 2)); paint(op[6], op[7]); break
      case 'poly': path(...op[1]); g.closePath(); paint(op[2], op[3]); break
      case 'blob': blobPath(op[1]); paint(op[2], op[3]); break
      case 'line': g.lineCap = 'round'; g.strokeStyle = tone(op[2]); g.lineWidth = Math.max(0.01, op[3]); line(...op[1]); g.lineCap = 'butt'; break
      case 'stick': g.lineCap = 'round'; if (op[4] > 0) { g.strokeStyle = INK; g.lineWidth = op[3] + op[4] * 1.4; line(...op[1]) } g.strokeStyle = tone(op[2]); g.lineWidth = Math.max(0.01, op[3]); line(...op[1]); g.lineCap = 'butt'; break
      case 'arc': g.lineCap = 'round'; g.strokeStyle = tone(op[6]); g.lineWidth = Math.max(0.01, op[7]); g.beginPath(); g.arc(op[1], op[2], op[3], op[4], op[5]); g.stroke(); g.lineCap = 'butt'; break
      case 'text': g.save(); g.translate(op[1], op[2]); if (foe) g.scale(-1, 1); g.font = `bold ${op[4]}px ${FONT}`; g.fillStyle = op[5] === INK ? INK : tone(op[5]); g.fillText(op[3], 0, 0); g.restore(); break
      case 'alpha': g.globalAlpha = a0 * op[1]; break
      case 'push': g.save(); depth++; break
      case 'pop': if (depth > 0) { g.restore(); depth-- } break
      case 'move': g.translate(op[1], op[2]); break
      case 'turn': g.rotate(op[1]); break
      case 'scale': g.scale(op[1], op[2]); break
      case 'shadow': shadow(op[1]); break
      case 'coin': coin(op[1], op[2], op[3], null, 0, -1); break
    }
  }
  while (depth-- > 0) g.restore()
  g.restore(); g.globalAlpha = a0; FLASH = 0; TINT = null
}
// one frame of a picture sheet, its feet point at the origin. im: the art pack's image entry, el: the loaded picture
export function sprite(el, im, pose, phase) {
  const fr = im.frames[pose] || im.frames.idle, i = fr[0] + Math.min(fr[1] - 1, Math.floor((((phase % 1) + 1) % 1) * fr[1]))
  const smooth = g.imageSmoothingEnabled; g.imageSmoothingEnabled = im.scale <= 1.5
  g.drawImage(el, (i % im.cols) * im.w, Math.floor(i / im.cols) * im.h, im.w, im.h, -im.feet[0] * im.scale, -im.feet[1] * im.scale, im.w * im.scale, im.h * im.scale)
  g.imageSmoothingEnabled = smooth
}

// ---- banners and boards the page lays over the board
export function ribbon(cx, cy, w, h, col, edge) {            // a cloth banner with folded ends
  const x0 = cx - w / 2, x1 = cx + w / 2, sag = h * 0.14
  for (const sgn of [-1, 1]) {
    const xe = sgn < 0 ? x0 : x1
    g.beginPath(); g.moveTo(xe + sgn * 6, cy - h / 2 + 12); g.lineTo(xe + sgn * 52, cy - h / 2 + 12); g.lineTo(xe + sgn * 36, cy + 12); g.lineTo(xe + sgn * 52, cy + h / 2 + 12); g.lineTo(xe + sgn * 6, cy + h / 2 + 12); g.closePath()
    g.fillStyle = dark(col, 0.3); g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke()
    g.beginPath(); g.moveTo(xe, cy + h / 2); g.lineTo(xe - sgn * 18, cy + h / 2); g.lineTo(xe, cy + h / 2 + 12); g.closePath(); g.fillStyle = dark(col, 0.6); g.fill(); g.stroke()
  }
  g.beginPath(); g.moveTo(x0, cy - h / 2); g.quadraticCurveTo(cx, cy - h / 2 - sag, x1, cy - h / 2); g.lineTo(x1, cy + h / 2); g.quadraticCurveTo(cx, cy + h / 2 - sag, x0, cy + h / 2); g.closePath()
  g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke()
  g.strokeStyle = edge; g.lineWidth = 2
  g.beginPath(); g.moveTo(x0 + 8, cy - h / 2 + 7); g.quadraticCurveTo(cx, cy - h / 2 - sag + 7, x1 - 8, cy - h / 2 + 7); g.stroke()
  g.beginPath(); g.moveTo(x0 + 8, cy + h / 2 - 7); g.quadraticCurveTo(cx, cy + h / 2 - sag - 7, x1 - 8, cy + h / 2 - 7); g.stroke()
}
export function plaque(cx, cy, w, h) {                       // a parchment board for a line of text
  g.fillStyle = 'rgba(30,18,10,0.35)'; g.beginPath(); g.roundRect(cx - w / 2 + 3, cy - h / 2 + 6, w, h, 14); g.fill()
  g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2, w, h, 14); g.fillStyle = P.paper; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke()
  g.beginPath(); g.roundRect(cx - w / 2 + 6, cy - h / 2 + 6, w - 12, h - 12, 9); g.strokeStyle = mix(P.paper, INK, 0.35); g.lineWidth = 1.5; g.stroke()
}

