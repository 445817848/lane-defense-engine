// Checks pack files and says whether each is playable:  node check.mjs packs/ford.json [more.json] [--days 20]
// Exit code 0 when every pack loads and is judged 'playable'.
// A file with a "for" key is an art pack and gets the light art check instead: it loads, it fits
// its rule pack (looked for among the files given, then in packs/ and packs_extra/), and every unit
// with drawing code draws in every pose without a fault, within the step and time budget and
// inside its box:  node check.mjs arts/field_frostnight.json
// A file with "kind": "kit" is a kit (figure art as code): it must load, and draw every unit of
// every rule pack at hand (the ones given, packs/, packs_extra/):  node check.mjs arts/kit_critters.json
// Art packs find their kit among the kit files given, then among the kits of arts/index.json.
import { readFileSync } from 'node:fs'
import { loadPack } from './engine.js'
import { judge } from './judge.js'

const args = process.argv.slice(2)
const di = args.indexOf('--days'), days = di >= 0 ? Number(args.splice(di, 2)[1]) : 10
if (!Number.isInteger(days) || days < 1 || days > 200) { console.log('--days needs a whole number from 1 to 200'); process.exit(2) }
if (!args.length) { console.log('usage: node check.mjs <pack.json | art.json> [more.json] [--days 20]'); process.exit(2) }
let bad = 0
const rules = new Map(), arts = [], kitFiles = []
for (const file of args) {
  let raw
  try { raw = JSON.parse(readFileSync(file, 'utf8')) } catch (e) { console.log(`${file}: not readable JSON (${e.message})`); bad++; continue }
  if (raw && typeof raw === 'object' && raw.kind === 'kit') { kitFiles.push([file, raw]); continue }
  if (raw && typeof raw === 'object' && 'for' in raw) { arts.push([file, raw]); continue }
  const { ok, errors, pack } = loadPack(raw)
  if (!ok) { console.log(`${file}: refused, ${errors.length} problem(s)`); for (const e of errors) console.log('   ' + e); bad++; continue }
  rules.set(pack.id, pack)
  const v = judge(pack, days)
  console.log(`${file}: ${v.verdict}: ${v.reason}` + (v.emptyLostAt ? `; undefended it is lost at ${v.emptyLostAt} s; units lost ${Math.round(v.unitsLostShare * 100)}%` : ''))
  if (v.order) console.log('   plain build order: ' + v.order.map(([k, c, n]) => `${k}×${n}@col${c}`).join(', '))
  if (v.verdict !== 'playable') bad++
}
if (arts.length || kitFiles.length) {
  const { loadArt, loadKit, checkArt, makeArtist, readIndex } = await import('./artpack.js')      // only now: the rules above ran with no art at all
  const here = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'))
  const kits = new Map()
  try {                                           // the shipped kits, so an art pack finds the one it names
    const idx = readIndex(here('./arts/index.json'))
    for (const id of idx.kits) { try { const r = loadKit(here(`./arts/${id}.json`)); if (r.ok) { kits.set(id, r.kit); if (id === idx.dflt) kits.set('', r.kit) } } catch { /* not there */ } }
  } catch { /* no arts/ folder: only the kits given */ }
  if (kitFiles.length) {
    for (const dir of ['packs', 'packs_extra']) { let ids = []; try { ids = dir === 'packs' ? here('./packs/index.json') : ['harbour'] } catch { /* none */ } for (const id of ids) if (!rules.has(id)) { try { const r = loadPack(here(`./${dir}/${id}.json`)); if (r.ok) rules.set(r.pack.id, r.pack) } catch { /* not there */ } } }
  }
  for (const [file, raw] of kitFiles) {
    const { ok, errors, kit } = loadKit(raw)
    if (!ok) { console.log(`${file}: kit refused, ${errors.length} problem(s)`); for (const e of errors) console.log('   ' + e); bad++; continue }
    kits.set(kit.id, kit)
    if (!rules.size) { console.log(`${file}: kit "${kit.id}" loads, but there is no rule pack at hand to draw`); bad++; continue }
    let units = 0, lists = 0, maxOps = 0, ms = 0
    const problems = []
    for (const pack of rules.values()) { const c = checkArt(pack, null, undefined, makeArtist(pack, null, undefined, undefined, kit)); units += c.kit; lists += c.lists; maxOps = Math.max(maxOps, c.maxOps); ms += c.ms; problems.push(...c.problems.map((p) => `${pack.id}: ${p}`)) }
    console.log(`${file}: kit "${kit.id}" (${kit.src.length} characters of code): ${problems.length ? `${problems.length} problem(s)` : 'draws'}: ${units} unit(s) of ${rules.size} rule pack(s) (${[...rules.keys()].join(', ')}), ${lists} drawings, at most ${maxOps} shapes in one, ${ms} ms`)
    for (const e of problems) console.log('   ' + e)
    if (problems.length) bad++
  }
  for (const [file, raw] of arts) {
    const { ok, errors, art } = loadArt(raw, kits)
    if (!ok) { console.log(`${file}: art refused, ${errors.length} problem(s)`); for (const e of errors) console.log('   ' + e); bad++; continue }
    let pack = rules.get(art.for)
    for (const dir of ['packs', 'packs_extra']) if (!pack) { try { const r = loadPack(here(`./${dir}/${art.for}.json`)); if (r.ok) pack = r.pack } catch { /* not there */ } }
    if (!pack) { console.log(`${file}: art for the pack "${art.for}", which was not given and is not in packs/ or packs_extra/`); bad++; continue }
    const c = checkArt(pack, art)
    console.log(`${file}: art for "${art.for}"${art.kit ? `, kit "${art.kit.id}"` : ', no kit'}: ${c.ok ? 'draws' : `${c.problems.length} problem(s)`}: ${c.kit} unit(s) drawn by the kit, ${c.coded} by own code, ${c.pictures} by a picture, ${c.placeholders} plain token(s); ${c.lists} drawings, at most ${c.maxOps} shapes in one, ${c.ms} ms` + (art.scene ? ', scene code' : ''))
    for (const e of c.problems) console.log('   ' + e)
    if (!c.ok) bad++
  }
}
process.exit(bad ? 1 : 0)
