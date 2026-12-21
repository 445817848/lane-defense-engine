// Day-by-day log of the engine's own judge for one pack file:
//   node daylog.mjs <engine folder> <pack.json> [days]
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const [engineDir, packFile, daysArg] = process.argv.slice(2)
if (!engineDir || !packFile) { console.log('usage: node daylog.mjs <engine dir> <pack.json> [days]'); process.exit(2) }
const { loadPack } = await import(pathToFileURL(join(engineDir, 'engine.js')).href)
const { judge } = await import(pathToFileURL(join(engineDir, 'judge.js')).href)

const { ok, errors, pack } = loadPack(JSON.parse(readFileSync(packFile, 'utf8')))
if (!ok) { console.log('refused:'); for (const e of errors) console.log('   ' + e); process.exit(1) }
const days = Number(daysArg || 30)
const v = judge(pack, days)
console.log(`${pack.id} "${pack.name}": ${v.log[0].of} attackers in a day; ${v.verdict}: ${v.reason}`)
for (const d of v.log) console.log(`  seed ${String(d.seed).padStart(3)}  ${d.status.padEnd(4)}  at ${String(d.time).padStart(4)} s   beaten ${String(d.beaten).padStart(3)} / ${d.of}`)
const lost = v.log.filter((d) => d.status === 'lost')
console.log(`lost ${lost.length} of ${days}; first loss at ${lost.length ? Math.min(...lost.map((d) => d.time)) + ' s' : '-'}, last loss at ${lost.length ? Math.max(...lost.map((d) => d.time)) + ' s' : '-'}`)
