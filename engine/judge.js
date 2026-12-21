// A plain player for any pack, and a judge that uses it to say whether a pack is playable.
// No drawing and no browser calls: the same file runs in the page and in a test.
import { newGame, place, step, unitAt, collect } from './engine.js'

const has = (d, type) => d.abilities.some((a) => a.type === type)
const ability = (d, type) => d.abilities.find((a) => a.type === type)

// A fixed build order worked out from what the pack's defenders can do:
// [defender, column, how many lanes, not before this time]. It knows nothing about any one story.
export function buildOrder(pack, skip = new Set()) {
  const all = Object.entries(pack.defenders).filter(([id]) => !skip.has(id)), rows = pack.board.rows, front = Math.floor(pack.board.cols / 2)
  const income = (d) => { const a = ability(d, 'produce'); return a.amount / a.every / Math.max(1, d.cost) }
  const producer = all.filter(([, d]) => has(d, 'produce')).sort((a, b) => income(b[1]) - income(a[1]))[0]
  const holder = all.filter(([, d]) => d.blocks && !has(d, 'produce') && !has(d, 'shoot') && !has(d, 'trap') && !has(d, 'blast'))
    .sort((a, b) => b[1].hp / Math.max(1, b[1].cost) - a[1].hp / Math.max(1, a[1].cost))[0]
  const range = (d) => (has(d, 'shoot') ? ability(d, 'shoot').range ?? 99 : 99.5)
  // A unit with its own code and no known job is tried out: a sturdy one as a second wall just
  // behind the holders, a frail one in the line like a shooter.
  const coded = all.filter(([id, d]) => d.prog && id !== holder?.[0] && !has(d, 'produce') && !has(d, 'shoot') && !has(d, 'trap') && !has(d, 'blast'))
  const wall2 = coded.filter(([, d]) => d.blocks && d.hp >= 200).sort((a, b) => a[1].cost - b[1].cost)[0]
  const shooters = [...all.filter(([, d]) => has(d, 'shoot')), ...coded.filter(([, d]) => !(d.blocks && d.hp >= 200))]
    .sort((a, b) => range(a[1]) - range(b[1]) || (has(a[1], 'shoot') ? a[1].cost - b[1].cost : b[1].cost - a[1].cost))
  const trap = all.filter(([, d]) => has(d, 'trap')).sort((a, b) => a[1].cost - b[1].cost)[0]

  const order = []
  // First something that can kill: a holder that fights, or else the cheapest shooter at the back.
  // A holder that only blocks comes after the income is up, one column further out.
  const fights = holder && has(holder[1], 'melee')
  if (producer) order.push([producer[0], 0, Math.min(2, rows), 0])
  if (fights) order.push([holder[0], front, rows, 0])
  else if (shooters.length) order.push([(shooters.filter(([, d]) => has(d, 'shoot'))[0] ? shooters.filter(([, d]) => has(d, 'shoot')) : [...shooters]).sort((a, b) => a[1].cost - b[1].cost)[0][0], 1, rows, 0])
  if (producer) order.push([producer[0], 0, rows, 0])
  if (holder && !fights) order.push([holder[0], Math.min(pack.board.cols - 1, front + 1), rows, 0])
  // shooters fill the columns between the back and the holders: short reach nearest the front
  for (let c = front - 1, i = 0; c >= 1 && shooters.length; c--, i++) order.push([shooters[i % shooters.length][0], c, rows, 0])
  if (wall2 && !fights) order.push([wall2[0], front, rows, 0])          // a luxury: after the line is up
  if (trap) order.push([trap[0], Math.min(pack.board.cols - 1, front + 2), rows, pack.waves.last.at * 0.83])
  return order
}

// The player: buys the order's entries one after another as the currency allows, never skipping
// ahead. Its only reaction to the attackers: within one entry, the lane with the nearest attacker
// is filled first, as any player would. It does not use one-shot blast units.
export function makeBot(pack) {
  let order = buildOrder(pack)
  const oneUse = new Set()      // kinds seen to vanish right after being placed: not bought again
  let lastBuy = null
  return (s) => {
    if (lastBuy && s.time - lastBuy.at >= 0.5) {
      if (!unitAt(s, lastBuy.row, lastBuy.col)) { oneUse.add(lastBuy.kind); order = buildOrder(pack, oneUse) }
      lastBuy = null
    }
    if (lastBuy && !(unitAt(s, lastBuy.row, lastBuy.col)?.hp > 0)) return      // wait to see what became of the last buy
    for (const d of [...s.drops]) collect(s, d.id)         // it never misses a drop
    for (const [kind, c, lanes, notBefore] of order) {
      const open = []
      for (let r = 0; r < s.rows; r++) if (!unitAt(s, r, c)) open.push(r)
      if (open.length <= s.rows - lanes) continue          // this entry is filled
      if (s.time < notBefore) return
      if (s.grain < pack.defenders[kind].cost) return      // wait for this one
      const danger = (r) => Math.min(99, ...s.foes.filter((f) => f.row === r).map((f) => f.x))
      open.sort((a, b) => danger(a) - danger(b) || a - b)
      if (!place(s, kind, open[0], c)) { lastBuy = { kind, row: open[0], col: c, at: s.time }; if (!(unitAt(s, open[0], c)?.hp > 0)) s.oneUseBought = (s.oneUseBought || 0) + 1 }
      return
    }
  }
}

export function playDay(pack, seed, bot, dt = 0.05) {
  const s = newGame(pack, seed)
  s.oneUseBought = 0
  // Long enough for the slowest attacker to cross after the last arrival, with room for it to be
  // held up on the way. A fixed limit would call a slow pack 'no threat'.
  const slowest = Math.min(...Object.values(pack.attackers).map((a) => a.speed))
  const limit = (s.arrivals.at(-1)?.at ?? 0) + 3 * (s.cols + 0.4) / slowest + 120
  while (s.status === 'play' && s.time < limit) { if (bot) bot(s); step(s, dt) }
  return s
}

// Plays `days` days with the plain player and one day with nobody. Returns
// { verdict: 'playable' | 'no threat' | 'too hard' | 'too easy' | 'broken', reason, wins, days, ... }.
export function judge(pack, days = 10) {
  if (!Number.isInteger(days) || days < 1 || days > 200) return { verdict: 'broken', reason: `days must be a whole number from 1 to 200, got ${days}`, wins: 0, days }
  try {
    const empty = playDay(pack, 1, null)
    if (empty.scriptErrors.length) return { verdict: 'broken', reason: `unit code failed: ${empty.scriptErrors[0]}`, wins: 0, days }
    // Every unit's code is run at least once, whatever the plain player would buy: one of each
    // defender is put down on a rich board and a whole day is played around them.
    const trial = newGame(pack, 1)
    trial.grain = 1e9
    Object.keys(pack.defenders).forEach((kind, i) => place(trial, kind, i % trial.rows, 1 + (Math.floor(i / trial.rows) * 2) % (trial.cols - 1)))
    const trialEnd = (trial.arrivals.at(-1)?.at ?? 0) + 60
    while (trial.status === 'play' && trial.time < trialEnd) step(trial, 0.05)
    if (trial.scriptErrors.length) return { verdict: 'broken', reason: `unit code failed: ${trial.scriptErrors[0]}`, wins: 0, days }
    if (!Number.isFinite(trial.grain) || trial.foes.some((f) => !Number.isFinite(f.x) || !Number.isFinite(f.hp))) return { verdict: 'broken', reason: 'a number went wrong during play', wins: 0, days }
    if (empty.status !== 'lost') return { verdict: 'no threat', reason: 'an undefended board is not lost', wins: 0, days }
    const bot = () => makeBot(pack)
    let wins = 0, unitsLost = 0, bought = 0
    const log = []
    for (let seed = 1; seed <= days; seed++) {
      let n = 0
      const b = bot(), s = playDay(pack, seed, (st) => { const before = st.units.length; b(st); n += st.units.length - before })
      if (!Number.isFinite(s.grain) || !Number.isFinite(s.time)) return { verdict: 'broken', reason: 'a number went wrong during play', wins, days }
      if (s.scriptErrors.length) return { verdict: 'broken', reason: `unit code failed: ${s.scriptErrors[0]}`, wins, days }
      if (s.status === 'won') wins++
      bought += n; unitsLost += Math.max(0, n - s.units.length - s.oneUseBought)
      log.push({ seed, status: s.status, time: Math.round(s.time), beaten: s.killed, of: s.arrivals.length })
    }
    const out = { wins, days, emptyLostAt: Math.round(empty.time), unitsLostShare: bought ? +(unitsLost / bought).toFixed(2) : 0, order: buildOrder(pack), log }
    if (wins < Math.ceil(days * 0.4)) return { verdict: 'too hard', reason: `the plain player wins only ${wins} of ${days} days`, ...out }
    if (wins === days && unitsLost === 0) return { verdict: 'too easy', reason: `the plain player wins every day without losing one unit`, ...out }
    return { verdict: 'playable', reason: `the plain player wins ${wins} of ${days} days`, ...out }
  } catch (e) {
    return { verdict: 'broken', reason: String(e?.message || e), wins: 0, days }
  }
}
