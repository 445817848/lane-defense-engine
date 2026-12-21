// Tests without a browser:  node test.mjs
// 1. the two shipped packs load and are judged playable; a seed repeats
// 2. the loader refuses bad packs, naming what is wrong
// 3. one check for each ability and rule, on a bare board
// 4. art packs: the shipped ones, the loader's refusals, the drawing sandbox and its display lists
import { readFileSync } from 'node:fs'
import { ABILITIES, DROP_LIFE, loadPack, newGame, place, step, unitAt, schedule, collect } from './engine.js'
import { judge, makeBot, playDay } from './judge.js'
import { compile, BUILTIN_NAMES } from './script.js'
import { HOST_NAMES } from './engine.js'

const DT = 0.05
const read = (id) => JSON.parse(readFileSync(new URL(`./packs/${id}.json`, import.meta.url), 'utf8'))
let fail = 0
const check = (name, ok, detail = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); if (!ok) fail++ }

const packs = {}
for (const id of JSON.parse(readFileSync(new URL('./packs/index.json', import.meta.url), 'utf8'))) {
  console.log(`--- pack ${id}`)
  const { ok, errors, pack } = loadPack(read(id))
  check('loads', ok, errors.join('; '))
  if (!ok) continue
  packs[id] = pack
  const v = judge(pack, 10)
  check('judged playable', v.verdict === 'playable', `${v.verdict}: ${v.reason}; units lost ${Math.round(v.unitsLostShare * 100)}%`)
  const a = playDay(pack, 3, makeBot(pack)), b = playDay(pack, 3, makeBot(pack))
  check('same seed gives the same day', a.status === b.status && a.time === b.time && a.killed === b.killed)
}

console.log('--- loader')
{
  const refuse = (name, change, expect) => {
    const raw = read('ford'); change(raw)
    const { ok, errors } = loadPack(raw)
    check(`refuses ${name}`, !ok && errors.some((e) => e.includes(expect)), errors[0] || 'accepted')
  }
  refuse('an unknown ability', (p) => { p.defenders.pit.abilities[0].type = 'teleport' }, 'unknown ability type "teleport"')
  refuse('an ability named like a built-in property', (p) => { p.defenders.pit.abilities[0].type = 'constructor' }, 'unknown ability type')
  refuse('a negative cost', (p) => { p.defenders.trader.cost = -5 }, 'defenders.trader.cost')
  refuse('a number given as text', (p) => { p.attackers.brute.hp = '500' }, 'attackers.brute.hp')
  refuse('a wave of an attacker that is not in the pack', (p) => { p.waves.last.mix = { dragon: 1 } }, 'waves.last.mix.dragon')
  refuse('a colour that is not a colour', (p) => { p.defenders.trader.look.fill = 'url(x)' }, 'look.fill')
  refuse('a name that is too long', (p) => { p.defenders.trader.name = 'x'.repeat(200) }, 'defenders.trader.name')
  refuse('too many attackers in a day', (p) => { p.waves.phases[0].every = 0.3; p.waves.phases[0].to = 1200 }, 'at most 400')
  refuse('a missing wave plan', (p) => { delete p.waves }, 'waves')
  // found by review: forms that used to slip through or be silently changed
  refuse('an ability type given as a list', (p) => { p.defenders.slinger.abilities[0].type = ['shoot'] }, 'unknown ability type ["shoot"]')
  refuse('an id given as a list', (p) => { p.id = ['ford'] }, 'id:')
  refuse('a damage word given as a list', (p) => { p.defenders.firepot.abilities[0].damage = ['fire'] }, 'damage')
  refuse('a trap on a unit that blocks', (p) => { p.defenders.pit.blocks = true }, 'a unit with a trap cannot block')
  refuse('a holder whose reach is shorter than where attackers stop', (p) => { p.defenders.spearman.abilities[0].reach = 0.5 }, 'reach')
  refuse('more than 10 wave phases', (p) => { p.waves.phases = Array.from({ length: 12 }, (_, i) => ({ from: i * 10, to: i * 10 + 5, every: 5, mix: { rider: 1 } })) }, 'at most 10 entries')
  refuse('more than 8 resists', (p) => { p.attackers.brute.resist = Object.fromEntries(Array.from({ length: 9 }, (_, i) => ['d' + i, 1])) }, 'at most 8 entries')
  refuse('a trickle that is not an object', (p) => { p.trickle = 25 }, 'trickle: must be an object')
  refuse('a board that is not an object', (p) => { p.board = 7 }, 'board: must be an object')
  refuse('a misspelt key', (p) => { p.defenders.slinger.abilities[0].rnage = 2 }, 'rnage: is not a known key')
  refuse('a wave planned after the longest day', (p) => { p.waves.last.at = 3600 }, 'waves.last.at')
  refuse('a shape that does not exist', (p) => { p.defenders.trader.look.shape = 'star' }, 'look.shape')
  {
    const raw = read('ford'); delete raw.defenders.pit.blocks
    const { ok, pack } = loadPack(raw)
    check('a trap unit does not block unless told otherwise', ok && pack.defenders.pit.blocks === false)
  }
  check('refuses something that is not a pack', !loadPack('hello').ok && !loadPack(null).ok && !loadPack([1]).ok)
  const { pack } = loadPack({ id: 'tiny', name: 'Tiny', start: 100,
    defenders: { guard: { name: 'Guard', cost: 10, hp: 50 } }, attackers: { rat: { name: 'Rat', hp: 10, speed: 1, bite: 1 } },
    waves: { last: { at: 5, count: 3, mix: { rat: 1 } } } })
  check('fills in what a small pack leaves out', !!pack && pack.board.cols === 9 && pack.defenders.guard.look.mark === 'G' && pack.defenders.guard.blocks === true && pack.currency === 'Grain')
  check('a pack with no way to win is judged, not crashed', ['too hard', 'no threat'].includes(judge(pack, 3).verdict), judge(pack, 3).verdict)
}

console.log('--- rules')
const ford = packs.ford, field = packs.field
{
  const s = newGame(field, 1)
  check('refuses a taken cell', place(s, 'farmer', 0, 0) === '' && place(s, 'archer', 0, 0) === 'cell is taken')
  check('refuses when the currency is short', place(s, 'crossbow', 1, 1) === 'not enough grain', `grain ${s.grain}`)
  check('refuses off the board', place(s, 'shield', 5, 9) === 'off the board' && place(s, 'shield', 0.5, 1) === 'off the board')
  check('refuses a unit from another pack', place(s, 'pit', 2, 2) === 'not in this pack' && place(newGame(ford, 1), 'archer', 2, 2) === 'not in this pack')
  const kinds = (p) => new Set(schedule(p, 1).map((a) => a.kind))
  check('the two packs share no defender and no attacker',
    Object.keys(ford.defenders).every((k) => !(k in field.defenders)) && [...kinds(ford)].every((k) => !kinds(field).has(k)))
  check('every ability in the engine is used by a shipped pack',
    Object.keys(ABILITIES).every((t) => [field, ford].some((p) => Object.values(p.defenders).some((d) => d.abilities.some((a) => a.type === t)))))
}

// A bare board with chosen attackers on it: no arrivals, plenty of currency.
function bare(foes) {
  const s = newGame(ford, 1)
  s.arrivals = []; s.grain = 9999
  s.foes = foes.map(([kind, row, x]) => ({ kind, row, x, hp: ford.attackers[kind].hp }))
  return s
}
const run = (s, secs) => { for (let t = 0; t < secs; t += DT) step(s, DT) }
const A = ford.attackers, D = ford.defenders

{ // trap: the first attacker over it takes the damage, the trap is gone, the attacker was never stopped
  const s = bare([['bearer', 2, 4.2]]); place(s, 'pit', 2, 3)
  run(s, 6)
  check('trap is used up by one attacker', !unitAt(s, 2, 3) && s.killed === 1, `beaten ${s.killed}`)
  const t = bare([['brute', 2, 4.2]]); place(t, 'pit', 2, 3)
  run(t, 6)
  check('trap hurts but does not stop a tough attacker', t.foes[0].hp === A.brute.hp - D.pit.abilities[0].dmg && t.foes[0].x < 3.5, `hp ${t.foes[0]?.hp} x ${t.foes[0]?.x.toFixed(2)}`)
}
{ // shoot with a range: sees that far, no further
  const s = bare([['brute', 2, 8.0]]); place(s, 'slinger', 2, 0)
  run(s, 2)
  check('a short-range shooter holds fire beyond its reach', s.foes[0].hp === A.brute.hp && s.shots.length === 0)
  const t = bare([['brute', 2, 3.5]]); place(t, 'slinger', 2, 0)
  run(t, 2)
  check('and shoots inside its reach', t.foes[0].hp < A.brute.hp, `hp ${t.foes[0].hp}`)
}
{ // resist: half of a plain shot gets through; fire is another kind of damage
  const s = bare([['bearer', 2, 2.0]]); place(s, 'slinger', 2, 0)
  step(s, 0.9); run(s, 0.4)
  check('resist halves the damage it names', s.foes[0].hp === A.bearer.hp - D.slinger.abilities[0].dmg / 2, `hp ${s.foes[0].hp}`)
  const t = bare([['bearer', 2, 3.0]]); place(t, 'firepot', 2, 0); step(t, 3.3); run(t, 0.8)
  check('and leaves other damage whole', t.foes[0].hp === A.bearer.hp - D.firepot.abilities[0].dmg, `hp ${t.foes[0].hp}`)
}
{ // splash: one hit damages the lane above and below as well; two lanes away is untouched
  const s = bare([['brute', 1, 5.0], ['brute', 2, 5.0], ['brute', 3, 5.0], ['brute', 4, 5.0]]); place(s, 'firepot', 2, 0)
  step(s, 3.3); run(s, 1.2)
  const hp = s.foes.map((f) => f.hp)
  check('splash reaches three lanes', hp[0] < 500 && hp[1] < 500 && hp[2] < 500 && hp[3] === 500, `hp ${hp}`)
}
{ // melee: blocks the attacker and wears it down alone
  const s = bare([['rider', 2, 5.0]]); place(s, 'spearman', 2, 2)
  run(s, 12)
  check('a melee holder stops and beats an attacker', s.killed === 1 && !!unitAt(s, 2, 2), `beaten ${s.killed}`)
}
{ // found by review: a damage word that names a built-in property must do plain damage, not kill outright
  const raw = read('ford'); raw.defenders.slinger.abilities[0].damage = 'constructor'
  const { ok, pack } = loadPack(raw)
  const s = newGame(pack, 1); s.arrivals = []; s.grain = 9999
  s.foes = [{ kind: 'brute', row: 2, x: 2.0, hp: pack.attackers.brute.hp }]; place(s, 'slinger', 2, 0)
  step(s, 0.9); run(s, 0.4)
  check('an odd damage word does plain damage', ok && s.foes.length === 1 && s.foes[0].hp === 500 - 14, `hp ${s.foes[0]?.hp}`)
}
{ // found by review: a slow pack on a wide board is still a threat, and a day count must be a real number
  const raw = read('field'); raw.board = { rows: 5, cols: 14 }
  for (const a of Object.values(raw.attackers)) a.speed = 0.02
  raw.waves = { last: { at: 30, count: 10, gap: 0.9, mix: { raider: 1 } } }
  const { ok, pack } = loadPack(raw)
  const empty = playDay(pack, 1, null)
  check('an undefended board is lost even to very slow attackers', ok && empty.status === 'lost', `${empty.status} at ${Math.round(empty.time)} s`)
  check('the judge refuses a day count that is not a number', judge(field, NaN).verdict === 'broken' && judge(field, 0).verdict === 'broken')
}
{ // produce: the currency lies on the board until it is picked up, and is lost if left too long
  const s = bare([]); s.grain = 75; s.arrivals = [{ at: 999, kind: 'rider', row: 0 }]; place(s, 'trader', 0, 0)
  const every = ford.defenders.trader.abilities[0].every, amount = ford.defenders.trader.abilities[0].amount
  run(s, every + 0.2)
  const mine = s.drops.filter((d) => d.row === 0 && d.x > 0.4 && d.x < 1)
  check('produce leaves a drop and does not pay by itself', s.grain === 0 && mine.length === 1 && mine[0].amount === amount, `grain ${s.grain}, drops ${s.drops.length}`)
  const got = collect(s, mine[0].id)
  check('picking the drop up pays once', got === amount && s.grain === amount && collect(s, mine[0].id) === 0 && s.grain === amount, `grain ${s.grain}`)
  const s2 = bare([]); s2.grain = 75; s2.arrivals = [{ at: 999, kind: 'rider', row: 0 }]; place(s2, 'trader', 0, 0)
  run(s2, every + 0.2); const id = s2.drops.find((d) => d.row === 0 && d.x < 1).id
  run(s2, DROP_LIFE + 0.2)
  check('a drop left too long is lost', !s2.drops.some((d) => d.id === id) && collect(s2, id) === 0)
}
{ // the demo stage's extra rules, on a bare field board
  const F = packs.field
  const board = (foes) => { const s = newGame(F, 1); s.arrivals = [{ at: 9999, kind: 'raider', row: 0 }]; s.next = 0; s.grain = 9999; s.foes = foes.map((f) => ({ hp: F.attackers[f.kind].hp, ...f })); return s }
  check('the demo stage has 9 defenders, 6 attackers and 3 charges', Object.keys(F.defenders).length === 9 && Object.keys(F.attackers).length === 6 && F.waves.surges.length === 2 && schedule(F, 1).length >= 100, `${schedule(F, 1).length} attackers`)
  let s = board([{ kind: 'raider', row: 1, x: 6 }, { kind: 'raider', row: 2, x: 6 }]); place(s, 'tar', 1, 0)
  run(s, 6)
  check('a tar hit slows the raider in its lane only', s.foes[0].x > s.foes[1].x + 0.1, `${s.foes[0].x.toFixed(2)} vs ${s.foes[1].x.toFixed(2)}`)
  s = board([{ kind: 'raider', row: 2, x: 4.0 }, { kind: 'raider', row: 1, x: 3.6 }, { kind: 'raider', row: 2, x: 7.5 }, { kind: 'raider', row: 4, x: 3.5 }]); place(s, 'keg', 2, 3)
  run(s, 0.5); const early = s.foes.length; run(s, 1.0)
  check('a keg waits for its fuse, then clears what is near and nothing else', early === 4 && s.foes.length === 2 && !unitAt(s, 2, 3), `${early} then ${s.foes.length}`)
  s = board([{ kind: 'raider', row: 0, x: 3.2 }]); place(s, 'snare', 0, 2)
  run(s, 6)
  check('a snare that is not armed yet does nothing', s.foes.length === 1 && s.foes[0].hp === 100 && !!unitAt(s, 0, 2), `hp ${s.foes[0]?.hp}`)
  s = board([{ kind: 'raider', row: 0, x: 6 }]); place(s, 'snare', 0, 2)
  run(s, 16)
  check('an armed snare takes the raider', s.foes.length === 0 && !unitAt(s, 0, 2))
  s = board([{ kind: 'vaulter', row: 0, x: 5 }, { kind: 'raider', row: 1, x: 5 }]); place(s, 'shield', 0, 3); place(s, 'shield', 0, 1); place(s, 'shield', 1, 3)
  run(s, 6)
  check('a vaulter jumps the first shield and is stopped by the second', s.foes[0].x < 3 && s.foes[0].x > 1.5 && s.foes[1].x > 3.5, `${s.foes[0].x.toFixed(2)} / ${s.foes[1].x.toFixed(2)}`)
  const raw = read('field'); raw.waves.surges[0].at = 999
  check('refuses a charge planned after the last one', !loadPack(raw).ok)
}

console.log('--- unit language')
{
  const run = (src, fn, args, host = {}) => { const c = compile(src, Object.keys(host)); if (!c.ok) return 'refused: ' + c.error; try { return c.run(fn, args, host) } catch (e) { return 'stopped: ' + e.message } }
  check('sums a list', run('function f(l){ let s=0 for (let x of l){ if (x>1){ s=s+x } } return s }', 'f', [[1, 2, 3]]) === 5)
  check('records, lists and recursion', run('function f(n){ let o={a:[1]} o.a[1]=n return n<2 ? n : f(n-1)+f(n-2)+o.a[1]*0 }', 'f', [10]) === 55)
  check('calls a game function', run('function f(){ return twice(4) }', 'f', [], { twice: (x) => x * 2 }) === 8)
  check('an endless loop is stopped', run('function f(){ while(true){ } }', 'f', []) === 'stopped: took too many steps')
  check('endless recursion is stopped', String(run('function f(){ return f() }', 'f', [])).startsWith('stopped:'))
  check('cannot reach JavaScript through a value', run('function f(o){ return o.constructor }', 'f', [{}]) === null && run('function f(o){ return o.__proto__ }', 'f', [[]]) === null)
  check('refuses a name it was not given', String(run('function f(){ return window }', 'f', [])).includes('unknown name "window"') && String(run('function f(){ return fetch(1) }', 'f', [])).includes('unknown function "fetch"'))
  check('cannot change what belongs to the game', String(run('function f(o){ o.hp = 9 }', 'f', [Object.freeze({ hp: 1 })])).startsWith('stopped:'))
  check('no game function is hidden by a helper of the language', HOST_NAMES.every((n) => !BUILTIN_NAMES.includes(n)))
}
console.log('--- unit code in a day')
{
  const O = packs.odd
  const board = (foes) => { const s = newGame(O, 1); s.arrivals = [{ at: 9999, kind: 'marauder', row: 0 }]; s.grain = 9999; s.foes = foes.map((f, i) => ({ id: 1000 + i, hp: O.attackers[f.kind].hp, mem: Object.create(null), thinkT: 0, ...f })); return s }
  check('the odd stage: 7 defenders and 3 attackers run their own code', Object.values(O.defenders).filter((d) => d.prog).length === 7 && Object.values(O.attackers).filter((d) => d.prog).length === 3)
  let s = board([{ kind: 'marauder', row: 4, x: 8 }, { kind: 'marauder', row: 0, x: 3 }]); place(s, 'beekeeper', 2, 0)
  run(s, 3.1)
  check('beekeeper stings the raider nearest the fence, in another lane', s.foes.find((f) => f.id === 1001).hp === 100 - 44 && s.foes.find((f) => f.id === 1000).hp === 100, JSON.stringify(s.foes.map((f) => f.hp)))
  s = board([{ kind: 'hulk', row: 2, x: 8.5 }, { kind: 'hulk', row: 0, x: 4 }]); place(s, 'beekeeper', 2, 0)
  run(s, 3.1)
  check('the bees reach 4 cells and no further', s.foes[0].hp === 260 && s.foes[1].hp === 260 - 44 && s.trails.length + 1 > 0, JSON.stringify(s.foes.map((f) => f.hp)))
  s = board([{ kind: 'marauder', row: 1, x: 3.2 }]); place(s, 'briar', 1, 2)
  run(s, 2)
  check('briar hurts whoever bites it', s.foes[0].hp < 100 && unitAt(s, 1, 2).hp < 320, `foe ${s.foes[0].hp}`)
  s = board([{ kind: 'marauder', row: 1, x: 5 }, { kind: 'marauder', row: 4, x: 5 }]); place(s, 'scarecrow', 2, 2)
  run(s, 1.2)
  check('scarecrow pulls a raider in from the lane beside, not from far lanes', s.foes[0].row === 2 && s.foes[1].row === 4)
  s = board([{ kind: 'marauder', row: 2, x: 4 }]); place(s, 'bell', 2, 2)
  run(s, 1.1); const thrown = s.foes[0].x; run(s, 1)
  check('bell throws a raider back and holds it', thrown > 5.1 && Math.abs(s.foes[0].x - thrown) < 0.05, `x ${thrown.toFixed(2)} then ${s.foes[0].x.toFixed(2)}`)
  s = board([]); place(s, 'briar', 1, 3); place(s, 'cook', 1, 2); unitAt(s, 1, 3).hp = 100
  run(s, 3.1)
  check('cook heals a hurt neighbour', unitAt(s, 1, 3).hp === 190)
  s = board([{ kind: 'hulk', row: 0, x: 8.9 }]); place(s, 'apprentice', 0, 0)
  run(s, 1.6); const first = s.shots[0]?.dmg; s.shots = []; s.units[0].age = 100; run(s, 1.5)
  check('apprentice shoots harder the longer it has stood', first === 12 && s.shots[0]?.dmg === 12 + 16, `${first} then ${s.shots[0]?.dmg}`)
  { let win = 0, gone = 0; for (let seed = 1; seed <= 30; seed++) { const g = newGame(O, seed); g.arrivals = [{ at: 9999, kind: 'marauder', row: 0 }]; place(g, 'dice', 2, 2); win += g.drops.length; run(g, 0.1); gone += unitAt(g, 2, 2) ? 0 : 1 }
    check('dice man sometimes pays, and is always gone at once', win > 3 && win < 25 && gone === 30, `${win} of 30 paid`) }
  s = board([{ kind: 'thief', row: 0, x: 3 }]); s.drops.push({ id: 77, row: 0, x: 2.6, amount: 25, t: 10 }, { id: 78, row: 3, x: 2.6, amount: 25, t: 10 })
  run(s, 0.6)
  check('thief takes the coin in its lane only', s.drops.length === 1 && s.drops[0].id === 78 && s.grain === 9999)
  s = board([{ kind: 'drummer', row: 1, x: 6 }, { kind: 'marauder', row: 1, x: 7 }, { kind: 'marauder', row: 4, x: 7 }])
  run(s, 1.1); const n0 = s.foes[1].x, f0 = s.foes[2].x; run(s, 4)
  const near = n0 - s.foes[1].x, far = f0 - s.foes[2].x
  check('a raider that hears the drummer walks 1.7 times as fast', Math.abs(near / far - 1.7) < 0.12 && s.says.some((t) => t.text === '♪'), `walked ${near.toFixed(2)} against ${far.toFixed(2)} cells in 4 s`)
  s = board([{ kind: 'brood', row: 2, x: 3, hp: 1 }]); place(s, 'beekeeper', 2, 0)
  run(s, 1.6)
  check('three mites crawl out of a fallen brood', s.foes.length === 3 && s.foes.every((f) => f.kind === 'mite') && s.killed === 1)

  // ---- "The Long Night of Lights": a whole set added as two data files (packs/lights.json, arts/lights_emberlow.json)
  if (packs.lights) {
    const L = packs.lights
    const lit = (foes) => { const s = newGame(L, 1); s.arrivals = [{ at: 9999, kind: 'hush', row: 0 }]; s.grain = 99999; s.trickle = -1e9; s.foes = foes.map((f, i) => ({ id: 1000 + i, hp: L.attackers[f.kind].hp, mem: Object.create(null), thinkT: 0, ...f })); return s }
    const hold = (s) => { for (const f of s.foes) { f.slow = 0; f.slowT = 1e9 } return s }      // creatures that stand still, so a check is about one thing
    check('the lights set: 9 defenders, 7 attackers; 6 defenders and 3 attackers run their own code; a plain producer, shooter and wall for the plain player',
      Object.keys(L.defenders).length === 9 && Object.keys(L.attackers).length === 7 && Object.values(L.defenders).filter((d) => d.prog).length === 6 && Object.values(L.attackers).filter((d) => d.prog).length === 3
      && L.defenders.chandler.abilities[0].type === 'produce' && L.defenders.taper.abilities[0].type === 'shoot' && !L.defenders.lantern.prog && L.defenders.lantern.abilities.length === 0
      && L.defenders.lantern.hp / L.defenders.lantern.cost > L.defenders.beacon.hp / L.defenders.beacon.cost && L.currency === 'Wax')
    s = lit([]); place(s, 'taper', 0, 1); place(s, 'chandler', 1, 1); place(s, 'lantern', 2, 1)
    run(s, 60.1); const t60 = unitAt(s, 0, 1).hp; run(s, 100)
    check('a taper burns its own wax and is gone in about 150 s; a chandler and a lantern do not burn', t60 === 120 - 12 * 4 && !unitAt(s, 0, 1) && unitAt(s, 1, 1).hp === 60 && unitAt(s, 2, 1).hp === 450, `taper ${t60} after 60 s`)
    s = hold(lit([{ kind: 'damp', row: 0, x: 8.9, hp: 99999 }])); place(s, 'flare', 0, 0)
    { const dmg = []; for (let t = 0; t < 60; t += DT) { step(s, DT); for (const sh of s.shots) if (!sh.seen) { sh.seen = true; dmg.push(sh.dmg) } }
      check('a flare shoots harder the shorter it gets, and burns out in under a minute', dmg[0] === 15 && dmg.every((d, i) => i === 0 || d > dmg[i - 1]) && dmg.at(-1) > 55 && !unitAt(s, 0, 0), `${dmg.length} shots, ${dmg[0]} to ${dmg.at(-1)?.toFixed(1)}`) }
    s = hold(lit([{ kind: 'hush', row: 0, x: 2.2, hp: 1000 }, { kind: 'hush', row: 1, x: 1.5, hp: 1000 }, { kind: 'hush', row: 3, x: 0.9, hp: 1000 }])); place(s, 'flare', 0, 0); unitAt(s, 0, 0).hp = 0.5
    run(s, 1.4)
    check('a flare that burns right out goes with a flash that hurts all within 1.5 cells', !unitAt(s, 0, 0) && s.foes[1].hp === 920 && s.foes[2].hp === 1000 && s.says.some((t) => t.text === 'fwoosh'), JSON.stringify(s.foes.map((f) => f.hp)))
    s = lit([{ kind: 'hush', row: 0, x: 1.05, hp: 1000 }]); place(s, 'flare', 0, 0); unitAt(s, 0, 0).hp = 3
    run(s, 0.6)
    check('a flare that is bitten down makes no flash', !unitAt(s, 0, 0) && s.foes[0].hp === 1000 && s.says.length === 0)
    s = lit([{ kind: 'moth', row: 0, x: 6 }]); place(s, 'taper', 0, 1); place(s, 'beacon', 2, 3)
    run(s, 1.05); const m1 = s.foes[0].row; run(s, 1)
    check('a dusk-moth leaves a taper in its own lane for the fullest flame, one lane a second', m1 === 1 && s.foes[0].row === 2, `rows ${m1}, ${s.foes[0].row}`)
    s = lit([{ kind: 'moth', row: 4, x: 8.5 }]); place(s, 'taper', 0, 1); run(s, 3)
    check('a moth further than 4 cells from any flame keeps its lane', s.foes[0].row === 4)
    s = lit([{ kind: 'gust', row: 1, x: 5.2 }]); place(s, 'taper', 1, 3); run(s, 2.05)
    check('a gust blows 12 off the first flame within 3 cells', unitAt(s, 1, 3).hp === 108 && s.says.some((t) => t.text === 'whoosh'), `taper ${unitAt(s, 1, 3).hp}`)
    s = lit([{ kind: 'gust', row: 1, x: 6.2 }]); place(s, 'taper', 1, 3); place(s, 'lantern', 1, 4); run(s, 4.1)
    check('a glass lantern in front keeps the gust off the flame behind it', unitAt(s, 1, 3).hp === 120 && unitAt(s, 1, 4).hp < 450, `taper ${unitAt(s, 1, 3).hp}`)
    s = hold(lit([{ kind: 'gust', row: 1, x: 6.2 }])); place(s, 'lantern', 1, 2); place(s, 'taper', 1, 4); run(s, 2.1)
    check('a lantern behind the flame is no shelter', unitAt(s, 1, 4).hp === 108)
    s = hold(lit([{ kind: 'hush', row: 4, x: 6.6, hp: 1000 }])); for (let r = 0; r < 5; r++) place(s, 'sparkler', r, 6)
    run(s, 6)
    check('a sparkler waits for a crowd: one creature does not set it off', s.units.length === 5 && s.foes[0].hp === 1000)
    s = hold(lit([{ kind: 'hush', row: 4, x: 7, hp: 1000 }, { kind: 'hush', row: 4, x: 7.2, hp: 1000 }, { kind: 'hush', row: 0, x: 6.5, hp: 1000 }])); for (let r = 0; r < 5; r++) place(s, 'sparkler', r, 6)
    { const gone = []; let most = 0
      for (let t = 0; t < 8; t += DT) { const n = s.units.length; step(s, DT); most = Math.max(most, n - s.units.length); for (let r = 0; r < 5; r++) if (!unitAt(s, r, 6) && gone[r] === undefined) gone[r] = s.time }
      const gaps = [gone[3] - gone[4], gone[2] - gone[3], gone[1] - gone[2], gone[0] - gone[1]]
      check('sparklers side by side go off one after another, not all in one step; each hurts what is within 1.2 cells', gone[4] > 4 && gone[4] < 4.5 && gaps.every((g) => g > 0.3 && g < 0.95) && most === 1 && s.units.length === 0
        && s.foes[0].hp === 1000 - 80 && s.foes[1].hp === 1000 - 40 && s.foes[2].hp === 1000 - 80, `went at ${gone.map((t) => t?.toFixed(2)).join(', ')} s; foes ${s.foes.map((f) => f.hp)}`) }
    s = hold(lit([{ kind: 'soot', row: 2, x: 6.5, hp: 1 }, { kind: 'hush', row: 3, x: 7, hp: 1000 }])); place(s, 'sparkler', 3, 6); place(s, 'lantern', 1, 6); place(s, 'lantern', 4, 2); place(s, 'lamplighter', 2, 0)
    run(s, 5)
    check('a soot cloud that bursts harms the lights within 1.5 cells, and sets a sparkler off', unitAt(s, 1, 6).hp === 420 && unitAt(s, 4, 2).hp === 450 && !unitAt(s, 3, 6) && s.foes.length === 1 && s.foes[0].hp < 1000 && s.killed === 1, `lantern ${unitAt(s, 1, 6).hp}`)
    s = lit([{ kind: 'hush', row: 4, x: 8 }, { kind: 'hush', row: 1, x: 5 }]); place(s, 'lamplighter', 2, 1); place(s, 'lamplighter', 0, 3); place(s, 'taper', 1, 3)
    run(s, 2.05); const lr = s.units[0].row; run(s, 2)
    check('a lamplighter walks along its column to the lane in most danger and shoots there; a taken cell stops it', lr === 1 && s.units[1].row === 0 && s.shots.some((x) => x.row === 1 && x.dmg === 34 && x.type === 'shot'))
    s = hold(lit([{ kind: 'hush', row: 2, x: 4.05, hp: 1000 }, { kind: 'moth', row: 1, x: 3.8, hp: 1000 }, { kind: 'hush', row: 0, x: 3.5, hp: 1000 }])); place(s, 'beacon', 2, 3)
    run(s, 3.05)
    check('a beacon burns 3 a second; its heat hurts all within 1.3 cells (moths more) and it singes its biter', unitAt(s, 2, 3).hp === 600 - 9 && s.foes[1].hp === 1000 - 45 && s.foes[0].hp < 1000 - 30 - 80 && s.foes[2].hp === 1000, JSON.stringify(s.foes.map((f) => f.hp)))
    s = lit([]); place(s, 'taper', 1, 1); place(s, 'beacon', 2, 3); place(s, 'pourer', 1, 2); place(s, 'lantern', 0, 2); unitAt(s, 0, 2).hp = 10; unitAt(s, 1, 1).hp = 50
    run(s, 3.05)
    check('the wax pourer feeds the most burnt flame next to her, 12 at a time, and never a lantern', unitAt(s, 1, 1).hp === 62 && unitAt(s, 0, 2).hp === 10 && unitAt(s, 2, 3).hp === 591 && s.says.some((t) => t.text === 'wax'))
    s = lit([{ kind: 'damp', row: 0, x: 3 }, { kind: 'pinch', row: 1, x: 6.4 }]); place(s, 'ember', 0, 1); place(s, 'lantern', 1, 5); place(s, 'taper', 1, 3); s.units[2].ab[0].t = -1e9
    run(s, 12)
    check('the damp takes half from flame; a pinch leaps the lantern and bites the candle behind', s.foes[0].hp === 320 - 75 && s.foes[1].x < 5 && unitAt(s, 1, 5).hp === 450 && (unitAt(s, 1, 3)?.hp ?? 0) < 120 - 12, `damp ${s.foes[0].hp}, pinch at ${s.foes[1].x.toFixed(2)}`)
    { let errs = 0, won = 0, says = new Set()
      for (const seed of [2, 5]) { const g = newGame(L, seed), b = makeBot(L); g.grain = 3000
        ;['flare', 'pourer', 'beacon', 'sparkler', 'sparkler', 'lamplighter', 'ember'].forEach((k, i) => place(g, k, i % 5, 2 + (i % 3) * 2))      // the units the plain player would not buy
        while (g.status === 'play' && g.time < 600) { b(g); step(g, DT); for (const t of g.says) says.add(t.text) }
        errs += g.scriptErrors.length; won += g.status === 'won' ? 1 : 0 }
      check('two whole days of lights with every kind of unit on the board: no unit code goes wrong', errs === 0 && won >= 1 && says.has('wax') && says.has('puff'), `won ${won} of 2; said: ${[...says].join(' ')}`) }
  }

  // code that is wrong is refused; code that goes wrong while playing is switched off and the pack judged broken
  const withCode = (code, extra = {}) => { const raw = read('odd'); Object.assign(raw.defenders.beekeeper, { code }, extra); return raw }
  const refused = (name, code, expect) => { const r = loadPack(withCode(code)); check('refuses ' + name, !r.ok && r.errors.some((e) => e.includes(expect)), r.errors.join('; ')) }
  refused('unit code with a syntax error', 'function think(me) { let = }', 'code: line 1')
  refused('unit code that calls something the game does not offer', 'function think(me) { fetch("http://x") }', 'unknown function "fetch"')
  refused('unit code with no function the game calls', 'function helper(a) { return a }', 'has none of the functions')
  refused('a hook with the wrong number of values', 'function think() { }', 'think must take 1')
  refused('unit code that is too long', 'function think(me) { }' + ' '.repeat(4000), 'code')
  for (const [name, code, expect] of [['loops for ever', 'function think(me) { while (true) { } }', 'too many steps'], ['misuses a game function', 'function think(me) { for (let f of foes()) { hurt(f, "lots") } }', 'not a number']]) {
    const r = loadPack(withCode(code))
    const g = newGame(r.pack, 1); g.grain = 9999; place(g, 'beekeeper', 0, 0); place(g, 'apprentice', 1, 0); for (let t = 0; t < 60; t += DT) step(g, DT)
    const v = judge(r.pack, 3)
    check(`code that ${name} is switched off, the day goes on, and the judge says broken`, r.ok && g.scriptErrors.length === 1 && g.scriptErrors[0].includes(expect) && g.time > 59 && v.verdict === 'broken', `${g.scriptErrors[0]} / ${v.verdict}`)
  }
}

console.log('--- music, scene and gear')
{
  const { compose, toMidi, SCALES } = await import('./music.js')
  const tunes = Object.values(packs).map((p) => [p, compose(p.music)])
  check('every pack gets a tune of its own', tunes.length === Object.keys(packs).length && new Set(tunes.map(([, s]) => JSON.stringify(s.events.filter((e) => e.voice === 'lead').map((e) => e.n)))).size === tunes.length)
  check('a tune is the same every time for the same numbers', JSON.stringify(compose(packs.field.music)) === JSON.stringify(compose(packs.field.music)))
  for (const [p, song] of tunes) {
    const sc = SCALES[p.music.scale], pitched = song.events.filter((e) => !['kick', 'snare', 'hat'].includes(e.voice))
    const voices = new Set(song.events.map((e) => e.voice))
    check(`${p.id}: tune stays in its scale, fits its 64 beats, has tune, bass, chords and drums`,
      pitched.every((e) => sc.includes((((e.n - p.music.root) % 12) + 12) % 12)) && song.events.every((e) => e.t >= 0 && e.t < 64 && e.d > 0 && e.n >= 24 && e.n <= 100)
      && ['lead', 'bass', 'arp', 'kick', 'snare', 'hat'].every((v) => voices.has(v)) && song.events.filter((e) => e.voice === 'lead').length >= 30, `${song.events.length} notes`)
  }
  const mid = toMidi(tunes[0][1]), head = String.fromCharCode(...mid.slice(0, 4)), trk = String.fromCharCode(...mid.slice(14, 18))
  const len = (mid[18] << 24) | (mid[19] << 16) | (mid[20] << 8) | mid[21]
  check('the tune exports as a well-formed MIDI file', head === 'MThd' && trk === 'MTrk' && len === mid.length - 22 && mid.at(-3) === 0xff && mid.at(-2) === 0x2f, `${mid.length} bytes`)
  const F = packs.field
  check('the field stage has a plain shooter and one twice as fast', F.defenders.quickbow.abilities[0].reload * 2 === F.defenders.archer.abilities[0].reload && F.defenders.quickbow.abilities[0].dmg === F.defenders.archer.abilities[0].dmg)
  check('the odd stage has both plain shooters too', !packs.odd.defenders.bowman.prog && !packs.odd.defenders.quickbow.prog && packs.odd.defenders.bowman.abilities[0].type === 'shoot')
  check('field has its own scene; a pack that names none gets defaults', F.scene.backdrop === 'village' && packs.ford.scene.backdrop === 'hills' && packs.ford.music.tempo === 104 && packs.ford.defenders.trader.look.gear === 'sheaf' && packs.ford.defenders.spearman.look.gear === 'pike', `${packs.ford.scene.backdrop} ${packs.ford.defenders.slinger.look.gear}`)
  const bad = (name, change, expect) => { const raw = read('field'); change(raw); const r = loadPack(raw); check('refuses ' + name, !r.ok && r.errors.some((e) => e.includes(expect)), r.errors.join('; ')) }
  bad('gear that does not exist', (p) => { p.defenders.archer.look.gear = 'laser' }, 'look.gear')
  bad('a backdrop that does not exist', (p) => { p.scene.backdrop = 'moon' }, 'scene.backdrop')
  bad('a tempo out of range', (p) => { p.music.tempo = 900 }, 'music.tempo')
}

console.log('--- kits and art packs: the look as add-on files (no canvas, no page)')
{
  const A = await import('./artpack.js')
  const file = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
  const P = { ...packs, harbour: loadPack(JSON.parse(file('./packs_extra/harbour.json'))).pack }
  const idx = A.readIndex(JSON.parse(file('./arts/index.json'))), kits = new Map(), shipped = {}
  for (const id of idx.kits) {
    const r = A.loadKit(JSON.parse(file(`./arts/${id}.json`)))
    check(`arts/${id}.json is a kit and loads`, r.ok && r.kit.id === id, r.errors.join('; '))
    if (r.ok) { kits.set(id, r.kit); if (id === idx.dflt) kits.set('', r.kit) }
  }
  check('the index names a default kit, for rule packs that have no art pack', !!kits.get('') && idx.kits.length >= 2 && idx.arts.length >= 5, JSON.stringify(idx))
  for (const id of idx.arts) {
    const r = A.loadArt(JSON.parse(file(`./arts/${id}.json`)), kits)
    check(`arts/${id}.json loads`, r.ok, r.errors.join('; '))
    if (!r.ok) continue
    shipped[id] = r.art
    const c = A.checkArt(P[r.art.for], r.art)
    check(`${id}: fits "${r.art.for}", every unit draws in every pose, in its box and in budget`, c.ok && c.ms < 5000 && c.maxOps <= A.LIMITS.ops && c.placeholders === 0, c.ok ? `kit ${r.art.kit.id}: ${c.kit} units by the kit, ${c.coded} by own code, ${c.pictures} pictures; ${c.lists} drawings, at most ${c.maxOps} shapes, ${Math.round(c.ms)} ms` : c.problems.join('; '))
  }
  const F = P.field, story = shipped.field_storybook, frost = shipped.field_frostnight
  for (const p of Object.values(P)) for (const [kid, kit] of kits) {
    if (!kid) continue
    const c = A.checkArt(p, null, undefined, A.makeArtist(p, null, undefined, undefined, kit))
    check(`${kid} alone draws every unit of "${p.id}" (a kit fits any rule pack)`, c.ok && c.kit === Object.keys(p.defenders).length + Object.keys(p.attackers).length && c.placeholders === 0, c.ok ? `${c.kit} units, ${c.lists} drawings, at most ${c.maxOps} shapes, ${Math.round(c.ms)} ms` : c.problems.join('; '))
  }
  check('one rule pack, several looks: field has three art packs, on two kits', Object.values(shipped).filter((a) => a.for === 'field').length === 3 && new Set(Object.values(shipped).filter((a) => a.for === 'field').map((a) => a.kit.id)).size === 2)
  {
    const a = A.makeArtist(F, shipped.field_critters), b = A.makeArtist(F, story), la = a.list('defender', 'archer', 'idle', 0), lb = b.list('defender', 'archer', 'idle', 0)
    check('the same archer under two kits is two different drawings', !!la && !!lb && JSON.stringify(la.ops) !== JSON.stringify(lb.ops) && a.source('defender', 'archer') === 'kit' && b.source('defender', 'archer') === 'kit', `${la && la.ops.length} and ${lb && lb.ops.length} shapes`)
  }
  check('the storybook art pack is exactly the default style', JSON.stringify(A.resolveStyle(F, story)) === JSON.stringify(A.resolveStyle(F, null)))
  const sa = A.resolveStyle(F, story), sb = A.resolveStyle(F, frost)
  check('the frost night style differs in ink, outline, ground, hour, weather, coin and font', sa.palette.ink !== sb.palette.ink && sa.outline !== sb.outline && sb.ground.kind === 'snow' && sb.time === 'night' && sb.weather === 'snow' && sb.coin.kind === 'gem' && sa.font !== sb.font)
  check('frost night draws at least 4 units by its own code and one from a picture', [...Object.values(frost.defenders), ...Object.values(frost.attackers)].filter((u) => u.code).length >= 4 && !!frost.defenders.shield.image, Object.entries({ ...frost.defenders, ...frost.attackers }).filter(([, u]) => u.code).map(([k]) => k).join(', '))
  check('a rule pack with no art pack takes its ground and scene as the style\'s hints', A.resolveStyle(P.ford, null).ground.colours[0] === P.ford.ground[0] && A.resolveStyle(P.ford, null).backdrop.kind === 'hills' && A.resolveStyle(P.ford, null).ground.kind === 'earth' && A.resolveStyle(null, null).palette.ink === '#3a2719')
  {
    const before = JSON.stringify(F, (k, v) => (k === 'prog' ? undefined : v))
    const st = A.resolveStyle(F, frost), d = A.dress(F, frost, st)
    check('dressing: the style\'s cloth set and the art pack\'s look words lie over the rule pack\'s own', d.defenders.farmer.look.fill === st.palette.cloth[0] && d.defenders.quickbow.look.hat === 'hood' && d.attackers.runner.look.gear === 'spear' && d.defenders.quickbow.abilities[0].shot.shape === 'shard' && d.defenders.quickbow.abilities[0].dmg === 20)
    check('dressing never changes the rule pack', JSON.stringify(F, (k, v) => (k === 'prog' ? undefined : v)) === before && F.defenders.quickbow.look.hat === 'band')
  }
  {
    const ford = A.makeArtist(P.ford, shipped.ford_crossing), l = ford.list('defender', 'slinger', 'idle', 0)
    check('ford: the slinger is the kit\'s figure with a free hand, and a sling drawn in that hand by the art pack\'s own code', ford.source('defender', 'slinger') === 'code' && /figure\(me, \{gear: 'none'[^}]*hand:/.test(shipped.ford_crossing.defenders.slinger.src) && !!l && l.ops.filter((o) => o[0] === 'path').length > 30 && l.ops.filter((o) => o[0] === 'line').length >= 2 && l.ops.some((o) => o[0] === 'ellipse'), l ? `${l.ops.length} shapes` : ford.errors.join('; '))
    const hs = A.resolveStyle(P.harbour, shipped.harbour_silver), hd = A.dress(P.harbour, shipped.harbour_silver, hs), har = A.makeArtist(P.harbour, shipped.harbour_silver)
    const m = har.list('defender', 'merchant', 'idle', 0)
    const [, sat, lum] = A.hslOf(hs.coin.colour)
    check('harbour: the merchant holds no wheat, the coin is silver, the planks are planks', !!m && /figure\(me, \{gear: 'none'/.test(shipped.harbour_silver.defenders.merchant.src) && hs.coin.kind === 'coin' && sat < 0.25 && lum > 0.7 && hs.ground.kind === 'planks' && hs.backdrop.kind === 'quay', `coin ${hs.coin.colour}`)
    const gears = Object.values(hd.attackers).map((a) => a.look.gear), plain = Object.values(P.harbour.attackers).map((a) => a.look.gear)
    check('harbour: by the rules alone all attackers carry clubs; dressed, none of the three looks alike', plain.every((x) => x === 'club') && new Set(gears.map((x, i) => x + Object.values(hd.attackers)[i].look.hat + har.has('attacker', Object.keys(hd.attackers)[i]))).size === 3, `${plain.join(' ')} -> ${gears.join(' ')}`)
  }
  check('the rules know nothing of art: engine.js, judge.js and script.js import no art file', ['engine.js', 'judge.js', 'judge-worker.js', 'script.js'].every((f) => !/artpack|art\.js|skin\.js|scene\.js/.test(file('./' + f))))
  check('art code cannot use the game\'s functions, and unit code cannot use the drawing ones', !compile('function draw(me) { hurt(me, 5) }', A.DRAW_NAMES).ok && !compile('function think(me) { circle(0, 0, 5, "#ffffff") }', HOST_NAMES).ok && !A.DRAW_NAMES.some((n) => ['hurt', 'heal', 'drop', 'spawn', 'die', 'foes', 'units'].includes(n)))

  {
    const md = file('./README.md'), from = md.indexOf('### A complete small example'), to = md.indexOf('Check it with `node check.mjs my_art.json`')
    const ex = md.slice(from, to).split('\n').filter((l) => l.startsWith('    ')).map((l) => l.slice(4)).join('\n')
    let r = { ok: false, errors: ['not found'] }, c = { ok: false, problems: [] }
    try { r = A.loadArt(JSON.parse(ex), kits); if (r.ok) c = A.checkArt(P[r.art.for], r.art) } catch (e) { r.errors = [e.message] }
    check('the example art pack in README.md loads and draws', r.ok && c.ok && c.coded === 2, [...r.errors, ...c.problems].join('; '))
    const kf = md.indexOf('### A complete small kit'), kt = md.indexOf('Check it with `node check.mjs my_kit.json`')
    const kx = md.slice(kf, kt).split('\n').filter((l) => l.startsWith('    ')).map((l) => l.slice(4)).join('\n')
    let kr = { ok: false, errors: ['not found'] }, kc = { ok: false, problems: [] }
    try { kr = A.loadKit(JSON.parse(kx)); if (kr.ok) kc = A.checkArt(F, null, undefined, A.makeArtist(F, null, undefined, undefined, kr.kit)) } catch (e) { kr.errors = [e.message] }
    check('the example kit in README.md loads and draws every unit of field', kr.ok && kc.ok && kc.kit === 15, [...kr.errors, ...kc.problems].join('; '))
  }

  console.log('--- the game holds no figure art: tokens without a kit, and only what a kit draws with one')
  {
    const art = await import('./art.js'), { makeSkin } = await import('./skin.js')
    // a canvas that only writes down what is asked of it
    const paper = () => { const log = [], state = { globalAlpha: 1 }; return { log, ctx: new Proxy(state, { get(t, k) { if (k in t) return t[k]; return (...a) => { log.push([k, ...a]) } }, set(t, k, v) { t[k] = v; return true } }) } }
    const drawAll = (skin, ctx) => { art.use(ctx); skin.use(); for (const k of Object.keys(skin.D)) for (const pose of A.POSES) skin.pose('defender', k, pose, 0.3, 0.5); for (const k of Object.keys(skin.A)) for (const pose of A.POSES) skin.pose('attacker', k, pose, 0.3) }
    for (const p of Object.values(P)) {
      const bare = makeSkin(p, null, 'arts/', null), all = [...Object.keys(p.defenders).map((k) => ['defender', k]), ...Object.keys(p.attackers).map((k) => ['attacker', k])]
      const { log, ctx } = paper()
      drawAll(bare, ctx)
      const letters = log.filter((c) => c[0] === 'fillText').map((c) => c[1]), curves = log.filter((c) => ['quadraticCurveTo', 'bezierCurveTo', 'lineTo', 'clip'].includes(c[0])).length
      check(`${p.id} with no kit and no art pack: every unit is the plain token (a disc or a box with a letter)`, all.every(([s, k]) => bare.source(s, k) === 'placeholder' && bare.artist.frame(s, k, 'idle', 0) === null) && bare.check().placeholders === all.length && letters.length === all.length * A.POSES.length && letters.every((t) => /^.$/u.test(t)) && curves === 0 && bare.errors.length === 0, `${letters.length} tokens drawn, ${curves} curves or lines`)
    }
    {
      // a kit that draws one red dot for a defender and one blue box for an attacker: then that is ALL the game paints for a unit
      const dot = A.loadKit({ kind: 'kit', id: 'dots', name: 'Dots', code: `function draw_defender(me) { circle(0, -20, 7, '#ff0000') } function draw_attacker(me) { rect(-8, -30, 16, 30, '#0000ff', 0) }` })
      const skin = makeSkin(F, null, 'arts/', dot.kit), { log, ctx } = paper()
      drawAll(skin, ctx)
      const n = Object.keys(F.defenders).length, m = Object.keys(F.attackers).length, P6 = A.POSES.length
      const arcs = log.filter((c) => c[0] === 'arc'), boxes = log.filter((c) => c[0] === 'roundRect'), other = log.filter((c) => ['ellipse', 'quadraticCurveTo', 'bezierCurveTo', 'lineTo', 'fillText', 'clip', 'drawImage'].includes(c[0]))
      check('with a kit that draws one dot per defender and one box per attacker, the game paints exactly those and nothing of its own', dot.ok && arcs.length === n * P6 && arcs.every((c) => c[3] === 7) && boxes.length === m * P6 && other.length === 0, `${arcs.length} dots, ${boxes.length} boxes, ${other.length} other shapes`)
    }
    {
      const WORDS = [...A.GEAR, ...A.FOE_GEAR, ...A.HATS, ...A.SHAPES].filter((w) => !['none', 'round', 'sack'].includes(w))      // ('sack' is also a kind of coin)
      const hits = []
      for (const f of ['art.js', 'skin.js', 'scene.js', 'index.html', 'concept.html', 'phone.js']) { const src = file('./' + f); for (const w of WORDS) if (new RegExp(`['"\`]${w}['"\`]`).test(src)) hits.push(`${f}: '${w}'`) }
      const core = file('./art.js') + file('./skin.js'), ap = file('./artpack.js')
      const drawsInLoader = /getContext|\.fill\(|\.stroke\(|beginPath|quadraticCurveTo/.test(ap)
      check('the game\'s own files name no gear, hat or body shape, and define no figure function: nothing in them can draw one', hits.length === 0 && !/function (person|face|hair|hat|hatBack|defGear|foeGear|tool|pit|barrel|wall|planks|defender|attacker|attackerBody|headPart|poseView)\b/.test(core) && !drawsInLoader, hits.join(', '))
      check('the painter still offers the token, the replay and the generic pieces', ['token', 'replay', 'sprite', 'shadow', 'bar', 'coin', 'shot'].every((n) => typeof art[n] === 'function') && !('defender' in art) && !('attacker' in art))
    }
  }

  console.log('--- kits and art packs: the loader')
  const base = () => ({ id: 'x', name: 'X', for: 'field', style: {}, defenders: {}, attackers: {} })
  const refuse = (name, change, expect) => { const raw = base(); change(raw); const r = A.loadArt(raw, kits); check(`refuses ${name}`, !r.ok && r.art === null && r.errors.some((e) => e.includes(expect)), r.errors[0] || 'accepted') }
  check('accepts the smallest art pack; it gets the default kit', A.loadArt({ id: 'x', name: 'X', for: 'field' }, kits).ok && A.loadArt({ id: 'x', name: 'X', for: 'field' }, kits).art.kit === kits.get('') && A.loadArt({ id: 'x', name: 'X', for: 'field' }).art.kit === null)
  check('refuses something that is not an object', !A.loadArt([1]).ok && !A.loadArt(null).ok && !A.loadArt('art').ok && !A.loadKit([1]).ok && !A.loadKit(null).ok)
  refuse('an unknown key at the top', (a) => { a.rules = {} }, 'art.rules: is not a known key')
  refuse('a missing "for"', (a) => { delete a.for }, 'for: must be the id')
  refuse('a kit that is not loaded', (a) => { a.kit = 'kit_marble' }, 'kit: the kit "kit_marble" is not loaded')
  refuse('a kit given as code instead of a name', (a) => { a.kit = { code: 'function draw_defender(me) { }' } }, 'kit: must be the id of a kit')
  refuse('code that calls a function its kit does not have', (a) => { a.kit = 'kit_critters'; a.defenders.farmer = { code: 'function draw(me) { head(me, 0, -50, 12, {}) }' } }, 'unknown function "head"')
  refuse('code that calls a kit function with the wrong number of values', (a) => { a.defenders.farmer = { code: 'function draw(me) { figure(me) }' } }, '"figure" takes 2 value(s)')
  refuse('an unknown style key', (a) => { a.style.glow = 1 }, 'style.glow: is not a known key')
  refuse('an unknown palette name', (a) => { a.style.palette = { blood: '#ff0000' } }, 'style.palette.blood')
  refuse('a colour that is not a colour', (a) => { a.style.palette = { ink: 'red' } }, 'style.palette.ink: must be a colour')
  refuse('a colour with script in it', (a) => { a.style.ui = { bg: '#000000;background:url(x)' } }, 'style.ui.bg')
  refuse('an outline out of range', (a) => { a.style.outline = 9 }, 'style.outline')
  refuse('a head size given as text', (a) => { a.style.head = '1.2' }, 'style.head')
  refuse('a ground that does not exist', (a) => { a.style.ground = { kind: 'lava' } }, 'style.ground.kind')
  refuse('an hour that does not exist', (a) => { a.style.time = 'noon' }, 'style.time')
  refuse('a coin that does not exist', (a) => { a.style.coin = { kind: 'banknote' } }, 'style.coin.kind')
  refuse('a font by name', (a) => { a.style.font = 'Comic Sans' }, 'style.font')
  refuse('a cloth set that is too long', (a) => { a.style.palette = { cloth: Array(11).fill('#112233') } }, 'style.palette.cloth')
  refuse('a sky of three colours', (a) => { a.style.backdrop = { sky: ['#112233', '#112233', '#112233'] } }, 'style.backdrop.sky')
  refuse('a unit key it does not know', (a) => { a.defenders.farmer = { size: 3 } }, 'defenders.farmer.size')
  refuse('rules slipped into a unit', (a) => { a.defenders.farmer = { hp: 9999 } }, 'defenders.farmer.hp: is not a known key')
  refuse('gear that does not exist', (a) => { a.attackers.raider = { gear: 'laser' } }, 'attackers.raider.gear')
  refuse('code that does not compile', (a) => { a.defenders.farmer = { code: 'function draw(me) { circle(0, 0 }' } }, 'defenders.farmer.code: line 1')
  refuse('code that calls something the art is not given', (a) => { a.defenders.farmer = { code: 'function draw(me) { fetch("x") }' } }, 'unknown function "fetch"')
  refuse('code that reaches for the page', (a) => { a.defenders.farmer = { code: 'function draw(me) { let d = document }' } }, 'unknown name "document"')
  refuse('unit code that tries the scene\'s functions', (a) => { a.defenders.farmer = { code: 'function draw(me) { let p = spot(1, 1) }' } }, 'unknown function "spot"')
  refuse('code with no draw function', (a) => { a.defenders.farmer = { code: 'function paint(me) { shadow(20) }' } }, 'has no function draw(me)')
  refuse('a draw function with two values', (a) => { a.defenders.farmer = { code: 'function draw(me, x) { shadow(20) }' } }, 'draw must take 1 value')
  refuse('code that is too long', (a) => { a.defenders.farmer = { code: 'function draw(me) { shadow(20) }' + ' '.repeat(6000) } }, 'at most 6000 characters')
  refuse('scene code with no draw_scene', (a) => { a.scene = { code: 'function draw(me) { shadow(20) }' } }, 'has no function draw_scene(me)')
  refuse('both code and a picture for one unit', (a) => { a.defenders.farmer = { code: 'function draw(me) { shadow(20) }', image: { src: 'a.png', w: 32, h: 32, frames: { idle: [0, 1] } } } }, 'give code or an image, not both')
  refuse('a picture from another site', (a) => { a.defenders.farmer = { image: { src: 'https://example.com/a.png', w: 32, h: 32, frames: { idle: [0, 1] } } } }, 'image.src')
  refuse('a picture path that climbs out of the folder', (a) => { a.defenders.farmer = { image: { src: '../../etc/x.png', w: 32, h: 32, frames: { idle: [0, 1] } } } }, 'image.src')
  refuse('a picture that is not PNG or WebP', (a) => { a.defenders.farmer = { image: { src: 'data:image/svg+xml;base64,AAAA', w: 32, h: 32, frames: { idle: [0, 1] } } } }, 'image.src')
  refuse('a picture that is too large', (a) => { a.defenders.farmer = { image: { src: 'data:image/png;base64,' + 'A'.repeat(300000), w: 32, h: 32, frames: { idle: [0, 1] } } } }, 'is larger than')
  refuse('a picture with no idle frames', (a) => { a.defenders.farmer = { image: { src: 'a.png', w: 32, h: 32, frames: { walk: [0, 2] } } } }, 'frames.idle: is missing')
  refuse('a picture with a pose it does not know', (a) => { a.defenders.farmer = { image: { src: 'a.png', w: 32, h: 32, frames: { idle: [0, 1], dance: [1, 2] } } } }, 'frames.dance')
  refuse('too many units', (a) => { for (let i = 0; i < 11; i++) a.defenders['u' + i] = {} }, 'at most 10 entries')
  {
    const kbase = () => ({ kind: 'kit', id: 'k', name: 'K', code: 'function draw_defender(me) { shadow(20) } function draw_attacker(me) { shadow(20) }' })
    const refuseKit = (name, change, expect) => { const raw = kbase(); change(raw); const r = A.loadKit(raw); check(`refuses a kit ${name}`, !r.ok && r.kit === null && r.errors.some((e) => e.includes(expect)), r.errors[0] || 'accepted') }
    check('accepts the smallest kit', A.loadKit(kbase()).ok)
    refuseKit('with an unknown key', (k) => { k.onload = 'x' }, 'kit.onload: is not a known key')
    refuseKit('that does not say it is a kit', (k) => { delete k.kind }, 'kind: must be "kit"')
    refuseKit('with no draw_attacker', (k) => { k.code = 'function draw_defender(me) { shadow(20) }' }, 'has no function draw_attacker(me)')
    refuseKit('whose draw_defender takes two values', (k) => { k.code = 'function draw_defender(me, x) { } function draw_attacker(me) { }' }, 'draw_defender must take 1 value')
    refuseKit('whose code does not compile', (k) => { k.code = 'function draw_defender(me) { circle(0, 0 }' }, 'code: line 1')
    refuseKit('that reaches for the page', (k) => { k.code += ' function x() { return window }' }, 'unknown name "window"')
    refuseKit('that calls something a kit is not given', (k) => { k.code += ' function x() { fetch("http://x") }' }, 'unknown function "fetch"')
    refuseKit('that tries the game\'s rule functions', (k) => { k.code += ' function x(me) { hurt(me, 5) }' }, 'unknown function "hurt"')
    refuseKit('that is too long', (k) => { k.code += ' '.repeat(A.LIMITS.kitCode) }, `at most ${A.LIMITS.kitCode} characters`)
    refuseKit('that takes the name of a drawing function', (k) => { k.code += ' function circle(x) { }' }, '"circle" is already taken')
    const idxOld = A.readIndex(['a_one', 'b_two', 7, '../x']), idxBad = A.readIndex({ default_kit: 'nope', kits: ['k1'], arts: 'x' })
    check('the index is read strictly: bad ids are dropped, a default kit must be one of the kits', idxOld.arts.join() === 'a_one,b_two' && idxOld.kits.length === 0 && idxBad.dflt === '' && idxBad.kits.join() === 'k1' && idxBad.arts.length === 0 && A.readIndex(null).arts.length === 0)
  }
  {
    const ok = A.loadArt({ id: 'x', name: 'X', for: 'field', defenders: { farmer: { image: { src: 'data:image/png;base64,iVBORw0KGgo=', w: 32, h: 40, cols: 2, feet: [16, 38], scale: 1.5, frames: { idle: [0, 2], hurt: [2, 1] } } } } })
    check('accepts a small picture given as a data: URL, with its frames', ok.ok && ok.art.defenders.farmer.image.frames.idle[1] === 2 && ok.art.defenders.farmer.image.scale === 1.5, ok.errors.join('; '))
    const r = A.loadArt(JSON.parse(file('./arts_extra/broken.json')), kits)
    check('arts_extra/broken.json is refused, with every problem named', !r.ok && r.errors.length >= 10 && r.errors.some((e) => e.includes('unknown function "fetch"')) && r.errors.some((e) => e.includes('style.time')), `${r.errors.length} problems`)
    const a1 = A.loadArt({ id: 'x', name: 'X', for: 'field', defenders: { dragon: { hat: 'cap' } } }).art, a2 = A.loadArt({ id: 'x', name: 'X', for: 'ford' }).art
    check('an art pack that names a unit its rule pack does not have does not fit', A.fitArt(a1, F).some((e) => e.includes('defenders.dragon')) && A.fitArt(a2, F).some((e) => e.includes('for:')) && !A.fitArt(story, F).length)
  }

  console.log('--- kits and art packs: the drawing sandbox and the display list')
  const artWith = (code, side = 'defenders', id = 'farmer') => { const r = A.loadArt({ id: 'x', name: 'X', for: 'field', [side]: { [id]: { code } } }, kits); if (!r.ok) throw new Error(r.errors.join('; ')); return A.makeArtist(F, r.art) }
  const drawn = (code, pose = 'idle', phase = 0) => { const a = artWith(code); return { l: a.list('defender', 'farmer', pose, phase), a } }
  {
    const { l } = drawn(`function draw(me) { shadow(20) circle(0, -20, 10, me.c.fill) push() move(30, -10) turn(90) rect(0, 0, 20, 4, '#ffffff', 2) pop() line([0, 0, 10, -10], me.c.ink, 2) }`)
    check('code is recorded as a display list, not drawn', !!l && JSON.stringify(l.ops.map((o) => o[0])) === JSON.stringify(['shadow', 'circle', 'push', 'move', 'turn', 'rect', 'pop', 'line']) && l.ops[1][4] === F.defenders.farmer.look.fill && l.ops[1][5] === 2.2, JSON.stringify(l && l.ops[1]))
    check('the list knows how far it reaches, through moves and turns', !!l && l.bounds[0] <= -20 && l.bounds[2] >= 30 && l.bounds[2] <= 34 && l.bounds[3] >= 10 && l.bounds[1] <= -30, JSON.stringify(l && l.bounds))
    const { l: p } = drawn(`function draw(me) { path(['M', 0, 0, 'Q', 10, -40, 20, 0, 'A', 0, -20, 8, 0, 180, 'E', 0, -50, 6, 3, 90, 'O', 5, 5, 2, 'R', -30, -10, 10, 10, 2, 'Z'], me.c.fill, 2, null, true) push() clip(['O', 0, -20, 500]) path(['M', -5, 0, 'L', 5, 0], null, 3, '#ff0000', false) pop() }`)
    check('a free shape is checked step by step and recorded; a clip lasts until its pop and does not stretch the reach', !!p && p.ops[0][0] === 'path' && p.ops[0][1].length === 31 && Math.abs(p.ops[0][1][13] - Math.PI) < 0.01 && p.ops[0][5] === true && p.ops[2][0] === 'clip' && p.ops[3][4] === '#ff0000' && p.bounds[1] >= -60 && p.bounds[0] <= -30 && p.bounds[2] <= 25, JSON.stringify(p && p.bounds))
  }
  {
    let runs = 0
    const a = artWith('function draw(me) { circle(me.phase * 10, -20, 10, me.c.fill) }')
    const run = a.art.defenders.farmer.code.run; a.art.defenders.farmer.code.run = (...x) => { runs++; return run(...x) }
    const l1 = a.list('defender', 'farmer', 'idle', 0.5), l2 = a.list('defender', 'farmer', 'idle', 0.5, 0.3, 0.7), l3 = a.list('defender', 'farmer', 'idle', 0.51), l4 = a.list('defender', 'farmer', 'idle', 0.75)
    const fr = a.frame('defender', 'farmer', 'idle', 0.51)
    for (let i = 0; i < 1000; i++) a.list('defender', 'farmer', 'walk', i / 1000, (i % 7) / 7, (i % 5) / 5)
    check(`a drawing is made once per pose and phase step, then replayed: 1004 asks ran the code ${runs} times`, l1 === l2 && l1 === l3 && l1 !== l4 && l1.ops[0][1] === 5 && runs === 3 + A.PHASES + 1, `${a.count} lists kept`)
    check('between two steps the replay is told both drawings and how far along it is', fr.a === l1 && !!fr.b && fr.b.phase === 0.5 + 1 / A.PHASES && Math.abs(fr.f - 0.32) < 0.001 && a.frame('defender', 'farmer', 'idle', 0.5).b === null)
    let hruns = 0
    const h = artWith('function draw(me) { circle(0, -20, 5 + me.hp * 10, me.c.fill) }'), hrun = h.art.defenders.farmer.code.run; h.art.defenders.farmer.code.run = (...x) => { hruns++; return hrun(...x) }
    for (const hp of [1, 0.95, 0.5, 0.51, 0.2]) for (const ch of [0, 0.5, 1]) h.list('defender', 'farmer', 'idle', 0, hp, ch)
    check('a drawing that reads me.hp is made once per step of hp (and one that reads neither hp nor charge, once in all)', hruns === 4 && h.list('defender', 'farmer', 'idle', 0, 0.5, 0).ops[0][3] === 10, `${hruns} runs`)
  }
  {
    const t0 = Date.now(), a = artWith('function draw(me) { let n = 0 while (true) { n = n + 1 } }')
    const l = a.list('defender', 'farmer', 'idle', 0), again = a.list('defender', 'farmer', 'attack', 0.5)
    check('an endless loop is stopped, named, and the unit shown as a token from then on', l === null && again === null && !a.has('defender', 'farmer') && a.source('defender', 'farmer') === 'placeholder' && a.source('defender', 'archer') === 'kit' && a.errors.length === 1 && a.errors[0].includes('defenders.farmer') && a.errors[0].includes('too many steps') && Date.now() - t0 < 500, `${a.errors[0]} (${Date.now() - t0} ms)`)
    const loopKit = A.loadKit({ kind: 'kit', id: 'spin', name: 'Spin', code: 'function draw_defender(me) { while (true) { } } function draw_attacker(me) { circle(0, -20, 9000, me.c.fill) }' })
    const sp = A.makeArtist(F, null, undefined, undefined, loopKit.kit), t1 = Date.now(), cs = A.checkArt(F, null, undefined, sp)
    check('a kit that loops for ever or draws outside the box loads, but every unit it fails becomes a token, quickly', loopKit.ok && !cs.ok && cs.failed.length === 15 && cs.placeholders === 15 && sp.frame('defender', 'farmer', 'idle', 0) === null && Date.now() - t1 < 1500, `${cs.failed.length} units failed in ${Date.now() - t1} ms: ${cs.problems[0]}`)
    const loop = A.loadArt(JSON.parse(file('./arts_extra/loop.json')), kits)
    const c = loop.ok ? A.checkArt(F, loop.art) : { failed: [], problems: loop.errors }
    check('arts_extra/loop.json loads, and its check makes three units tokens while the others still draw', loop.ok && c.failed.length === 3 && c.failed.includes('defenders.farmer') && c.failed.includes('defenders.archer') && c.failed.includes('attackers.raider') && !c.failed.includes('defenders.pikeman') && c.placeholders === 3 && c.coded === 1 && c.kit === 11 && c.ms < 3000, c.problems.join(' | '))
  }
  const fails = (name, code, expect) => { const { l, a } = drawn(code); check(`drawing code ${name}: stopped and named`, l === null && a.errors.some((e) => e.includes(expect)), a.errors[0] || 'it drew') }
  fails('that gives a colour by name', `function draw(me) { circle(0, 0, 5, 'red') }`, 'must be a colour')
  fails('that tries a url as a colour', `function draw(me) { circle(0, 0, 5, 'url(http://x)') }`, 'must be a colour')
  fails('that gives text for a number', `function draw(me) { circle('0', 0, 5, me.c.fill) }`, 'circle x must be a number')
  fails('that divides by zero into a size', `function draw(me) { circle(0, 0, 1 / 0, me.c.fill) }`, 'circle r must be a number')
  fails('that changes what it was told', `function draw(me) { me.pose = 'idle' shadow(20) }`, 'cannot be changed')
  fails('that changes the palette', `function draw(me) { let c = me.c c.ink = '#ffffff' shadow(20) }`, 'cannot be changed')
  fails(`that draws more than ${A.LIMITS.ops} things`, `function draw(me) { for (let i = 0; i < ${A.LIMITS.ops + 100}; i += 1) { circle(0, 0, 1, me.c.fill) } }`, `draws more than ${A.LIMITS.ops} things`)
  fails('with a shape of 100 points', `function draw(me) { let p = [] let i = 0 while (i < 200) { add(p, i) i = i + 1 } poly(p, me.c.fill) }`, 'points')
  fails('that pops without a push', `function draw(me) { pop() }`, 'pop without push')
  fails('that clips without a push', `function draw(me) { clip(['O', 0, 0, 5]) }`, 'clip must come after push()')
  fails('with a path step that does not exist', `function draw(me) { path(['M', 0, 0, 'X', 5, 5], me.c.fill, 0, null, false) }`, 'is not a step')
  fails('with a path step short of numbers', `function draw(me) { path(['M', 0, 0, 'Q', 5, 5, 6], me.c.fill, 0, null, false) }`, 'needs 4 numbers')
  fails('with a path colour that is script', `function draw(me) { path(['M', 0, 0, 'L', 5, 5], null, 2, 'url(x)', false) }`, 'path colour must be a colour')
  fails('with a path longer than the limit', `function draw(me) { let p = ['M', 0, 0] for (let i = 0; i < 140; i += 1) { add(p, 'L') add(p, i) add(p, i) } path(p, me.c.fill, 0, null, false) }`, 'list too long')
  fails('that calls itself for ever', `function draw(me) { draw(me) }`, 'too')
  fails('that drives a kit function into the ground', `function draw(me) { for (let i = 0; i < 100000; i += 1) { figure(me, {}) } }`, 'draws more than')
  {
    const { l } = drawn(`function draw(me) { push() move(5, 5) push() circle(0, 0, 3, null) }`)
    check('pushes left open are closed for it', !!l && l.ops.filter((o) => o[0] === 'pop').length === 2 && l.ops[3][4] === null)
    const { l: m } = drawn(`function draw(me) { text(0, -90, me.name, 12, me.c.ink) if (me.pose == 'attack' && me.side == 'defender' && me.facing == 1 && me.look.gear == 'sheaf' && me.box.t == -110 && me.does[0] == 'produce' && me.shot == null && len(me.hairs) == 5) { text(0, -70, me.kind, 10, lite(dark(mix(me.c.fill, '#000', 0.5)))) } figure(me, {gear: 'none', hand: [20, -40], hat: 'hood'}) head(me, 0, -60, 12, {mood: 'happy'}) tool(me, 'axe', 10, -30, 45) coin(30, -80, 6) }`, 'attack', 0.5)
    check('the code is told its unit, pose and palette, and may call its kit: figure, head, tool', !!m && m.ops[0][3] === 'Farmer' && m.ops[1][3] === 'farmer' && /^#[0-9a-f]{6}$/.test(m.ops[1][5]) && m.ops.filter((o) => o[0] === 'path').length > 40 && m.ops.at(-1)[0] === 'coin' && m.pose === 'attack' && m.phase === 0.5, m ? `${m.ops.length} shapes` : 'failed')
    const own = artWith(`function draw(me) { figure(me, {}) } function figure(me, o) { circle(0, -20, 9, me.c.fill) }`).list('defender', 'farmer', 'idle', 0)
    check('a unit\'s own function of the same name wins over the kit\'s, in its own code only', !!own && own.ops.length === 1 && own.ops[0][0] === 'circle')
  }
  {
    const r = A.loadArt({ id: 'x', name: 'X', for: 'field', scene: { code: `function draw_scene(me) { let p = spot(2, 1) circle(p[0], p[1], 10 * p[2] + rand(), me.c.ground) rect(0, me.horizon, me.w, 4, me.c.sky, 0) }` } })
    const a = A.makeArtist(F, r.art), env = { W: 884, H: 462, HZ: 112, rows: 5, cols: 9, sx: (x) => 100 + x * 80, sy: (d) => 124 + d * 62, k: () => 0.9, seed: 5 }
    const l = a.scene(env), l2 = a.scene(env)
    check('scene code places things on the board with spot(), and draws the same every time', r.ok && !!l && l.ops[0][1] === 260 && l.ops[0][2] === 186 && l.ops[1][3] === 884 && JSON.stringify(l.ops) === JSON.stringify(l2.ops), r.ok ? '' : r.errors.join('; '))
  }
}

process.exit(fail ? 1 : 0)
