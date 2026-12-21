// Checks that the game can be installed as an app and then runs with no network:
//   flock /tmp/claude-1000/browser.lock node app_check.mjs http://127.0.0.1:8842/index.html
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('/home/startcloud/sh-work/newui/e2e/node_modules/playwright-core')
const [url] = process.argv.slice(2)
const b = await chromium.launch()
let bad = 0
const check = (name, ok, detail = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!ok) bad++ }
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })
const p = await ctx.newPage()
const ready = () => p.waitForFunction(() => (document.title === 'Lane defense' && window.STATS) || document.title === 'error', null, { timeout: 90000 })
await p.goto(url, { waitUntil: 'load' }); await ready()
await p.waitForFunction(() => window.APP && (window.APP.offlineReady || window.APP.note), null, { timeout: 60000 })
const app = await p.evaluate(() => window.APP)
check('the page is in a secure context and its offline store is ready', app.secure && app.offlineReady, JSON.stringify(app))
const m = await p.evaluate(async () => { const href = document.querySelector('link[rel=manifest]').href, m = await (await fetch(href)).json()
  const icons = await Promise.all(m.icons.map(async (i) => { const r = await fetch(new URL(i.src, href)); return `${i.sizes} ${i.purpose} ${r.status} ${(await r.blob()).size}b` }))
  return { name: m.name, display: m.display, start: new URL(m.start_url, href).pathname, orientation: m.orientation, icons } })
check('the manifest names the app, a start page, full-screen display and three icons that load', m.display === 'standalone' && m.start.endsWith('/index.html') && m.icons.length === 3 && m.icons.every((i) => i.includes(' 200 ')), JSON.stringify(m))
const cdp = await ctx.newCDPSession(p)
const inst = await cdp.send('Page.getInstallabilityErrors')
check('the browser finds nothing that stops installing', inst.installabilityErrors.length === 0, JSON.stringify(inst.installabilityErrors))
await p.reload({ waitUntil: 'load' }); await ready()
check('the offline store now controls the page', await p.evaluate(() => !!navigator.serviceWorker.controller))
const cached = await p.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).map((r) => new URL(r.url).pathname.split('/').slice(-2).join('/')))
check('game files, packs and icons are stored on the device', ['engine.js', 'script.js', 'music.js', 'packs/field.json', 'packs/odd.json', 'app/icon-512.png'].every((f) => cached.some((c) => c.endsWith(f))), `${cached.length} files`)
// no network at all: the app must still start, load its packs, judge them and take a tap
await ctx.setOffline(true)
await p.reload({ waitUntil: 'load' }); await ready()
const off = await p.evaluate(() => ({ title: document.title, packs: window.STATS?.packs, report: document.getElementById('report').textContent.slice(0, 60) }))
await p.touchscreen.tap(...await p.evaluate(() => window.GAME.cellPoint(2, 0))); await p.waitForTimeout(200)
check('with no network the app starts with all three stages and takes a tap', off.title === 'Lane defense' && off.packs.length === 3 && (await p.evaluate(() => window.STATS.units)) === 1, JSON.stringify(off))
await p.locator('#packs button').nth(2).tap(); await p.waitForTimeout(300)
check('with no network another stage opens', (await p.evaluate(() => window.STATS.pack)) === 'odd')
await ctx.setOffline(false)
// opened over plain http from another address, installing cannot work: the page must say so, and still play
{
  const p2 = await (await b.newContext()).newPage()
  await p2.addInitScript(() => { Object.defineProperty(window, 'isSecureContext', { value: false }) })
  await p2.goto(url, { waitUntil: 'load' }); await p2.waitForFunction(() => document.title === 'Lane defense' && window.APP, null, { timeout: 90000 })
  const a = await p2.evaluate(() => window.APP)
  check('over plain http the game plays and explains why it cannot be installed', !a.offlineReady && a.note.includes('https'), a.note)
}
await b.close()
console.log(bad ? `${bad} FAILED` : 'all app checks passed')
process.exit(bad ? 1 : 0)
