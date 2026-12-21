// Makes arts/snow_wall.png, the one picture sheet the shipped art uses (arts/field_frostnight.json,
// the Shield). It is drawn by this code, with no library and no outside file:  node make_test_image.mjs
// Three frames of 144 x 160 px side by side: 0 = whole, 1 = hit, 2 = broken.
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'

const FW = 144, FH = 160, N = 3, W = FW * N, H = FH, SS = 3
const buf = new Float32Array(W * SS * H * SS * 4)                 // r g b a, premultiplied, supersampled
function px(x, y, [r, g, b], a = 1) {
  if (x < 0 || y < 0 || x >= W * SS || y >= H * SS) return
  const i = (y * W * SS + x) * 4, k = 1 - a
  buf[i] = r * a + buf[i] * k; buf[i + 1] = g * a + buf[i + 1] * k; buf[i + 2] = b * a + buf[i + 2] * k; buf[i + 3] = a + buf[i + 3] * k
}
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
function poly(pts, col, a = 1) {                                  // even-odd scanline fill, points in frame pixels
  const c = hex(col), ys = pts.filter((_, i) => i % 2).map((v) => v * SS), n = pts.length / 2
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const xs = []
    for (let i = 0; i < n; i++) {
      const x0 = pts[i * 2] * SS, y0 = pts[i * 2 + 1] * SS, x1 = pts[((i + 1) % n) * 2] * SS, y1 = pts[((i + 1) % n) * 2 + 1] * SS
      if ((y0 <= y + 0.5) !== (y1 <= y + 0.5)) xs.push(x0 + (y + 0.5 - y0) * (x1 - x0) / (y1 - y0))
    }
    xs.sort((p, q) => p - q)
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) px(x, y, c, a)
  }
}
const ell = (cx, cy, rx, ry, col, a = 1) => { const p = []; for (let i = 0; i < 40; i++) p.push(cx + Math.cos(i / 40 * 6.2832) * rx, cy + Math.sin(i / 40 * 6.2832) * ry); poly(p, col, a) }
const box = (x, y, w, h, r, col, a = 1) => {                      // a block with rounded corners
  const p = []
  for (const [cx, cy, a0] of [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]]) for (let i = 0; i <= 6; i++) p.push(cx + Math.cos(a0 + i / 6 * Math.PI / 2) * r, cy + Math.sin(a0 + i / 6 * Math.PI / 2) * r)
  poly(p, col, a)
}
const line = (x0, y0, x1, y1, w, col) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2; poly([x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny], col) }

const INK = '#1d2547', SNOW = '#f4f8ff', SHADE = '#b4c4e6', ICE = '#8fd4ee', DEEP = '#7f93c4'
function block(ox, x, y, w, h, hit) {                             // one block of packed snow: ink edge, shaded left, lit top
  box(ox + x - 3, y - 3, w + 6, h + 6, 9, INK)
  box(ox + x, y, w, h, 7, hit ? '#ffffff' : SHADE)
  box(ox + x + w * 0.22, y, w * 0.78, h, 7, SNOW)
  box(ox + x + 6, y + h - 9, w - 12, 5, 2, DEEP, 0.35)
  box(ox + x + w * 0.3, y + 4, w * 0.5, 4, 2, '#ffffff')
}
function wall(ox, hit) {
  ell(ox + 72, 148, 62, 9, '#0c1230', 0.3)                        // a shadow on the snow
  ell(ox + 72, 144, 60, 10, INK); ell(ox + 72, 142, 57, 8, SNOW)  // the drift it stands in
  for (const [x, y, w, h] of [[16, 104, 52, 34], [72, 104, 56, 34], [26, 68, 44, 34], [74, 68, 44, 34], [18, 34, 50, 32], [72, 30, 52, 36]]) block(ox, x, y, w, h, hit)
  for (const [x, l] of [[30, 16], [52, 10], [88, 18], [110, 12]]) { poly([ox + x - 5, 140, ox + x, 140 + l * 0.0 - 0, ox + x + 5, 140], SNOW); poly([ox + x - 4, 66, ox + x, 66 + l, ox + x + 4, 66], ICE) }   // icicles under the top course
  poly([ox + 96, 30, ox + 96, 4, ox + 99, 4, ox + 99, 30], INK); poly([ox + 99, 5, ox + 124, 11, ox + 99, 19], '#2f5fb8'); poly([ox + 99, 5, ox + 124, 11, ox + 99, 11], '#5a8ae0')   // a small pennant
  if (hit) { line(ox + 60, 36, ox + 70, 64, 3, INK); line(ox + 70, 64, ox + 62, 84, 3, INK); line(ox + 62, 84, ox + 74, 108, 3, INK); line(ox + 70, 64, ox + 84, 70, 2.4, INK) }
}
function rubble(ox) {
  ell(ox + 72, 148, 64, 9, '#0c1230', 0.3)
  ell(ox + 72, 140, 62, 14, INK); ell(ox + 72, 138, 59, 12, SNOW); ell(ox + 60, 141, 40, 6, SHADE)
  for (const [x, y, w, h] of [[20, 112, 40, 26], [84, 116, 36, 22], [52, 98, 38, 26]]) block(ox, x, y, w, h, false)
  for (const [x, y, r] of [[24, 100, 6], [118, 106, 5], [98, 96, 7], [44, 88, 4]]) { ell(ox + x, y, r + 2.5, r + 2.5, INK); ell(ox + x, y, r, r, SNOW) }
}
wall(0, false); wall(FW, true); rubble(FW * 2)

// box-filter down to the real size, un-premultiply, and write a PNG (RGBA, 8 bit)
const raw = Buffer.alloc((W * 4 + 1) * H)
for (let y = 0; y < H; y++) {
  raw[y * (W * 4 + 1)] = 0
  for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, a = 0
    for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) { const k = ((y * SS + j) * W * SS + x * SS + i) * 4; r += buf[k]; g += buf[k + 1]; b += buf[k + 2]; a += buf[k + 3] }
    const o = y * (W * 4 + 1) + 1 + x * 4
    raw[o] = a ? Math.round(r / a) : 0; raw[o + 1] = a ? Math.round(g / a) : 0; raw[o + 2] = a ? Math.round(b / a) : 0; raw[o + 3] = Math.round(a / (SS * SS) * 255)
  }
}
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcTable[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]) }
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
writeFileSync(new URL('./arts/snow_wall.png', import.meta.url), png)
console.log(`arts/snow_wall.png: ${W}x${H} px, ${N} frames of ${FW}x${FH}, ${png.length} bytes`)
