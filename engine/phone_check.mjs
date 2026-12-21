// Checks the game on a phone-sized touch screen, upright and sideways, in headless Chromium:
//   flock /tmp/claude-1000/browser.lock node phone_check.mjs <url> <outDir>
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('/home/startcloud/sh-work/newui/e2e/node_modules/playwright-core')
const [url, out] = process.argv.slice(2)
const b = await chromium.launch()
let bad = 0
const check = (name, ok, detail = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!ok) bad++ }
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'
for (const [name, w, h] of [['upright', 390, 844], ['sideways', 844, 390], ['small sideways', 667, 375]]) {
  console.log(`--- phone ${name} ${w}x${h}`)
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA })
  const p = await ctx.newPage()
  const errors = []
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  p.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)))
  const stats = () => p.evaluate(() => window.STATS)
  const tapCell = async (row, col) => p.touchscreen.tap(...await p.evaluate(([r, c]) => window.GAME.cellPoint(r, c), [row, col]))
  for (const id of ['field', 'odd']) {
    await p.goto(`${url}?seed=1&pack=${id}`, { waitUntil: 'load' })
    await p.waitForFunction(() => (document.title === 'Lane defense' && window.STATS && window.PHONE) || document.title === 'error', null, { timeout: 90000 })
    await p.waitForTimeout(500)
    const lay = await p.evaluate(() => { const r = document.getElementById('c').getBoundingClientRect(), u = document.getElementById('units')
      return { phone: document.body.classList.contains('phone'), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: innerWidth, h: innerHeight,
        pageWider: document.documentElement.scrollWidth > innerWidth + 1, unitsScroll: u.scrollWidth > u.clientWidth + 1, buttons: [...u.children].length,
        cardH: Math.round(u.children[0].getBoundingClientRect().height), cardW: Math.round(u.children[0].getBoundingClientRect().width) } })
    check(`${id}: phone layout is on and the page is no wider than the screen`, lay.phone && !lay.pageWider && lay.left >= 0 && lay.right <= lay.w + 1, JSON.stringify(lay))
    check(`${id}: the whole board is on screen without scrolling`, lay.top >= 0 && lay.bottom <= lay.h + 1, `board from ${lay.top} to ${lay.bottom} of ${lay.h} px, ${lay.right - lay.left} px wide`)
    check(`${id}: unit cards are big enough for a finger`, lay.cardH >= 28 && lay.cardW >= 40, `${lay.cardW}x${lay.cardH} px, ${lay.buttons} cards${lay.unitsScroll ? ', bar scrolls sideways' : ''}`)
    // taps: place in a near and a far corner, pick another unit by tapping its card, coin, remove
    await tapCell(2, 0); await p.waitForTimeout(150)
    const s1 = await stats()
    check(`${id}: a tap places a unit and starts the day and the sound`, s1.units === 1 && !s1.paused && s1.sound.started, JSON.stringify({ units: s1.units, paused: s1.paused, sound: s1.sound.started }))
    await p.locator('#units button').nth(1).tap(); await tapCell(0, 8); await p.waitForTimeout(150)
    const where = await p.evaluate(() => window.GAME.state.units.map((u) => [u.kind, u.row, u.col]))
    check(`${id}: tapping a card picks it; a tap in the far corner lands in the right cell`, where.length === 2 && where[1][1] === 0 && where[1][2] === 8 && where[1][0] !== where[0][0], JSON.stringify(where))
    await p.evaluate(() => window.GAME.setSpeed(4)); await p.waitForFunction(() => window.STATS.drops > 0, null, { timeout: 30000 }); await p.evaluate(() => window.GAME.setSpeed(1))
    await p.locator('#pause').tap(); const before = await stats(); await p.screenshot({ path: `${out}/phone_${name.replace(' ', '_')}_${id}.png` }); await p.locator('#pause').tap()
    await p.touchscreen.tap(...await p.evaluate(() => window.GAME.dropPoint())); await p.waitForTimeout(150)
    const after = await stats()
    check(`${id}: a tap on a coin picks it up`, after.grain > before.grain && after.units === before.units, `${before.grain} -> ${after.grain}`)
    await p.locator('#removetool').tap(); await tapCell(0, 8); await p.waitForTimeout(150)
    const s2 = await stats()
    check(`${id}: Remove, then a tap, takes the unit away and switches Remove off`, s2.units === 1 && !(await p.evaluate(() => window.PHONE.removing)), `units ${s2.units}`)
    await p.evaluate(() => { window.GAME.state.grain = 500 })      // enough to buy the second unit of this check
    await tapCell(4, 3); await p.waitForTimeout(100); const s3 = await stats()
    const pt = await p.evaluate(() => window.GAME.cellPoint(2, 0))
    const cdp = await ctx.newCDPSession(p)                       // a real press and hold: finger down, 700 ms, finger up
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pt[0], y: pt[1] }] }); await p.waitForTimeout(700)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(200)
    const left = await p.evaluate(() => window.GAME.state.units.map((u) => [u.row, u.col]))
    check(`${id}: press and hold removes that unit and does not place another`, s3.units === 2 && left.length === 1 && left[0][0] === 4 && left[0][1] === 3, JSON.stringify(left))
  }
  check('no page errors', errors.length === 0, errors.join(' | '))
  await ctx.close()
}
// a desktop window must be untouched by the phone files
{
  const p = await (await b.newContext({ viewport: { width: 1000, height: 800 } })).newPage()
  await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => document.title === 'Lane defense' && window.PHONE, null, { timeout: 90000 })
  const d = await p.evaluate(() => ({ phone: document.body.classList.contains('phone'), removeHidden: document.getElementById('removetool').hidden, story: getComputedStyle(document.getElementById('story')).display }))
  check('desktop: phone layout stays off', !d.phone && d.removeHidden && d.story !== 'none', JSON.stringify(d))
}
// and the game must still start when the phone files are missing
{
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage()
  await p.route('**/phone.js', (r) => r.fulfill({ status: 404, body: '' })); await p.route('**/phone.css', (r) => r.fulfill({ status: 404, body: '' }))
  await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => (document.title === 'Lane defense' && window.STATS) || document.title === 'error', null, { timeout: 90000 })
  await p.touchscreen.tap(...await p.evaluate(() => window.GAME.cellPoint(2, 0))); await p.waitForTimeout(150)
  check('without phone.js and phone.css the game still starts and takes a tap', (await p.title()) === 'Lane defense' && (await p.evaluate(() => window.STATS.units)) === 1 && !(await p.evaluate(() => !!window.PHONE)))
}
await b.close()
console.log(bad ? `${bad} FAILED` : 'all phone checks passed')
process.exit(bad ? 1 : 0)
