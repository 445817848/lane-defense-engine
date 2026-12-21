// Plays one pack file in the game's own page, in a headless Edge of its own, with real key presses and
// mouse clicks (the page's "1".."9" keys pick a card, a click on the board places it, a click on a
// coin picks it up), and saves screenshots: 1_start.png, 2_battle.png, 3_end.png.
// It never touches the user's browser profile.
//   node play.mjs <msedge.exe> <page url> <pack.json> <out dir> [speed]
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { withPage } from './headless.mjs'

const [edge, url, packFile, outDir, speedArg] = process.argv.slice(2)
if (!edge || !url || !packFile || !outDir) { console.log('usage: node play.mjs <msedge.exe> <page url> <pack.json> <out dir> [speed]'); process.exit(2) }
const speed = Number(speedArg || 4)
const raw = JSON.parse(await readFile(packFile, 'utf8')), name = packFile.split(/[\\/]/).pop()
if (!raw.id || !raw.defenders) { console.log(`${packFile} does not look like a rule pack`); process.exit(2) }

const code = await withPage({ edge, url, profileDir: outDir, width: 1280, height: 1000 }, async (page) => {
  const { run, until, sleep } = page
  const shot = async (file) => { await page.shot(join(outDir, file)); console.log(`  screenshot ${file}`) }

  console.log(`frames running in the page: ${await until('new Promise((ok) => { const t = setTimeout(() => ok(false), 2000); requestAnimationFrame(() => { clearTimeout(t); ok(true) }) })', 30000)}`)
  const t0 = Date.now()
  const booted = await until('window.STATS && window.STATS.packs.length', 90000)
  console.log(`page booted after ${((Date.now() - t0) / 1000).toFixed(1)} s; stages offered: ${JSON.stringify(booted)}; skipped: ${JSON.stringify(await run('window.SKIPPED'))}`)
  if (!booted) { await shot('_not_booted.png'); return 1 }

  // what the "Load a pack file" input does: the page checks the data and plays 10 days before offering it
  await run(`(() => { window.__mine = null; window.GAME.admit(${JSON.stringify(raw)}, ${JSON.stringify(name)}).then((p) => { window.__mine = p ? { id: p.id, verdict: p.verdict.verdict, reason: p.verdict.reason } : { refused: document.getElementById('report').textContent } }); return true })()`)
  const mine = await until('window.__mine', 60000)
  console.log(`the page's own verdict on ${name}: ${JSON.stringify(mine)}`)
  if (!mine || mine.refused) return 1

  await run(`window.GAME.start(${JSON.stringify(raw.id)}); window.GAME.setSpeed(${speed}); true`)
  await sleep(1200)
  const facts = await run(`(() => { const s = window.GAME.state, st = window.STATS; const [x, y] = window.GAME.cellPoint(2, 2); return { stage: document.getElementById('title').textContent, story: document.getElementById('story').textContent, report: document.getElementById('report').textContent, cards: [...document.querySelectorAll('#units button')].map((b) => b.dataset.kind + ' ' + b.textContent), stageButtons: [...document.querySelectorAll('#packs button')].map((b) => b.textContent), board: [s.rows, s.cols], arrivals: s.arrivals.length, cell22: [Math.round(x), Math.round(y)], lastCell: window.GAME.cellPoint(4, 8).map(Math.round), pageHeight: document.documentElement.scrollHeight, viewport: [innerWidth, innerHeight], look: st.look, kit: st.kit, artErrors: st.artErrors } })()`)
  console.log('the page built this from the pack:\n' + JSON.stringify(facts, null, 1))
  await shot('1_start.png')

  // A plain plan a person might follow: a little income behind, the guard line in the middle first, then
  // more income, archers, fire pots and net throwers behind it. Kinds the pack does not have are skipped,
  // so the same plan plays other packs. Where a unit goes is decided when it is put down: the open lane
  // whose nearest raider is closest to the gate, as a player would.
  const order = Object.keys(raw.defenders)
  const plan = [['cutter', 0], ['cutter', 0], ['guard', 4], ['guard', 4], ['guard', 4], ['guard', 4], ['guard', 4], ['cutter', 0], ['cutter', 0], ['cutter', 0],
    ['archer', 2], ['archer', 2], ['archer', 2], ['archer', 2], ['archer', 2], ['firepot', 1], ['firepot', 1], ['firepot', 1], ['netter', 3], ['netter', 3], ['netter', 3],
    ['firepot', 1], ['firepot', 1], ['netter', 3], ['netter', 3], ['archer', 3], ['archer', 3], ['archer', 3]]
    .filter(([kind]) => order.includes(kind))
  const laneFor = (col) => run(`(() => { const s = window.GAME.state, open = []; for (let r = 0; r < s.rows; r++) if (!s.units.some((u) => u.row === r && u.col === ${col})) open.push(r)
    if (!open.length) return -1
    const danger = (r) => Math.min(99, ...s.foes.filter((f) => f.row === r).map((f) => f.x)), middle = (r) => Math.abs(r - (s.rows - 1) / 2)
    return open.sort((a, b) => danger(a) - danger(b) || middle(a) - middle(b))[0] })()`)
  let next = 0, coins = 0, placed = 0, midShot = false, lastCoin = null
  const deadline = Date.now() + 170000
  while (Date.now() < deadline) {
    const s = await run('(() => { const s = window.GAME.state; return { status: s.status, time: s.time, grain: s.grain, foes: s.foes.length, killed: s.killed, units: s.units.length } })()')
    if (s.status !== 'play') break
    if (!midShot && s.foes >= 6 && s.time > 150) { midShot = true; await sleep(900); await shot('2_battle.png') }
    // a coin under the pointer is picked up before anything is placed; one that a click does not take
    // is retried only every other round, so it never keeps the player from placing units
    const coin = await run('(() => { const d = window.GAME.state.drops[0]; return d ? { id: d.id, at: window.GAME.dropPoint() } : null })()')
    const take = coin && coin.id !== lastCoin
    lastCoin = take ? coin.id : null
    if (take) { await page.click(coin.at[0], coin.at[1]); coins++; continue }
    if (next < plan.length) {
      const [kind, col] = plan[next]
      // the day only starts when the first unit is put down, so the first placement must not wait for time to pass
      const row = s.grain >= raw.defenders[kind].cost && (next === 0 || s.time > 1) ? await laneFor(col) : -1
      if (row >= 0) {
        await page.key(String(order.indexOf(kind) + 1))
        const [x, y] = await run(`window.GAME.cellPoint(${row}, ${col})`)
        await page.click(x, y)
        if (await run(`window.GAME.state.units.some((u) => u.row === ${row} && u.col === ${col})`)) { placed++; next++ }
      }
    }
    await sleep(s.grain < 60 && next < plan.length ? 60 : 250)
  }
  await sleep(1500)
  const end = await run('(() => { const s = window.GAME.state; return { status: s.status, time: Math.round(s.time), killed: s.killed, of: s.arrivals.length, jade: s.grain, unitsLeft: s.units.length, foesLeft: s.foes.length, scriptErrors: s.scriptErrors.length } })()')
  console.log(`played by real clicks: units placed ${placed} of ${plan.length}, coins picked ${coins}; day ended ${end.status} at ${end.time} s with ${end.killed} of ${end.of} raiders beaten; units left ${end.unitsLeft}; script errors ${end.scriptErrors}`)
  if (!midShot) await shot('2_battle.png')
  await shot('3_end.png')
  return 0
})
process.exit(code)
