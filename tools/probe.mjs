// Evidence for two things seen in the game's page. Each check prints what it found and saves a screenshot.
//   node probe.mjs <msedge.exe> <page url> <out dir>
// 1. layout: in a 1280 x 800 window, does the whole board fit on screen?
// 2. after a won day: what does a click on the board do? The day is won by the engine's own plain player
//    (judge.js) driving the page's live game state, so the page is in the state a player is in after a win;
//    the click itself is a real mouse click.
import { join } from 'node:path'
import { withPage } from './headless.mjs'

const [edge, url, outDir] = process.argv.slice(2)
if (!edge || !url || !outDir) { console.log('usage: node probe.mjs <msedge.exe> <page url> <out dir>'); process.exit(2) }

const code = await withPage({ edge, url: url + '?pack=field&seed=7', profileDir: outDir, width: 1280, height: 800 }, async (page) => {
  const { run, until, sleep } = page
  const booted = await until('window.STATS && window.STATS.packs.length', 90000)
  if (!booted) { console.log('the page did not finish starting'); return 1 }
  await sleep(800)

  console.log('1. layout in a 1280 x 800 window')
  const layout = await run(`(() => { const cell = window.GAME.cellPoint(4, 8), bar = document.querySelector('#day'); return { viewport: [innerWidth, innerHeight], pageHeight: document.documentElement.scrollHeight, nearestLaneY: Math.round(cell[1]), statusLineBottom: bar ? Math.round(bar.getBoundingClientRect().bottom) : null, pageScrolls: document.documentElement.scrollHeight > innerHeight } })()`)
  console.log('   ' + JSON.stringify(layout))
  await page.shot(join(outDir, 'layout_1280x800.png'))
  console.log('   screenshot layout_1280x800.png')

  console.log('2. after a won day')
  const won = await run(`(async () => { const { step } = await import('./engine.js'), { makeBot } = await import('./judge.js')
    const s = window.GAME.state, bot = makeBot(s.pack); let n = 0
    while (s.status === 'play' && n++ < 400000) { bot(s); step(s, 0.05) }
    return { stage: s.pack.id, status: s.status, time: Math.round(s.time), beaten: s.killed, of: s.arrivals.length } })()`)
  console.log('   the plain player won the day: ' + JSON.stringify(won))
  await sleep(1200)                                        // a frame or two, so the "Held!" banner is up
  await page.shot(join(outDir, 'won_before_click.png'))
  const before = await run('({ stage: window.GAME.state.pack.id, title: document.getElementById("title").textContent })')
  const [x, y] = await run('window.GAME.cellPoint(2, 4)')
  await page.click(x, y)
  await sleep(800)
  const after = await run('({ stage: window.GAME.state.pack.id, title: document.getElementById("title").textContent, day: window.GAME.state.status, time: window.GAME.state.time })')
  console.log('   before the click: ' + JSON.stringify(before))
  console.log('   one click on the board, at the cell of lane 2, column 4: ' + JSON.stringify(after))
  console.log('   ' + (before.stage !== after.stage ? `REPRODUCED: the click changed the stage from "${before.stage}" to "${after.stage}"` : `not reproduced: the stage is still "${after.stage}"`))
  await page.shot(join(outDir, 'won_after_click.png'))
  console.log('   screenshots won_before_click.png, won_after_click.png')
  return 0
})
process.exit(code)
