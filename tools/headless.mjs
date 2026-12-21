// A headless Edge of its own, driven over its debugging port: a small client for opening the game's
// page, running page scripts, sending real key presses and mouse clicks, and saving screenshots.
// The browser gets a temporary profile of its own (removed afterwards), is muted and shows no window.
// The user's own browser profile is never touched.
//
//   import { withPage } from './headless.mjs'
//   const exitCode = await withPage({ edge, url, profileDir, width: 1280, height: 1000 }, async (page) => {
//     await page.until('window.STATS', 90000)      // poll a page expression until it is truthy
//     const value = await page.run('1 + 1')        // run a page expression (it may return a promise)
//     await page.click(x, y); await page.key('3')  // real mouse and key input, in viewport pixels
//     await page.shot('out.png')                   // a screenshot of the viewport
//     return 0                                     // the exit code (1 for a failure)
//   })
import { spawn } from 'node:child_process'
import { mkdir, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

// Opens `url` in the page, runs `work(page)`, and always closes the browser and removes the temporary
// profile afterwards, whether `work` returns or throws.
export async function withPage({ edge, url, profileDir, width = 1280, height = 1000, port = 9333 }, work) {
  if (!edge || !profileDir) throw new Error('withPage needs the browser program and a folder for its temporary profile')
  const profile = join(profileDir, '_edge_profile')
  await mkdir(profile, { recursive: true })
  const proc = spawn(edge, ['--headless=new', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio', `--window-size=${width},${height}`,
    '--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-pings', 'about:blank'], { stdio: 'ignore' })
  let ws = null
  try {
    let target = null
    for (let i = 0; i < 100 && !target; i++) {
      await sleep(200)
      try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page') } catch { /* not up yet */ }
    }
    if (!target) throw new Error('the headless browser did not start')
    ws = new WebSocket(target.webSocketDebuggerUrl)
    await new Promise((done, fail) => { ws.onopen = done; ws.onerror = () => fail(new Error('could not talk to the headless browser')) })
    let lastId = 0
    const waiting = new Map()
    ws.onmessage = (m) => { const d = JSON.parse(m.data), w = waiting.get(d.id); if (!w) return; waiting.delete(d.id); d.error ? w.reject(new Error(d.error.message)) : w.resolve(d.result) }
    const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++lastId; waiting.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })) })
    const run = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
      return r.result.value
    }
    const page = {
      run, sleep,
      // polls a page expression until it gives a truthy value; gives up after `ms` and returns null
      until: async (expression, ms, step = 250) => { const t0 = Date.now(); for (;;) { const v = await run(expression); if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(step) } },
      shot: async (file) => { const r = await send('Page.captureScreenshot', { format: 'png' }); await writeFile(file, Buffer.from(r.data, 'base64')) },
      click: async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }) },
      // one of the number keys the page uses to pick a unit card
      key: async (k) => {
        const base = { key: k, code: 'Digit' + k, windowsVirtualKeyCode: k.charCodeAt(0), nativeVirtualKeyCode: k.charCodeAt(0) }
        await send('Input.dispatchKeyEvent', { type: 'keyDown', text: k, ...base }); await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base })
      },
    }
    await send('Page.enable'); await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    if (url) { await send('Page.navigate', { url }); await page.until('document.readyState !== "loading"', 30000) }
    return (await work(page)) ?? 0
  } finally {
    try { if (ws && ws.readyState === 1) { ws.send(JSON.stringify({ id: 9999, method: 'Browser.close' })); await sleep(500) } } catch { /* already going away */ }
    try { ws?.close() } catch { /* already closed */ }
    proc.kill(); await sleep(800)
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }).catch((e) => console.log(`could not remove the temporary browser profile: ${e.message}`))
  }
}
