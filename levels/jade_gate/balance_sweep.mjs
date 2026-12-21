// Balance sweep: loads a pack and reports the engine's own judge after each step of VARIANTS,
// every step applied on top of the ones before it.   node tune.mjs <engine dir> <pack.json> [days]
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const [engineDir, packFile, daysArg] = process.argv.slice(2)
if (!engineDir || !packFile) { console.log('usage: node tune.mjs <engine dir> <pack.json> [days]'); process.exit(2) }
const { loadPack } = await import(pathToFileURL(join(engineDir, 'engine.js')).href)
const { judge } = await import(pathToFileURL(join(engineDir, 'judge.js')).href)
const base = JSON.parse(readFileSync(packFile, 'utf8'))
const days = Number(daysArg || 30)

const clone = (o) => JSON.parse(JSON.stringify(o))
const VARIANTS = {
  'A base (as written)': (p) => p,
  'B economy: start 200, guard 75, cutter every 10 s': (p) => { p.start = 200; p.defenders.guard.cost = 75; p.defenders.cutter.abilities[0].every = 10 },
  'C B + softer mid: climber 90 hp, shield man shrugs off half, phase 3 every 4 s': (p) => {
    p.attackers.climber.hp = 90; p.attackers.shieldman.resist.shot = 0.5; p.waves.phases[2].every = 4 },
  'D C + softer last wave: ram 15, warlord 5': (p) => { p.waves.last.mix = { shieldman: 25, rider: 20, climber: 15, ram: 15, warlord: 5 } },
  'E D + second surge later and smaller (182 s, 14)': (p) => { p.waves.surges[1].at = 182; p.waves.surges[1].count = 14 },
  'F E + warlord 800 hp, ram 480 hp': (p) => { p.attackers.warlord.hp = 800; p.attackers.ram.hp = 480 },
}

// Each step is applied on top of all the steps before it, so the rows show what each change adds.
let soFar = () => {}
for (const [name, step] of Object.entries(VARIANTS)) {
  const before = soFar
  soFar = (p) => { before(p); step(p) }
  const raw = clone(base); soFar(raw)
  const { ok, errors, pack } = loadPack(raw)
  if (!ok) { console.log(`${name}: REFUSED ${errors.join('; ')}`); continue }
  const v = judge(pack, days)
  const lost = v.log.filter((d) => d.status === 'lost').map((d) => d.time)
  console.log(`${name}\n    ${v.verdict}: ${v.reason}; units lost ${Math.round(v.unitsLostShare * 100)}%` +
    (lost.length ? `; lost at ${lost.join(', ')} s` : ''))
}
