// The place, painted once per stage into offscreen layers and then only copied each frame:
//   sky   (sky, sun, high cloud)          -> drifting clouds are drawn over it live
//   land  (mountains, hills, what stands behind the board, the ground, the fence and the stores)
//   front (foliage along the bottom edge and a soft vignette, drawn over the figures)
// Everything comes from the style sheet in e.st (artpack.js: resolveStyle): sky and backdrop colours, what
// the ground is made of, the time of day and the weather. A rule pack with no art pack gives its own
// scene words and ground colours as that style's hints.
import { mix, dark, lite, hsl, rgb, INK } from './art.js'

export function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const rgba = (hex, a) => { const c = rgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})` }
let SNOWY = false, NIGHT = false, WINDOWS = []

let c = null
const circ = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 6.2832) }
const ell = (x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 6.2832) }
const poly = (...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath() }
const line = (...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke() }
const fill = (col) => { c.fillStyle = col; c.fill() }

// ---------------------------------------------------------------- sky
export function paintSky(ctx, e) {
  c = ctx
  const { W, HZ, sky } = e, R = rng(e.seed + 11), night = e.time === 'night', low = e.time === 'dusk' || e.time === 'dawn', glow = rgb(e.glow).join(',')
  const gr = c.createLinearGradient(0, 0, 0, HZ); gr.addColorStop(0, dark(sky[0], 0.12)); gr.addColorStop(0.45, sky[0]); gr.addColorStop(1, sky[1])
  c.fillStyle = gr; c.fillRect(0, 0, W, HZ + 30)
  const sxn = W * 0.79, syn = HZ * (low ? 0.66 : 0.3)
  if (night) for (let i = 0; i < 110; i++) { const x = R() * W, y = R() * HZ * 0.9, r = 0.5 + R() * R() * 1.5; c.fillStyle = `rgba(255,255,255,${0.35 + R() * 0.6})`; circ(x, y, r); c.fill(); if (r > 1.5) { c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 0.8; line(x - 4, y, x + 4, y); line(x, y - 4, x, y + 4) } }
  for (const [r, a] of [[W * 0.5, night ? 0.1 : 0.16], [150, 0.22], [70, 0.4]]) { const sg = c.createRadialGradient(sxn, syn, 2, sxn, syn, r * (low ? 1.3 : 1)); sg.addColorStop(0, `rgba(${glow},${a})`); sg.addColorStop(1, `rgba(${glow},0)`); c.fillStyle = sg; c.fillRect(0, 0, W, HZ + 30) }
  circ(sxn, syn, night ? 17 : low ? 20 : 15); fill(mix(e.glow, '#ffffff', 0.55)); c.strokeStyle = `rgba(${glow},0.8)`; c.lineWidth = 3; c.stroke()
  if (night) { c.fillStyle = rgba(mix(e.glow, sky[0], 0.5), 0.5); for (const [dx, dy, r] of [[-5, -4, 4], [5, 3, 3], [-2, 7, 2.4], [6, -7, 2]]) { circ(sxn + dx, syn + dy, r); c.fill() } }   // the moon's seas
  // long thin streaks of high cloud, brushed on
  const streak = rgb(mix('#ffffff', sky[0], night ? 0.55 : 0)).join(',')
  for (let i = 0; i < 16; i++) { const x = R() * W, y = 6 + R() * HZ * 0.55, w = 40 + R() * 110; c.fillStyle = `rgba(${streak},${0.1 + R() * 0.16})`; ell(x, y, w, 2 + R() * 3.5, -0.03); c.fill() }
  for (let i = 0; i < 5; i++) { const x = R() * W, y = HZ * (0.5 + R() * 0.3), w = 60 + R() * 120; c.fillStyle = rgba(lite(sky[1], 0.5), 0.35); ell(x, y, w, 4 + R() * 4); c.fill() }
}
// a cloud painted once to its own small canvas; the page slides copies of it across the sky
export function paintCloud(ctx, w, h, seed, sky, time = 'day') {
  c = ctx
  const veil = time === 'night' ? 0.62 : time === 'dusk' || time === 'dawn' ? 0.22 : 0, white = mix('#fffdf6', sky[0], veil), top = mix('#ffffff', sky[1], veil)
  const R = rng(seed), n = 5 + Math.floor(R() * 3)
  const lobes = []; for (let i = 0; i < n; i++) lobes.push([w * (0.2 + 0.6 * i / (n - 1)), h * (0.62 - Math.sin(i / (n - 1) * Math.PI) * 0.26 - R() * 0.08), h * (0.2 + Math.sin(i / (n - 1) * Math.PI) * 0.16 + R() * 0.06)])
  c.fillStyle = rgba(mix(sky[0], '#8a86b4', 0.45), 0.55); for (const [x, y, r] of lobes) { ell(x, y + r * 0.35, r * 1.5, r * 0.9); c.fill() }
  c.fillStyle = rgba(white, 0.95); for (const [x, y, r] of lobes) { ell(x, y, r * 1.45, r * 0.95); c.fill() }
  c.fillStyle = top; for (const [x, y, r] of lobes) { ell(x + r * 0.3, y - r * 0.3, r * 0.8, r * 0.5); c.fill() }
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fillRect(0, h * 0.78, w, h); c.globalCompositeOperation = 'source-over'
  c.fillStyle = rgba(mix(sky[0], '#8a86b4', 0.45), 0.4); ell(w / 2, h * 0.78, w * 0.4, h * 0.05); c.fill()
}

// ---------------------------------------------------------------- trees and buildings of the backdrop
function tree(x, y, s, col, R, kind = 'round') {
  c.fillStyle = '#5b4128'; c.fillRect(x - 1.4 * s, y - 9 * s, 2.8 * s, 9.5 * s)
  if (kind === 'pine') {
    for (let i = 0; i < 3; i++) { poly(x - (9 - i * 2) * s, y - (5 + i * 7) * s, x, y - (19 + i * 7) * s, x + (9 - i * 2) * s, y - (5 + i * 7) * s); fill(dark(col, 0.3)); poly(x, y - (5 + i * 7) * s, x, y - (19 + i * 7) * s, x + (9 - i * 2) * s, y - (5 + i * 7) * s); fill(col)
      if (SNOWY) { poly(x - (4 - i) * s, y - (13 + i * 7) * s, x, y - (19 + i * 7) * s, x + (5 - i) * s, y - (12 + i * 7) * s, x + 1 * s, y - (14 + i * 7) * s); fill('#f4f8ff') } }
    return
  }
  const tall = kind === 'poplar' ? 1.9 : 1, blobs = [[0, -19 * tall, 10], [-7, -14, 8], [7, -14, 8], [0, -12, 9]]
  c.fillStyle = dark(col, 0.32); for (const [bx, by, br] of blobs) { ell(x + bx * s / (tall > 1 ? 1.7 : 1), y + by * s, br * s / (tall > 1 ? 1.5 : 1), br * s * (tall > 1 ? 1.3 : 1)); c.fill() }
  c.fillStyle = col; for (const [bx, by, br] of blobs) { ell(x + (bx + 2.2) * s / (tall > 1 ? 1.7 : 1), y + (by - 1.8) * s, br * 0.8 * s / (tall > 1 ? 1.5 : 1), br * 0.8 * s * (tall > 1 ? 1.3 : 1)); c.fill() }
  c.fillStyle = lite(col, 0.32); for (let i = 0; i < 5; i++) { ell(x + (R() * 12 - 2) * s / tall, y - (12 + R() * 13 * tall) * s, (2 + R() * 2.4) * s, (1.4 + R() * 1.5) * s, -0.4); c.fill() }
  if (SNOWY) { c.fillStyle = 'rgba(244,248,255,0.92)'; for (const [bx, by, br] of blobs) { ell(x + (bx + 1.5) * s / (tall > 1 ? 1.7 : 1), y + (by - br * 0.55 * (tall > 1 ? 1.3 : 1)) * s, br * 0.72 * s / (tall > 1 ? 1.5 : 1), br * 0.34 * s); c.fill() } }
}
function house(x, y, w, wall, roof, R, thatch) {
  const h = w * 0.5, rh = w * 0.5
  c.fillStyle = dark(wall, 0.22); c.fillRect(x, y - h, w, h)
  c.fillStyle = wall; c.fillRect(x + w * 0.16, y - h, w * 0.84, h)
  c.strokeStyle = '#6b4a2c'; c.lineWidth = Math.max(1.2, w * 0.035)
  line(x, y - h, x + w, y - h); line(x + w * 0.02, y - h, x + w * 0.02, y); line(x + w * 0.98, y - h, x + w * 0.98, y); line(x + w * 0.34, y - h, x + w * 0.34, y); line(x + w * 0.34, y - h, x + w * 0.02, y - h * 0.45); line(x + w * 0.66, y - h, x + w * 0.98, y - h * 0.45)
  poly(x - w * 0.1, y - h + 1, x + w * 0.22, y - h - rh, x + w * 0.78, y - h - rh, x + w * 1.1, y - h + 1); fill(dark(roof, 0.25))
  poly(x + w * 0.16, y - h + 1, x + w * 0.36, y - h - rh, x + w * 0.78, y - h - rh, x + w * 1.1, y - h + 1); fill(roof)
  c.strokeStyle = thatch ? lite(roof, 0.35) : dark(roof, 0.3); c.lineWidth = 1
  for (let i = 0; i < 9; i++) { const fx = x + w * (0.3 + R() * 0.65), fy = y - h - rh * (0.1 + R() * 0.75); line(fx, fy, fx + (thatch ? 1.5 : 4), fy + (thatch ? 5 : 0)) }
  if (SNOWY) { poly(x + w * 0.2, y - h - rh * 0.55, x + w * 0.3, y - h - rh - 2, x + w * 0.8, y - h - rh - 2, x + w * 0.96, y - h - rh * 0.5, x + w * 0.7, y - h - rh * 0.62, x + w * 0.5, y - h - rh * 0.48); fill('#f4f8ff') }
  c.fillStyle = 'rgba(40,24,30,0.3)'; c.fillRect(x, y - h + 1, w, 3)
  WINDOWS.push([x + w * 0.78, y - h * 0.7 + w * 0.075, w * 0.16])
  c.fillStyle = '#5a3a22'; c.fillRect(x + w * 0.42, y - h * 0.62, w * 0.17, h * 0.62)
  c.fillStyle = '#ffd97a'; c.fillRect(x + w * 0.7, y - h * 0.7, w * 0.16, w * 0.15); c.fillStyle = '#fff3c0'; c.fillRect(x + w * 0.7, y - h * 0.7, w * 0.07, w * 0.15)
  c.fillStyle = dark(wall, 0.35); c.fillRect(x + w * 0.62, y - h - rh - w * 0.12, w * 0.1, w * 0.2)
  return [x + w * 0.67, y - h - rh - w * 0.12]              // where its chimney smokes
}
function ridge(y0, amp, R, step, W, rough = 0.5) {         // a line of hills as points
  const pts = []; let ph = R() * 9, ph2 = R() * 9
  for (let x = -20; x <= W + 20; x += step) pts.push([x, y0 - (Math.sin(x * 0.011 + ph) * 0.5 + 0.5) * amp - Math.sin(x * 0.031 + ph2) * amp * 0.28 - R() * amp * rough * 0.15])
  return pts
}
function fillRidge(pts, HZ, col) { c.beginPath(); c.moveTo(pts[0][0], HZ + 30); for (const [x, y] of pts) c.lineTo(x, y); c.lineTo(pts.at(-1)[0], HZ + 30); c.closePath(); fill(col) }
const ridgeY = (pts, x) => { for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) { const a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) } return pts.at(-1)[1] }

// ---------------------------------------------------------------- land behind the board
// Returns what the page animates on top: { mill, smoke, water, gulls }
function paintBehind(e) {
  const { W, HZ, sky, base, backdrop } = e, R = rng(e.seed + 5), live = { smoke: [] }
  const green = e.foliage || (e.kind === 'snow' ? '#5b7f6e' : e.kind === 'sand' ? mix(base, '#63914a', 0.6) : mix(base, '#63914a', 0.35)), sea = backdrop === 'quay'
  const waterTop = mix(e.water, '#c8e8f4', 0.5), waterDeep = e.water, glow = rgb(e.glow).join(',')
  // far mountains, pale in the haze
  const far = ridge(HZ * 0.62, HZ * 0.34, R, 14, W, 1.6), farCol = e.far || mix(mix(sky[0], '#56628e', 0.4), sky[1], 0.3)
  fillRidge(far, HZ, farCol)
  c.fillStyle = rgba(lite(farCol, 0.45), 0.7)                                     // the sun side of each peak
  for (let i = 2; i < far.length - 3; i++) if (far[i][1] < far[i - 1][1] && far[i][1] <= far[i + 1][1]) { const dy = far[i + 2][1] - far[i][1]; if (dy < 5) continue; poly(far[i][0], far[i][1], far[i + 1][0], far[i + 1][1], far[i + 2][0], far[i + 2][1], far[i][0] + 12, far[i][1] + dy * 0.75, far[i][0] + 3, far[i][1] + dy * 1.1); c.fill() }
  let hz = c.createLinearGradient(0, HZ * 0.3, 0, HZ); hz.addColorStop(0, rgba(sky[1], 0)); hz.addColorStop(1, rgba(sky[1], 0.8)); c.fillStyle = hz; c.fillRect(0, 0, W, HZ)
  if (sea) {                                   // the sea to the horizon, a headland and a light
    const y0 = HZ * 0.56, sg = c.createLinearGradient(0, y0, 0, HZ); sg.addColorStop(0, mix(waterTop, sky[1], 0.45)); sg.addColorStop(1, dark(waterDeep, 0.12))
    c.fillStyle = sg; c.fillRect(0, y0, W, HZ - y0 + 4)
    for (let i = 0; i < 70; i++) { const y = y0 + 2 + R() * (HZ - y0 - 6), x = R() * W; c.strokeStyle = `rgba(255,255,255,${0.12 + R() * 0.22})`; c.lineWidth = 1 + (y - y0) / 40; line(x, y, x + 8 + R() * 22, y) }
    const head = mix(green, sky[1], 0.4)
    c.beginPath(); c.moveTo(0, y0 + 3); c.quadraticCurveTo(W * 0.06, y0 - 34, W * 0.16, y0 - 12); c.quadraticCurveTo(W * 0.21, y0 - 2, W * 0.26, y0 + 3); c.closePath(); fill(head)
    c.fillStyle = '#f2ead8'; poly(W * 0.07 - 4, y0 - 26, W * 0.07 - 2.6, y0 - 52, W * 0.07 + 2.6, y0 - 52, W * 0.07 + 4, y0 - 26); c.fill(); c.fillStyle = '#c24a30'; c.fillRect(W * 0.07 - 3.2, y0 - 44, 6.4, 6); poly(W * 0.07 - 4.5, y0 - 52, W * 0.07, y0 - 60, W * 0.07 + 4.5, y0 - 52); c.fill(); c.fillStyle = '#fff3a0'; c.fillRect(W * 0.07 - 2.2, y0 - 51, 4.4, 4)
    for (const [fx, s, stripe] of [[0.34, 0.8, '#c24a30'], [0.6, 1.15, '#3a6a9a'], [0.9, 0.6, '#d9a02e']]) ship(W * fx, y0 + 8 + s * 14, s, stripe)
    live.water = { y0: y0 + 4, y1: HZ - 14 }; live.gulls = true
  } else {
    // middle hills with small woods, then the near slope with fields
    const mid = ridge(HZ * 0.8, HZ * 0.26, R, 18, W), midCol = mix(green, sky[1], 0.5)
    fillRidge(mid, HZ, midCol)
    c.strokeStyle = rgba(lite(midCol, 0.4), 0.8); c.lineWidth = 2; c.beginPath(); for (const [x, y] of mid) c.lineTo(x, y + 1); c.stroke()
    for (let i = 0; i < 26; i++) { const x = R() * W; tree(x, ridgeY(mid, x) + 3 + R() * 10, 0.35 + R() * 0.2, mix(dark(green, 0.2), sky[1], 0.4), R, R() < 0.3 ? 'pine' : 'round') }
    if (backdrop === 'hills') {                // a watchtower on the far slope
      const x = W * 0.36, y = ridgeY(mid, x) + 2, tc = mix('#b0a898', sky[1], 0.4)
      c.fillStyle = dark(tc, 0.25); c.fillRect(x - 6, y - 26, 12, 27); c.fillStyle = tc; c.fillRect(x - 2, y - 26, 8, 27); c.fillStyle = dark(tc, 0.25); for (const dx of [-7.5, -2, 3.5]) c.fillRect(x + dx, y - 31, 4, 5); c.fillStyle = dark(tc, 0.5); c.fillRect(x - 0.5, y - 19, 2.4, 5)
    }
    hz = c.createLinearGradient(0, HZ * 0.5, 0, HZ); hz.addColorStop(0, rgba(sky[1], 0)); hz.addColorStop(1, rgba(sky[1], 0.5)); c.fillStyle = hz; c.fillRect(0, 0, W, HZ)
    const near = ridge(HZ * 0.93, HZ * 0.16, R, 22, W, 0.3), nearCol = mix(green, sky[1], 0.2)
    fillRidge(near, HZ, nearCol)
    c.save(); c.beginPath(); c.moveTo(near[0][0], HZ + 30); for (const [x, y] of near) c.lineTo(x, y); c.lineTo(W + 20, HZ + 30); c.clip()
    for (let i = 0; i < 9; i++) {              // strips of field on the slope
      const x = R() * W, w = 50 + R() * 90, y = ridgeY(near, x) + 4 + R() * 6, col = [mix('#e2c766', sky[1], 0.25), lite(nearCol, 0.25), dark(nearCol, 0.16), mix('#c99a52', sky[1], 0.3)][i % 4]
      c.fillStyle = rgba(col, 0.75); poly(x, y, x + w, y - 3 + R() * 6, x + w * 1.15, y + 14, x - w * 0.12, y + 16); c.fill()
      c.strokeStyle = rgba(dark(col, 0.3), 0.5); c.lineWidth = 1; for (let j = 1; j < 5; j++) line(x + w * j / 5, y, x + w * j / 5 + (j - 2.5) * 3, y + 15)
    }
    for (let i = 0; i < 70; i++) { c.fillStyle = rgba(R() < 0.5 ? lite(nearCol, 0.25) : dark(nearCol, 0.2), 0.35); ell(R() * W, HZ - R() * HZ * 0.2, 10 + R() * 26, 2 + R() * 3); c.fill() }
    c.restore()
    c.strokeStyle = rgba(lite(nearCol, 0.45), 0.9); c.lineWidth = 2; c.beginPath(); for (const [x, y] of near) c.lineTo(x, y + 1); c.stroke()
    if (backdrop === 'river') {                // the river crossing in front of the hills, and its bridge
      const y0 = HZ - 36, y1 = HZ - 13, wg = c.createLinearGradient(0, y0, 0, y1); wg.addColorStop(0, mix(waterTop, sky[1], 0.35)); wg.addColorStop(1, waterDeep)
      c.beginPath(); c.moveTo(0, y0 + 3); for (let x = 0; x <= W; x += 30) c.lineTo(x, y0 + Math.sin(x * 0.02) * 2.5); c.lineTo(W, y1); c.lineTo(0, y1); c.closePath(); fill(wg)
      for (let i = 0; i < 40; i++) { const y = y0 + 4 + R() * (y1 - y0 - 6), x = R() * W; c.strokeStyle = `rgba(255,255,255,${0.15 + R() * 0.25})`; c.lineWidth = 1.2; line(x, y, x + 8 + R() * 20, y) }
      c.fillStyle = rgba(dark(nearCol, 0.3), 0.35); for (let i = 0; i < 12; i++) { ell(R() * W, y0 + 4, 30 + R() * 30, 3); c.fill() }
      const bx = W * 0.3, bw = 150, stone = '#bfb5a0'
      c.fillStyle = dark(stone, 0.3); c.beginPath(); c.moveTo(bx - 14, y0 + 6); c.quadraticCurveTo(bx + bw / 2, y0 - 20, bx + bw + 14, y0 + 6); c.lineTo(bx + bw + 14, y1 - 4); c.lineTo(bx - 14, y1 - 4); c.closePath(); c.fill()
      c.fillStyle = stone; c.beginPath(); c.moveTo(bx - 14, y0 + 4); c.quadraticCurveTo(bx + bw / 2, y0 - 22, bx + bw + 14, y0 + 4); c.lineTo(bx + bw + 14, y0 + 9); c.quadraticCurveTo(bx + bw / 2, y0 - 16, bx - 14, y0 + 9); c.closePath(); c.fill()
      for (let i = 0; i < 3; i++) { const ax = bx + bw * (0.2 + i * 0.3); c.fillStyle = dark(waterDeep, 0.2); c.beginPath(); c.moveTo(ax - 17, y1 - 4); c.quadraticCurveTo(ax - 17, y0 - 3, ax, y0 - 3); c.quadraticCurveTo(ax + 17, y0 - 3, ax + 17, y1 - 4); c.closePath(); c.fill(); c.strokeStyle = lite(stone, 0.4); c.lineWidth = 1.5; c.beginPath(); c.moveTo(ax - 17, y1 - 4); c.quadraticCurveTo(ax - 17, y0 - 3, ax, y0 - 3); c.quadraticCurveTo(ax + 17, y0 - 3, ax + 17, y1 - 4); c.stroke() }
      for (let i = 0; i < 34; i++) { const x = R() * W; if (x > bx - 20 && x < bx + bw + 20) continue; c.strokeStyle = R() < 0.5 ? '#5d7f3a' : '#7c9a48'; c.lineWidth = 1.5; line(x, y1 + 1, x + R() * 4 - 2, y1 - 7 - R() * 9); if (R() < 0.3) { c.fillStyle = '#6e4a2a'; ell(x + 1, y1 - 14, 1.6, 4); c.fill() } }
      live.water = { y0: y0 + 5, y1: y1 - 3 }
    }
    if (backdrop === 'village') {              // roofs, a spire, a mill
      const sp = W * 0.57, sy0 = ridgeY(near, sp) + 6, st = mix('#d8cdb8', sky[1], 0.25)
      c.fillStyle = dark(st, 0.2); c.fillRect(sp - 7, sy0 - 34, 14, 36); c.fillStyle = st; c.fillRect(sp - 2, sy0 - 34, 9, 36); poly(sp - 9, sy0 - 34, sp, sy0 - 62, sp + 9, sy0 - 34); fill(mix('#7a5a6a', sky[1], 0.2)); c.fillStyle = '#4a3a3a'; c.fillRect(sp - 1.5, sy0 - 26, 3.4, 7)
      c.fillStyle = dark(st, 0.2); c.fillRect(sp + 7, sy0 - 16, 26, 18); poly(sp + 5, sy0 - 16, sp + 20, sy0 - 28, sp + 35, sy0 - 16); fill(mix('#a6553a', sky[1], 0.25))
      for (const [fx, w, wall, roof, th] of [[0.03, 50, '#eadfc4', '#c9a252', true], [0.105, 62, '#e2d2b0', '#b3542f', false], [0.19, 44, '#efe6cf', '#c9a252', true], [0.72, 40, '#e6dabd', '#a8603a', false], [0.9, 54, '#ece0c4', '#c9a252', true]]) {
        const x = W * fx; live.smoke.push(house(x, HZ - 6 + (fx * 97 % 5), w, wall, roof, R, th))
      }
      live.smoke = live.smoke.filter((_, i) => i % 2 === 1 || i === 0)
      const mx = W * 0.3, my = HZ - 8
      c.fillStyle = dark('#e0d4b8', 0.25); poly(mx - 14, my, mx - 8, my - 48, mx + 8, my - 48, mx + 14, my); c.fill(); c.fillStyle = '#e0d4b8'; poly(mx - 4, my, mx - 2, my - 48, mx + 8, my - 48, mx + 14, my); c.fill()
      poly(mx - 11, my - 47, mx, my - 61, mx + 11, my - 47); fill('#96503a'); c.fillStyle = '#5a3a22'; c.fillRect(mx - 3, my - 13, 6, 13); c.fillStyle = '#ffd97a'; c.fillRect(mx - 2, my - 34, 4, 5)
      live.mill = { x: mx, y: my - 49, r: 36 }
    }
  }
  // the dark hedge and trees along the top of the board; they give the board a clean edge
  const hedge = mix(dark(green, 0.3), sky[1], 0.06)
  if (sea) {                                   // a stone quay with mooring posts and stores
    const st = '#a9a294'; c.fillStyle = dark(st, 0.3); c.fillRect(0, HZ - 14, W, 20); c.fillStyle = st; c.fillRect(0, HZ - 14, W, 5)
    c.strokeStyle = rgba(INK, 0.35); c.lineWidth = 1; for (let x = (R() * 20) | 0; x < W; x += 26) line(x, HZ - 9, x, HZ + 4)
    for (let x = 40; x < W; x += 96) { c.fillStyle = '#5b4128'; c.fillRect(x - 3, HZ - 26, 6, 14); c.fillStyle = '#7a5a3a'; ell(x, HZ - 26, 4, 2); c.fill(); c.strokeStyle = '#d9c9a0'; c.lineWidth = 1.6; line(x - 3, HZ - 19, x + 3, HZ - 18) }
    for (const fx of [0.14, 0.47, 0.78]) { const x = W * fx; c.fillStyle = '#8a6238'; c.fillRect(x, HZ - 30, 17, 17); c.fillStyle = '#b08450'; c.fillRect(x + 4, HZ - 30, 13, 17); c.strokeStyle = '#5b4128'; c.lineWidth = 1.5; c.strokeRect(x, HZ - 30, 17, 17); line(x, HZ - 30, x + 17, HZ - 13); c.fillStyle = '#7a4a2e'; ell(x + 27, HZ - 21, 7, 9); c.fill(); c.fillStyle = '#a0683e'; ell(x + 29, HZ - 22, 4, 8); c.fill(); c.strokeStyle = '#4a4a56'; c.lineWidth = 1.5; line(x + 20.5, HZ - 25, x + 33.5, HZ - 25); line(x + 20.5, HZ - 17, x + 33.5, HZ - 17) }
  } else {
    for (let x = -10; x < W + 20; x += 13 + R() * 9) { c.fillStyle = dark(hedge, 0.15); ell(x, HZ - 3, 13 + R() * 6, 8 + R() * 5); c.fill(); c.fillStyle = hedge; ell(x + 2, HZ - 5, 10 + R() * 5, 6 + R() * 4); c.fill(); c.fillStyle = rgba(lite(hedge, 0.3), 0.8); ell(x + 5, HZ - 9, 4, 2, -0.3); c.fill() }
    const skip = (x) => (backdrop === 'village' && (x < W * 0.37 || (x > W * 0.52 && x < W * 0.64) || x > W * 0.7)) || (backdrop === 'river' && x > W * 0.26 && x < W * 0.52)
    for (let i = 0; i < 20; i++) { const x = W * (i + 0.2 + R() * 0.6) / 20; if (skip(x)) continue; tree(x, HZ - 2, 0.95 + R() * 0.75, mix(dark(green, 0.12 + R() * 0.2), sky[1], 0.1), R, R() < 0.22 ? 'poplar' : backdrop === 'hills' && R() < 0.4 ? 'pine' : 'round') }
  }
  // shafts of light from the sun, falling across the land
  const sxn = W * 0.79, syn = HZ * 0.3
  if (e.time === 'day' && e.weather === 'clear') for (let i = 0; i < 5; i++) { const a = 1.9 + i * 0.26 + R() * 0.1, wd = 0.05 + R() * 0.05, len = HZ * 2.4; const sg = c.createLinearGradient(sxn, syn, sxn + Math.cos(a) * len, syn + Math.sin(a) * len); sg.addColorStop(0, `rgba(${glow},0.24)`); sg.addColorStop(1, `rgba(${glow},0)`); c.fillStyle = sg; poly(sxn, syn, sxn + Math.cos(a - wd) * len, syn + Math.sin(a - wd) * len, sxn + Math.cos(a + wd) * len, syn + Math.sin(a + wd) * len); c.fill() }
  return live
}
function ship(x, y, s, stripe) {
  c.fillStyle = 'rgba(30,60,90,0.35)'; ell(x, y + 3 * s, 34 * s, 3 * s); c.fill()
  c.fillStyle = '#5b3d26'; c.beginPath(); c.moveTo(x - 30 * s, y - 9 * s); c.quadraticCurveTo(x - 24 * s, y + 3 * s, x - 14 * s, y + 3 * s); c.lineTo(x + 18 * s, y + 3 * s); c.quadraticCurveTo(x + 30 * s, y, x + 34 * s, y - 12 * s); c.lineTo(x + 20 * s, y - 7 * s); c.lineTo(x - 20 * s, y - 7 * s); c.closePath(); c.fill()
  c.fillStyle = '#8a6238'; c.fillRect(x - 20 * s, y - 7 * s, 40 * s, 3 * s)
  c.strokeStyle = '#4a3222'; c.lineWidth = Math.max(1.2, 2 * s); line(x - 2 * s, y - 7 * s, x - 2 * s, y - 52 * s); line(x + 14 * s, y - 7 * s, x + 14 * s, y - 38 * s)
  c.fillStyle = '#f4ecd8'; c.beginPath(); c.moveTo(x - 18 * s, y - 46 * s); c.quadraticCurveTo(x - 4 * s, y - 40 * s, x + 10 * s, y - 46 * s); c.lineTo(x + 12 * s, y - 16 * s); c.quadraticCurveTo(x - 4 * s, y - 10 * s, x - 20 * s, y - 16 * s); c.closePath(); c.fill()
  c.fillStyle = stripe; c.beginPath(); c.moveTo(x - 19 * s, y - 34 * s); c.quadraticCurveTo(x - 4 * s, y - 28 * s, x + 11 * s, y - 34 * s); c.lineTo(x + 11.4 * s, y - 27 * s); c.quadraticCurveTo(x - 4 * s, y - 21 * s, x - 19.4 * s, y - 27 * s); c.closePath(); c.fill()
  c.fillStyle = 'rgba(90,80,110,0.25)'; c.beginPath(); c.moveTo(x - 18 * s, y - 46 * s); c.quadraticCurveTo(x - 12 * s, y - 30 * s, x - 20 * s, y - 16 * s); c.quadraticCurveTo(x - 10 * s, y - 13 * s, x - 6 * s, y - 13 * s); c.quadraticCurveTo(x - 2 * s, y - 30 * s, x - 8 * s, y - 43.5 * s); c.closePath(); c.fill()
  c.fillStyle = '#f4ecd8'; poly(x + 15 * s, y - 36 * s, x + 30 * s, y - 14 * s, x + 15 * s, y - 14 * s); c.fill()
  c.fillStyle = stripe; poly(x - 2 * s, y - 52 * s, x - 12 * s, y - 49 * s, x - 2 * s, y - 46 * s); c.fill()
}

// ---------------------------------------------------------------- the ground, the road, the fence
// e also has rows, cols, ground [2], and the page's own projection: sx(x, d), sy(d), k(d)
export function paintLand(ctx, e) {
  c = ctx
  SNOWY = e.kind === 'snow' || e.weather === 'snow'; NIGHT = e.time === 'night'; WINDOWS = []
  const live = paintBehind(e)
  const { W, H, HZ, rows, cols, sx, sy, k, ground, sky, base } = e, R = rng(e.seed + 23), kind = e.kind
  const P = (x, d) => [sx(x, d), sy(d)]
  const quad = (x0, x1, d0, d1) => { c.beginPath(); c.moveTo(...P(x0, d0)); c.lineTo(...P(x1, d0)); c.lineTo(...P(x1, d1)); c.lineTo(...P(x0, d1)); c.closePath() }
  const dabs = (n, x0, x1, d0, d1, col, a, big = 1) => { for (let i = 0; i < n; i++) { const x = x0 + R() * (x1 - x0), d = d0 + R() * (d1 - d0), s = k(d) * big; c.fillStyle = rgba(R() < 0.5 ? lite(col, 0.16 + R() * 0.12) : dark(col, 0.12 + R() * 0.12), a); ell(sx(x, d), sy(d), (7 + R() * 16) * s, (2 + R() * 3.4) * s, (R() - 0.5) * 0.3); c.fill() } }
  // the land around the board
  const d0 = (HZ - sy(0)) / (sy(1) - sy(0)), dEnd = (H - sy(0)) / (sy(1) - sy(0)), around = kind === 'grass' ? dark(base, 0.14) : kind === 'snow' ? mix(base, '#9fb0d0', 0.3) : kind === 'sand' ? mix(dark(base, 0.1), '#b9a878', 0.3) : kind === 'planks' ? mix(dark(base, 0.3), '#5a626c', 0.45) : mix(dark(base, 0.1), '#5f7a44', 0.3)
  const og = c.createLinearGradient(0, HZ, 0, H); og.addColorStop(0, mix(around, sky[1], 0.22)); og.addColorStop(0.3, around); og.addColorStop(1, dark(around, 0.3))
  c.fillStyle = og; c.fillRect(0, HZ, W, H - HZ)
  dabs(260, -cols, cols * 2, d0, dEnd, around, 0.3, 1.3)
  // the road they come by
  const road = mix('#9b7b52', base, kind === 'snow' ? 0.62 : kind === 'sand' ? 0.5 : 0.2), rx0 = cols + 0.04, rx1 = cols + 0.92
  quad(rx0, rx1, d0, dEnd); fill(dark(road, 0.1))
  quad(rx0 + 0.08, rx1 - 0.1, d0, dEnd); fill(road)
  dabs(130, rx0, rx1, d0, dEnd, road, 0.4, 0.7)
  c.strokeStyle = rgba(dark(road, 0.4), 0.4); c.lineWidth = 2.5; for (const o of [0.3, 0.62]) line(...P(rx0 + o, d0), ...P(rx0 + o, dEnd))
  for (let i = 0; i < 26; i++) { const x = rx0 + 0.1 + R() * 0.72, d = d0 + R() * (dEnd - d0); c.fillStyle = dark(road, 0.3); ell(sx(x, d), sy(d), 3.2, 1.8); c.fill(); c.fillStyle = lite(road, 0.4); ell(sx(x, d) + 0.6, sy(d) - 0.6, 1.8, 0.9); c.fill() }

  // the board: the pack's two colours as a soft chequer, brighter toward the viewer
  for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
    const t = (r + 0.5) / rows, odd = (r + col) % 2, cc = mix(odd ? lite(ground[1], 0.05 + 0.1 * t) : mix(ground[0], '#2b3a1a', 0.05 * (1 - t)), sky[1], 0.07 * (1 - t))
    quad(col, col + 1, r, r + 1); fill(cc)
  }
  c.save(); quad(0, cols, 0, rows); c.clip()
  const cells = []
  for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {                 // each cell's colour is brushed a little way over its edges
    const t = (r + 0.5) / rows, odd = (r + col) % 2, cc = mix(odd ? lite(ground[1], 0.05 + 0.1 * t) : mix(ground[0], '#2b3a1a', 0.05 * (1 - t)), sky[1], 0.07 * (1 - t))
    cells.push([r, col, cc])
  }
  for (const [r, col, cc] of cells) for (let i = 0; i < 10; i++) {
    const side = i % 4, u = R(), x = col + (side === 0 ? 0 : side === 1 ? 1 : u), d = r + (side === 2 ? 0 : side === 3 ? 1 : u), s = k(d)
    c.fillStyle = rgba(cc, 0.55); ell(sx(x, d), sy(d), (side < 2 ? 4 + R() * 5 : 9 + R() * 12) * s, side < 2 ? 5 + R() * 6 : 2.2 + R() * 2.6, (R() - 0.5) * 0.5); c.fill()
  }
  dabs(rows * cols * 9, 0, cols, 0, rows, base, 0.2)
  for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {                 // each cell keeps a soft lit middle, so the grid still reads
    const [x, y] = P(col + 0.5, r + 0.52); c.fillStyle = rgba(lite(ground[(r + col) % 2], 0.4), 0.16); ell(x, y, 30 * k(r + 0.5), 17); c.fill()
  }
  if (kind === 'stone') {                      // setts
    for (let r = 0; r < rows * 4; r++) { const d = r / 4, n = cols * 3; for (let i = 0; i < n; i++) { const x = (i + (r % 2) * 0.5) / 3; if (x >= cols) continue; const [px, py] = P(x + 0.04, d + 0.04), w = k(d) * 84 / 3 - 3; c.strokeStyle = rgba(dark(base, 0.5), 0.22); c.lineWidth = 1.2; c.beginPath(); c.roundRect(px, py, w, 62 / 4 - 3, 3.5); c.stroke(); if (R() < 0.22) { c.fillStyle = rgba(R() < 0.5 ? lite(base, 0.4) : dark(base, 0.3), 0.2); c.fill() } } }
  } else if (kind === 'planks') {              // boards laid along the lanes, with butt joints and nails
    for (let r = 0; r < rows * 3; r++) {
      const d = r / 3
      c.strokeStyle = rgba(dark(base, 0.6), 0.4); c.lineWidth = 1.6; line(...P(0, d), ...P(cols, d))
      c.strokeStyle = rgba(lite(base, 0.5), 0.22); c.lineWidth = 1; line(sx(0, d), sy(d) + 1.8, sx(cols, d), sy(d) + 1.8)
      for (let x = ((r * 7) % 5) * 0.45 + 0.3; x < cols; x += 1.7 + ((r * 13) % 4) * 0.35) {
        c.strokeStyle = rgba(dark(base, 0.65), 0.45); c.lineWidth = 1.4; line(...P(x, d), ...P(x, d + 1 / 3))
        c.fillStyle = rgba(dark(base, 0.75), 0.6); for (const o of [-0.06, 0.06]) { const [px, py] = P(x + o, d + 0.1); circ(px, py, 1.1); c.fill(); const [qx, qy] = P(x + o, d + 0.25); circ(qx, qy, 1.1); c.fill() }
      }
      for (let i = 0; i < cols; i++) { const x = R() * cols, [px, py] = P(x, d + 0.08 + R() * 0.2); c.strokeStyle = rgba(dark(base, 0.5), 0.25); c.lineWidth = 1; line(px, py, px + 14 + R() * 26, py + R() * 2 - 1) }
    }
  } else if (kind === 'sand') {                // wind ripples
    for (let i = 0; i < rows * cols * 3; i++) { const x = R() * cols, d = R() * rows, [px, py] = P(x, d), w = 10 + R() * 18; c.strokeStyle = rgba(i % 2 ? dark(base, 0.4) : lite(base, 0.5), 0.3); c.lineWidth = 1.2; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + w / 2, py - 2.5, px + w, py); c.stroke() }
  } else if (kind === 'snow') {                // drifts: a blue shade under a white crest
    for (let i = 0; i < rows * cols * 2.5; i++) { const x = R() * cols, d = R() * rows, [px, py] = P(x, d), w = (12 + R() * 22) * k(d); c.fillStyle = rgba('#7f93c4', 0.16); ell(px, py + 2, w, 3.2); c.fill(); c.fillStyle = 'rgba(255,255,255,0.5)'; ell(px - 1, py, w * 0.9, 2.2); c.fill() }
    for (let i = 0; i < rows * cols * 2; i++) { const [px, py] = P(R() * cols, R() * rows); c.fillStyle = 'rgba(255,255,255,0.9)'; circ(px, py, 0.9); c.fill() }
  } else if (kind === 'earth') {
    for (let i = 0; i < rows * cols * 2; i++) { const x = R() * cols, d = R() * rows, [px, py] = P(x, d); c.strokeStyle = rgba(dark(base, 0.45), 0.3); c.lineWidth = 1.2; line(px, py, px + 6 + R() * 8, py + R() * 3 - 1, px + 12 + R() * 8, py + R() * 5 - 3) }
  }
  c.restore()
  // lanes: a soft dark seam with a light edge under it
  for (let r = 0; r <= rows; r++) { c.strokeStyle = rgba(dark(base, 0.6), r === 0 || r === rows ? 0.4 : 0.2); c.lineWidth = 2.5; line(...P(0, r), ...P(cols, r)); if (r < rows) { c.strokeStyle = rgba(lite(base, 0.5), 0.16); c.lineWidth = 1.5; line(sx(0, r), sy(r) + 2.5, sx(cols, r), sy(r) + 2.5) } }
  c.strokeStyle = rgba(dark(base, 0.6), 0.35); c.lineWidth = 2.5; line(...P(cols, 0), ...P(cols, rows))
  // small things on the ground, the same every frame
  const N = rows * cols
  for (let i = 0; i < N * 3.2; i++) {
    const out = i % 4 === 0, x = out ? (R() < 0.5 ? -0.3 - R() * 1.6 : cols + 1 + R() * 1.2) : R() * cols, d = out ? d0 + R() * (dEnd - d0) : 0.06 + R() * (rows - 0.1), [px, py] = P(x, d), s = k(d)
    if (out && (kind === 'snow' || kind === 'sand')) { c.fillStyle = rgba(dark(around, 0.25), 0.3); ell(px, py + 1.5, 9 * s, 2.6 * s); c.fill(); c.fillStyle = rgba(lite(around, 0.5), 0.6); ell(px - 1, py, 8 * s, 2 * s); c.fill() }
    else if (out && kind === 'planks') { if (i % 3 === 0) { c.fillStyle = rgba(dark(around, 0.4), 0.5); ell(px, py, 3.4 * s, 1.8 * s); c.fill() } }
    else if (kind === 'snow') { if (i % 3 === 0) { c.lineCap = 'round'; c.strokeStyle = '#8a7a5a'; c.lineWidth = 1.3 * s; line(px - 2 * s, py, px - 4 * s, py - 6 * s); line(px, py, px + 0.5, py - 8 * s); line(px + 2 * s, py, px + 4.5 * s, py - 5 * s); c.lineCap = 'butt'; c.fillStyle = '#ffffff'; ell(px, py + 0.5, 5 * s, 1.6 * s); c.fill() } }
    else if (kind === 'sand') { if (i % 3) { c.fillStyle = dark(base, 0.3); ell(px, py, 2.6 * s, 1.5 * s); c.fill(); c.fillStyle = lite(base, 0.5); ell(px + 0.5, py - 0.6, 1.5 * s, 0.8 * s); c.fill() } else { c.fillStyle = i % 2 ? '#f6ead8' : '#e8b8a0'; c.beginPath(); c.arc(px, py, 2.6 * s, Math.PI, 0); c.closePath(); c.fill(); c.strokeStyle = rgba(dark(base, 0.6), 0.6); c.lineWidth = 0.8; c.stroke() } }
    else if (kind === 'planks') { if (i % 6 === 0) { c.fillStyle = rgba(dark(base, 0.6), 0.35); ell(px, py, 3 * s, 1.5 * s); c.fill() } }
    else if (kind === 'grass' || out) {
      const gc = out ? around : base
      c.lineCap = 'round'; c.strokeStyle = dark(gc, 0.3); c.lineWidth = 1.6 * s; line(px - 3 * s, py, px - 5 * s, py - 6 * s); line(px + 3 * s, py, px + 5.5 * s, py - 5 * s)
      c.strokeStyle = lite(gc, 0.3); line(px, py, px - 0.5, py - 8.5 * s); line(px + 1.5 * s, py, px + 3 * s, py - 6.5 * s); c.lineCap = 'butt'
    } else if (kind === 'earth') {
      if (i % 3) { c.fillStyle = dark(base, 0.3); ell(px, py, 3.4 * s, 2 * s); c.fill(); c.fillStyle = lite(base, 0.4); ell(px + 0.6, py - 0.7, 2 * s, 1 * s); c.fill() }
      else { c.lineCap = 'round'; c.strokeStyle = '#b3a05a'; c.lineWidth = 1.4 * s; line(px - 3 * s, py, px - 5 * s, py - 6 * s); line(px, py, px, py - 8 * s); line(px + 3 * s, py, px + 5 * s, py - 6 * s); c.lineCap = 'butt' }
    } else if (i % 5 === 0) { c.fillStyle = rgba('#6f8f4a', 0.55); ell(px, py, 5 * s, 2 * s); c.fill() }
  }
  if (kind === 'grass') for (let i = 0; i < N * 0.9; i++) {                            // flowers
    const [px, py] = P(R() * cols, 0.1 + R() * (rows - 0.2)), col = ['#fff8e8', '#ffe27a', '#f6b8c8', '#d8c8ff'][i % 4]
    c.fillStyle = col; for (let j = 0; j < 4; j++) { circ(px + Math.cos(j * 1.57) * 1.9, py + Math.sin(j * 1.57) * 1.4, 1.5); c.fill() } c.fillStyle = '#e0962a'; circ(px, py, 1); c.fill()
  }
  // shade under the hedge, then the fence and the village's stores behind it
  const sh = c.createLinearGradient(0, HZ, 0, HZ + 30); sh.addColorStop(0, 'rgba(30,24,44,0.42)'); sh.addColorStop(1, 'rgba(30,24,44,0)'); c.fillStyle = sh; c.fillRect(0, HZ, W, 30)
  stores(e, R)
  fence(e)
  // the hour: one tint laid over everything painted so far, then the lit windows
  const tint = { night: ['#101a4a', 0.5], dusk: ['#ff8a4a', 0.18], dawn: ['#ffb0c0', 0.14] }[e.time]
  if (tint) { c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = rgba(tint[0], tint[1]); c.fillRect(0, 0, W, H); c.restore() }
  if (e.weather === 'fog' || e.weather === 'rain') { c.save(); c.globalCompositeOperation = 'source-atop'; const fg = c.createLinearGradient(0, HZ - 60, 0, HZ + 80); fg.addColorStop(0, rgba(sky[1], e.weather === 'fog' ? 0.75 : 0.4)); fg.addColorStop(1, rgba(sky[1], e.weather === 'fog' ? 0.12 : 0.05)); c.fillStyle = fg; c.fillRect(0, 0, W, H); c.restore() }
  if (NIGHT || e.time === 'dusk') for (const [x, y, w] of WINDOWS) { const wg = c.createRadialGradient(x, y, 1, x, y, w * 2.6); wg.addColorStop(0, 'rgba(255,214,120,0.55)'); wg.addColorStop(1, 'rgba(255,214,120,0)'); c.fillStyle = wg; c.fillRect(x - w * 3, y - w * 3, w * 6, w * 6); c.fillStyle = '#ffe08a'; c.fillRect(x - w / 2, y - w * 0.47, w, w * 0.94); c.fillStyle = '#fff6c8'; c.fillRect(x - w / 2, y - w * 0.47, w * 0.44, w * 0.94) }
  return live
}
function stores(e, R) {
  const { sx, sy, k, rows } = e
  const at = (x, d, fn) => { const s = k(d) * 0.95; c.save(); c.translate(sx(x, d), sy(d)); c.scale(s, s); c.fillStyle = 'rgba(30,20,40,0.28)'; ell(0, 1, 22, 6); c.fill(); fn(); c.restore() }
  const crate = (x = 0) => { c.fillStyle = '#8a6238'; c.fillRect(x - 12, -22, 24, 22); c.fillStyle = '#b78a52'; c.fillRect(x - 6, -22, 18, 22); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(x - 12, -22, 24, 22); c.lineWidth = 1.5; line(x - 12, -22, x + 12, 0); line(x - 12, -11, x + 12, -11) }
  const sack = (x = 0) => { c.beginPath(); c.moveTo(x - 10, 0); c.quadraticCurveTo(x - 14, -16, x - 4, -21); c.lineTo(x - 6, -26); c.lineTo(x + 6, -26); c.lineTo(x + 4, -21); c.quadraticCurveTo(x + 14, -16, x + 10, 0); c.closePath(); c.fillStyle = '#cdb27c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.fillStyle = '#e6d2a2'; ell(x + 3, -11, 3.4, 6.5, 0.2); c.fill(); c.strokeStyle = '#8a5e30'; c.lineWidth = 2; line(x - 5, -21, x + 5, -21) }
  const cask = (x = 0) => { c.beginPath(); c.moveTo(x - 10, -27); c.lineTo(x + 10, -27); c.quadraticCurveTo(x + 16, -13, x + 10, 0); c.lineTo(x - 10, 0); c.quadraticCurveTo(x - 16, -13, x - 10, -27); c.closePath(); c.fillStyle = '#8a5a34'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.fillStyle = '#b57e4a'; ell(x + 4, -13, 4, 11); c.fill(); c.strokeStyle = '#5d6270'; c.lineWidth = 2.5; line(x - 12, -20, x + 12, -20); line(x - 12, -7, x + 12, -7) }
  const sets = [() => { crate(-8); sack(12) }, () => { cask(-9); cask(11) }, () => { sack(-10); crate(10) }, () => { cask(-10); sack(9) }, () => { crate(-10); crate(8); c.save(); c.translate(-1, -22); crate(0); c.restore() }]
  for (let r = 0; r < rows; r++) at(-0.92 - (r % 2) * 0.28, r + 0.5 + (r % 2) * 0.12, sets[(r + (e.seed % 3)) % sets.length])
}
function fence(e) {
  const { sx, sy, k, rows } = e, X = -0.2, wood = mix(e.st.palette.wood, '#8c6234', 0.35), woodL = lite(wood, 0.4)
  for (const [h, w] of [[13, 3.5], [27, 3.5]]) { c.strokeStyle = INK; c.lineWidth = w + 2.6; line(sx(X, -0.1), sy(-0.1) - h * k(0), sx(X, rows + 0.1), sy(rows + 0.1) - h * k(rows)); c.strokeStyle = wood; c.lineWidth = w; line(sx(X, -0.1), sy(-0.1) - h * k(0), sx(X, rows + 0.1), sy(rows + 0.1) - h * k(rows)) }
  for (let i = 0; i <= rows * 3; i++) {
    const d = i / 3 - 0.02, s = k(d), x = sx(X, d), y = sy(d) + 2, h = (36 + (i * 7 % 5)) * s
    c.fillStyle = 'rgba(30,20,40,0.25)'; ell(x + 4, y, 7 * s, 2.4 * s); c.fill()
    c.beginPath(); c.moveTo(x - 4.6 * s, y); c.lineTo(x - 4.6 * s, y - h + 6 * s); c.lineTo(x, y - h); c.lineTo(x + 4.6 * s, y - h + 6 * s); c.lineTo(x + 4.6 * s, y); c.closePath(); c.fillStyle = wood; c.fill()
    c.fillStyle = woodL; c.fillRect(x + 0.4 * s, y - h + 5 * s, 3 * s, h - 6 * s)
    c.beginPath(); c.moveTo(x - 4.6 * s, y); c.lineTo(x - 4.6 * s, y - h + 6 * s); c.lineTo(x, y - h); c.lineTo(x + 4.6 * s, y - h + 6 * s); c.lineTo(x + 4.6 * s, y); c.closePath(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke()
    if (SNOWY) { c.fillStyle = '#f4f8ff'; c.beginPath(); c.moveTo(x - 5 * s, y - h + 7 * s); c.lineTo(x, y - h - 1.5 * s); c.lineTo(x + 5 * s, y - h + 7 * s); c.quadraticCurveTo(x, y - h + 3 * s, x - 5 * s, y - h + 7 * s); c.fill() }
  }
}

// ---------------------------------------------------------------- foliage along the bottom, and the vignette
export function paintFront(ctx, e) {
  c = ctx
  const { W, H, base, HZ } = e, R = rng(e.seed + 41), kind = e.kind, bare = kind === 'snow' || kind === 'sand' || kind === 'planks'
  const col = kind === 'grass' ? dark(base, 0.42) : kind === 'snow' ? '#e9f0fb' : kind === 'sand' ? mix(dark(base, 0.35), '#7f8a4a', 0.5) : kind === 'planks' ? dark(base, 0.62) : mix(dark(base, 0.5), '#3f5a30', 0.5)
  if (kind === 'snow') for (let x = -30; x < W + 30; x += 38 + R() * 40) { const w = 44 + R() * 50, h = 9 + R() * 10; c.fillStyle = '#b9c8e6'; ell(x + 5, H + 3, w, h + 2); c.fill(); c.fillStyle = col; ell(x, H + 4, w, h); c.fill() }
  if (kind === 'planks') { c.fillStyle = col; c.fillRect(0, H - 7, W, 8); c.fillStyle = lite(col, 0.25); c.fillRect(0, H - 7, W, 2); for (let x = 30; x < W; x += 120) { c.fillStyle = col; c.fillRect(x - 5, H - 22, 10, 22); c.fillStyle = lite(col, 0.3); c.fillRect(x - 5, H - 22, 10, 3) } }
  if (kind !== 'planks') for (let x = -6; x < W + 6; x += (bare ? 22 : 4) + R() * (bare ? 30 : 5)) {
    const h = 8 + R() * 13 + (x < 90 || x > W - 90 ? 12 * (1 - Math.min(x, W - x) / 90) : 0), lean = (R() - 0.5) * 9
    c.beginPath(); c.moveTo(x - 3.4, H + 2); c.quadraticCurveTo(x - 1 + lean * 0.3, H - h * 0.6, x + lean, H - h); c.quadraticCurveTo(x + 2 + lean * 0.3, H - h * 0.5, x + 3.4, H + 2); c.closePath(); c.fillStyle = R() < 0.28 ? lite(col, 0.2) : col; c.fill()
  }
  if (!bare) for (let i = 0; i < W / 70; i++) { const x = R() * W, y = H - 6 - R() * 7, fc = ['#fff4d8', '#ffd76a', '#f2a6bc'][i % 3]; c.strokeStyle = col; c.lineWidth = 1.5; line(x, H, x, y); c.fillStyle = fc; for (let j = 0; j < 5; j++) { circ(x + Math.cos(j * 1.26) * 2.6, y + Math.sin(j * 1.26) * 2.6, 1.9); c.fill() } c.fillStyle = '#d9862a'; circ(x, y, 1.5); c.fill() }
  const vg = c.createRadialGradient(W / 2, H * 0.52, H * 0.45, W / 2, H * 0.52, Math.hypot(W, H) * 0.56); vg.addColorStop(0, 'rgba(34,20,44,0)'); vg.addColorStop(1, `rgba(${e.time === 'night' ? '8,10,40,0.5' : '34,20,44,0.26'})`)
  c.fillStyle = vg; c.fillRect(0, 0, W, H)
  if (e.time === 'day') { const wm = c.createLinearGradient(0, 0, 0, HZ); wm.addColorStop(0, 'rgba(255,214,150,0.07)'); wm.addColorStop(1, 'rgba(255,214,150,0)'); c.fillStyle = wm; c.fillRect(0, 0, W, HZ) }
  if (e.weather === 'fog') { const fg = c.createLinearGradient(0, 0, 0, H); fg.addColorStop(0, rgba(e.sky[1], 0.1)); fg.addColorStop(0.3, rgba(e.sky[1], 0.34)); fg.addColorStop(1, rgba(e.sky[1], 0.08)); c.fillStyle = fg; c.fillRect(0, 0, W, H) }
}
