// Opens the page in headless Chromium and checks it end to end:
//   the shipped packs by hand (buttons, a click, a key, pause) and by the plain player at speed 4;
//   a pack file and a broken pack file loaded through the page's own file picker.
//   flock /tmp/claude-1000/browser.lock node shot.mjs <url> <outDir>
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('/home/startcloud/sh-work/newui/e2e/node_modules/playwright-core')
const [url, out] = process.argv.slice(2)
const b = await chromium.launch()
const p = await (await b.newContext({ viewport: { width: 1000, height: 800 } })).newPage()
const errors = []
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
p.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)))
const stats = () => p.evaluate(() => window.STATS)
await p.goto(url, { waitUntil: 'load' })
await p.waitForFunction(() => (document.title === 'Lane defense' && window.STATS) || document.title === 'error', null, { timeout: 30000 })
console.log('packs offered:', (await p.locator('#packs button').allInnerTexts()).join(' | '))

const cell = (row, col) => p.evaluate(([r, c]) => window.GAME.cellPoint(r, c), [row, col])
// the plain player from judge.js, run inside the page through the same call a click makes
const playFast = (id) => p.evaluate(async (id) => {
  const { makeBot } = await import('./judge.js')
  window.GAME.start(id); window.GAME.setSpeed(4)
  clearInterval(window.BOT)
  const s0 = window.GAME.state, bot = makeBot(s0.pack)
  // the bot calls the engine's place(); the first unit goes through the page so the day starts
  window.BOT = setInterval(() => { if (window.GAME.state === s0) bot(s0) }, 50)
  const first = Object.keys(s0.pack.defenders)[0]
  window.GAME.place(first, 0, 0)
}, id)
const playAndShoot = async (id, at) => {
  await playFast(id)
  await p.waitForFunction((t) => window.STATS.time > t || window.STATS.status !== 'play', at, { timeout: 150000 })
  await p.screenshot({ path: `${out}/${id}_mid.png` })
  await p.waitForFunction(() => window.STATS.status !== 'play', null, { timeout: 150000 })
  await p.screenshot({ path: `${out}/${id}_end.png` })
  console.log(`${id} played out:`, JSON.stringify(await stats()), '| code faults:', JSON.stringify(await p.evaluate(() => window.GAME.state.scriptErrors)))
}

console.log('sound before any click:', JSON.stringify((await stats()).sound))
for (const id of ['field', 'ford', 'odd']) {
  await p.click(`#packs button[data-pack="${id}"]`)
  const names = (await p.locator('#units button').allInnerTexts()).map((t) => t.replace(/\n+/g, ' ')).join(' | ')
  const box = await p.locator('#c').boundingBox(); if (box.y + box.height > 800) console.log(`!! ${id}: the board ends at ${Math.round(box.y + box.height)} px, below an 800 px window`)
  await p.mouse.click(...await cell(2, 0))
  await p.keyboard.press('2')
  await p.mouse.move(...await cell(2, 3)); await p.waitForTimeout(300)
  const a = await stats()
  await p.click('#pause'); await p.waitForTimeout(200); const paused = (await stats()).paused
  await p.keyboard.press(' '); await p.waitForTimeout(200); const resumed = !(await stats()).paused
  // a coin: wait for one, see that the currency has not moved, click it for real, see it paid
  await p.evaluate(() => window.GAME.setSpeed(4))
  await p.waitForFunction(() => window.STATS.drops > 0, null, { timeout: 30000 })
  await p.evaluate(() => window.GAME.setSpeed(1)); await p.click('#pause')
  const before = await stats(); await p.screenshot({ path: `${out}/${id}_coin.png` })
  await p.keyboard.press(' ')
  await p.mouse.click(...await p.evaluate(() => window.GAME.dropPoint())); await p.waitForTimeout(150)
  const after = await stats()
  console.log(`${id} by hand: [${names}] units ${a.units}, picked ${a.pick}, pause ${paused}, resume ${resumed}; coin: ${before.grain} with ${before.drops} lying -> ${after.grain} with ${after.drops} lying, units still ${after.units}; ${await p.locator('#report').innerText()}`)
  console.log(`${id} sound:`, JSON.stringify((await stats()).sound), '| rendered calm:', JSON.stringify(await p.evaluate(() => window.GAME.loudness(false))), '| in a fight:', JSON.stringify(await p.evaluate(() => window.GAME.loudness(true))))
  await playAndShoot(id, id === 'ford' ? 165 : 200)
}

// a pack file through the file picker: a third story the page has never seen
await p.setInputFiles('#file', 'packs_extra/harbour.json'); await p.waitForFunction(() => window.STATS.pack === 'harbour', null, { timeout: 40000 })
let st = await stats()
console.log('after loading harbour.json:', JSON.stringify({ pack: st.pack, packs: st.packs }), '|', await p.locator('#title').innerText(), '|', await p.locator('#grain').innerText(), '|', await p.locator('#report').innerText())
console.log('board:', JSON.stringify(await p.evaluate(() => ({ rows: window.GAME.state.rows, cols: window.GAME.state.cols, canvas: [document.getElementById('c').width, document.getElementById('c').height] }))))
{ const pt = await cell(3, 9); await p.mouse.click(...pt); await p.waitForTimeout(150); console.log('click on the far corner cell (3, 9) placed at:', JSON.stringify(await p.evaluate(() => window.GAME.state.units.map((u) => [u.row, u.col])))) }
await playAndShoot('harbour', 130)

// a broken pack file: must be refused with reasons, and must not become a button or replace the game
await p.setInputFiles('#file', 'packs_extra/broken.json'); await p.waitForFunction(() => document.getElementById('report').textContent.includes('refused'), null, { timeout: 40000 })
st = await stats()
console.log('after loading broken.json:', JSON.stringify({ pack: st.pack, packs: st.packs }), '|', (await p.locator('#report').innerText()).replace(/\n/g, ' / '))
await p.screenshot({ path: `${out}/broken_refused.png` })

// pack text is shown as text, never run as markup
const evil = await p.evaluate(async () => { const raw = { id: 'evil', name: '<img src=x onerror="window.PWNED=1">', story: '<b>bold</b>', start: 100,
  defenders: { g: { name: '<i>G</i>', cost: 10, hp: 50, note: '<script>window.PWNED=1<\/script>', abilities: [{ type: 'shoot', dmg: 50, reload: 0.5 }] } },
  attackers: { r: { name: 'R', hp: 10, speed: 0.5, bite: 5 } }, waves: { last: { at: 5, count: 3, mix: { r: 1 } } } }
  const ok = !!(await window.GAME.admit(raw, 'evil')); if (ok) window.GAME.start('evil'); return ok })
await p.waitForTimeout(400)
console.log('markup in pack text: admitted', evil, '| ran as code:', await p.evaluate(() => !!window.PWNED), '| tags created:', await p.evaluate(() => document.querySelectorAll('#packs img, #units i, #story b, #units script').length), '| title shows:', await p.locator('#title').innerText())

// a pack with the longest allowed day: the page must keep drawing frames while it is judged
const frames = await p.evaluate(async () => {
  const raw = await (await fetch('packs/field.json')).json(); raw.id = 'longday'; raw.waves.last.at = 1200
  let n = 0, on = true; const tick = () => { n++; if (on) requestAnimationFrame(tick) }; requestAnimationFrame(tick)
  const t0 = performance.now(); const ok = !!(await window.GAME.admit(raw, 'longday')); on = false
  return { admitted: ok, ms: Math.round(performance.now() - t0), frames: n, verdict: window.LAST_VERDICT?.verdict }
})
console.log('long day judged off the main thread:', JSON.stringify(frames))

// packs/index.json naming a pack that is not there: the others must still load
await p.route('**/packs/index.json', (r) => r.fulfill({ contentType: 'application/json', body: '["field", "nosuch", "ford"]' }))
await p.goto(url, { waitUntil: 'load' })
await p.waitForFunction(() => (document.title === 'Lane defense' && window.STATS) || document.title === 'error', null, { timeout: 60000 })
console.log('with a missing pack listed: title', await p.title(), '| packs', JSON.stringify((await stats())?.packs), '|', (await p.locator('#report').innerText()).replace(/\n/g, ' / '))

console.log('page errors:', errors.length ? errors : 'none')
await b.close()
