// Lane defense engine: the rules only. No drawing, no browser calls, and no knowledge of any one
// story. Everything a game has (defenders, attackers, looks, waves, story text) comes from a pack,
// which is plain data. What a defender can DO is a list of abilities chosen from ABILITIES below.
//
// Board: rows lanes, cols cells. x is measured in cells; a unit in column c stands at x = c + 0.5.
// Attackers enter at the right edge and walk left. One attacker past the left edge loses the day.

import { compile, ScriptError } from './script.js'

const SHOT_SPEED = 6        // cells per second
export const DROP_LIFE = 15 // seconds a drop of currency lies on the board before it is lost

// ---------------------------------------------------------------- abilities
// tick(s, u, a, st, dt, i): s = game, u = the unit, a = the ability's numbers from the pack,
// st = this ability's own memory on this unit, i = its place in the unit's list.
// `needs` and `may` list the numbers an ability takes and their allowed range; loadPack checks them.

function hurt(s, foe, dmg, type) {
  const resist = s.pack.attackers[foe.kind].resist
  foe.hp -= dmg * (Object.hasOwn(resist, type) ? resist[type] : 1)
}

// Currency never goes straight to the player: it lies on the board as a drop until it is picked up.
function drop(s, row, x, amount) {
  const id = ++s.dropId
  s.drops.push({ id, row, x: x + ((id * 37) % 30 - 15) / 100, amount, t: DROP_LIFE })
}

export const ABILITIES = {
  // makes a drop of currency on a timer; the player has to pick it up
  produce: {
    needs: { amount: [1, 1000], every: [1, 600] },
    tick(s, u, a, st, dt) {
      st.t += dt
      if (st.t >= a.every) { st.t -= a.every; drop(s, u.row, u.col + 0.72, a.amount) }
    },
  },
  // shoots down its lane. range = how many cells ahead it sees (none = the whole lane).
  // splash = the hit also damages everything within that many cells, lanes above and below too.
  // slow = the hit attacker moves and bites at that share of its speed for slowFor seconds (3 if left out).
  shoot: {
    needs: { dmg: [1, 10000], reload: [0.1, 60] },
    may: { range: [0.5, 50], splash: [0.1, 10], slow: [0.1, 0.95], slowFor: [0.5, 20] },
    damage: 'shot',
    tick(s, u, a, st, dt, i) {
      st.t += dt
      const at = u.col + 0.5, edge = s.cols + 0.2
      const far = a.range ? Math.min(at + a.range, edge) : edge
      const sees = s.foes.some((f) => f.row === u.row && f.x > at - 0.2 && f.x <= far)
      if (!sees) st.t = Math.min(st.t, a.reload)          // stays loaded, does not bank shots
      else if (st.t >= a.reload) {
        st.t = 0
        s.shots.push({ row: u.row, x: at + 0.2, dmg: a.dmg, type: a.damage || 'shot', splash: a.splash || 0, slow: a.slow || 0, slowFor: a.slowFor || 3,
          end: a.range ? far + 0.3 : s.cols + 1, kind: u.kind, ai: i })
      }
    },
  },
  // damage per second to the nearest attacker within reach cells in front
  melee: {
    needs: { dps: [1, 10000], reach: [0.7, 5] },
    damage: 'blade',
    tick(s, u, a, st, dt) {
      const at = u.col + 0.5
      let near = null
      for (const f of s.foes) if (f.row === u.row && f.x >= at - 0.1 && f.x <= at + a.reach && (!near || f.x < near.x)) near = f
      if (near) hurt(s, near, a.dps * dt, a.damage || 'blade')
      st.on = !!near
    },
  },
  // the first attacker to step on the unit takes the damage and the unit is used up
  // arm = seconds after placing before it works.
  trap: {
    needs: { dmg: [1, 100000] },
    may: { arm: [0, 60] },
    damage: 'trap',
    tick(s, u, a, st, dt) {
      st.t += dt
      st.on = st.t >= (a.arm || 0)
      if (!st.on) return
      const at = u.col + 0.5
      const f = s.foes.find((f) => f.row === u.row && f.hp > 0 && Math.abs(f.x - at) < 0.3)
      if (f) { hurt(s, f, a.dmg, a.damage || 'trap'); u.hp = 0 }
    },
  },
  // goes off `fuse` seconds after placing: everything within `radius` cells takes the damage, in
  // every lane the radius reaches, and the unit is used up
  blast: {
    needs: { dmg: [1, 100000], radius: [0.5, 5], fuse: [0, 30] },
    damage: 'blast',
    tick(s, u, a, st, dt) {
      st.t += dt
      if (st.t < a.fuse || u.hp <= 0) return
      const at = u.col + 0.5
      for (const f of s.foes) if (Math.hypot(f.x - at, f.row - u.row) <= a.radius) hurt(s, f, a.dmg, a.damage || 'blast')
      s.burns.push({ row: u.row, x: at, r: a.radius, rows: Math.floor(a.radius), t: 0.45 })
      u.hp = 0
    },
  },
}

// ---------------------------------------------------------------- unit code
// A defender or attacker may carry `code` in the unit language (script.js). The engine calls its
// functions at fixed moments, each with a frozen view of the unit (`me`); the code acts on the game
// only through the functions below. `me.mem` is the unit's own memory and is the one thing it may write.
//   placed(me)        a defender was put down          think(me)      every `think` seconds
//   bitten(me, foe)   a defender is being bitten       died(me)       the unit's hp reached 0
export const HOOKS = { placed: 1, think: 1, bitten: 2, died: 1 }
export const HOST_NAMES = ['foes', 'foes_in', 'units', 'drops', 'time', 'rand', 'rows', 'cols',
  'hurt', 'push', 'slow', 'lure', 'heal', 'harm', 'drop', 'take', 'spawn', 'shoot', 'spark', 'trail', 'say', 'die', 'move']
const MAX_FOES = 300

const view = (o) => Object.freeze(Object.assign(Object.create(null), o))
const foeView = (s, f) => { const d = s.pack.attackers[f.kind]; return view({ is: 'foe', id: f.id, kind: f.kind, row: f.row, x: f.x, hp: f.hp, max: d.hp, speed: d.speed, slowed: f.slowT > 0, mem: f.mem }) }
const unitView = (s, u) => { const d = s.pack.defenders[u.kind]; return view({ is: 'unit', id: u.id, kind: u.kind, row: u.row, col: u.col, x: u.col + 0.5, hp: u.hp, max: d.hp, age: u.age, blocks: d.blocks, mem: u.mem }) }
const viewOf = (s, a) => (a.is === 'foe' ? foeView(s, a.ref) : unitView(s, a.ref))

function makeHost(s) {
  const num = (v, lo, hi) => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new ScriptError('a game function was given something that is not a number'); return Math.min(hi, Math.max(lo, v)) }
  const is = (v, what) => v !== null && typeof v === 'object' && v.is === what
  const foeOf = (v) => (is(v, 'foe') ? s.foes.find((f) => f.id === v.id && f.hp > 0) : null)
  const unitOf = (v) => (is(v, 'unit') ? s.units.find((u) => u.id === v.id && u.hp > 0) : null)
  const lane = (v) => Number.isInteger(v) && v >= 0 && v < s.rows
  const me = () => s.actor.ref, mine = () => s.actor.is
  const myX = () => (mine() === 'foe' ? me().x : me().col + 0.5)
  return {
    foes: () => s.foes.filter((f) => f.hp > 0).map((f) => foeView(s, f)),
    foes_in: (row) => s.foes.filter((f) => f.hp > 0 && f.row === row).map((f) => foeView(s, f)),
    units: () => s.units.filter((u) => u.hp > 0).map((u) => unitView(s, u)),
    drops: () => s.drops.map((d) => view({ is: 'drop', id: d.id, row: d.row, x: d.x, amount: d.amount })),
    time: () => s.time, rand: () => s.rand(), rows: () => s.rows, cols: () => s.cols,
    hurt(f, dmg, type) { const t = foeOf(f); if (t) hurt(s, t, num(dmg, 0, 100000), typeof type === 'string' && ID.test(type) ? type : 'spell') },
    push(f, cells) { const t = foeOf(f); if (t) t.x = Math.min(s.cols + 0.4, Math.max(0.3, t.x + num(cells, -5, 5))) },
    // factor 0 holds the attacker still, below 1 slows it, above 1 hurries it
    slow(f, factor, secs) { const t = foeOf(f); if (t) { t.slow = num(factor, 0, 3); t.slowT = num(secs, 0, 20) } },
    lure(f, row) { const t = foeOf(f); if (t && lane(row) && Math.abs(row - t.row) <= 1) t.row = row },
    heal(u, n) { const t = unitOf(u); if (t) t.hp = Math.min(s.pack.defenders[t.kind].hp, t.hp + num(n, 0, 100000)) },
    harm(u, n) { const t = unitOf(u); if (t) t.hp -= num(n, 0, 100000) },
    drop(amount) { if (s.drops.length < 200) drop(s, me().row, myX() + 0.2, Math.round(num(amount, 1, 1000))) },
    take(d) { if (!is(d, 'drop')) return 0; const i = s.drops.findIndex((x) => x.id === d.id); return i < 0 ? 0 : s.drops.splice(i, 1)[0].amount },
    spawn(kind, row, x) {
      if (mine() !== 'foe' || typeof kind !== 'string' || !Object.hasOwn(s.pack.attackers, kind) || !lane(row) || s.foes.length >= MAX_FOES) return
      s.foes.push({ id: ++s.uid, kind, row, x: Math.min(s.cols + 0.4, Math.max(0.3, num(x, 0, 99))), hp: s.pack.attackers[kind].hp, mem: Object.create(null), thinkT: 0 })
    },
    shoot(dmg, type) {
      if (mine() !== 'unit' || s.shots.length > 400) return
      const u = me(), look = s.pack.defenders[u.kind].look
      s.shots.push({ row: u.row, x: u.col + 0.7, dmg: num(dmg, 0, 100000), type: typeof type === 'string' && ID.test(type) ? type : 'shot', splash: 0, slow: 0, slowFor: 0, end: s.cols + 1, look: { fill: look.fill, size: 4, shape: 'ball' } })
    },
    spark(row, x, r) { if (lane(row) && s.burns.length < 60) s.burns.push({ row, x: num(x, 0, 99), r: num(r, 0.1, 5), rows: 0, t: 0.35 }) },
    // something seen flying from the unit to an attacker (bees, a thrown thing); it does nothing by itself
    trail(f) { const t = foeOf(f); if (t && s.trails.length < 60) s.trails.push({ row0: me().row, x0: myX(), row1: t.row, x1: t.x, t: 0.35 }) },
    say(text) { if (typeof text === 'string' && s.says.length < 40) s.says.push({ row: me().row, x: myX(), text: text.slice(0, 14), t: 1.3 }) },
    die() { me().hp = 0 },
    move(row, col) {
      if (mine() !== 'unit' || !lane(row) || !Number.isInteger(col) || col < 0 || col >= s.cols || unitAt(s, row, col)) return false
      me().row = row; me().col = col; return true
    },
  }
}

// Calls one of a unit's functions. Code that goes wrong is switched off for the rest of the day
// and the fault is kept in s.scriptErrors; the game itself goes on.
function hook(s, is, ref, def, name, extra = []) {
  const pr = def.prog
  if (!pr || !pr.functions.includes(name) || s.off.has(def)) return
  s.host ??= makeHost(s)
  const before = s.actor
  s.actor = { is, ref }
  try { pr.run(name, [viewOf(s, s.actor), ...extra], s.host) }
  catch (e) {
    if (!(e instanceof ScriptError)) throw e
    s.off.add(def)
    if (s.scriptErrors.length < 5) s.scriptErrors.push(`${def.name}, in ${name}: ${e.message}`)
  } finally { s.actor = before }
}

// ---------------------------------------------------------------- packs
// loadPack(raw) checks a pack and fills in what it leaves out. It returns { ok, errors, pack }.
// A pack is data from outside (a file, later a model), so nothing in it is trusted: every number
// has a range, every name a length, every colour a fixed form, and unknown abilities are refused.

const ID = /^[a-z][a-z0-9_]{0,23}$/
const COLOUR = /^#[0-9a-fA-F]{6}$/
const PALETTE = ['#e6c84a', '#4a90c8', '#9a8468', '#7a4ac8', '#58b8a8', '#e0603a', '#b0b4bc', '#e6a04a']
const FOE_PALETTE = ['#b83a2e', '#e07a2e', '#6e2a2a', '#c8a02e', '#4a5a8a', '#3a2a4a', '#8a3a6a', '#5a6a3a']

export const MAX_DAY_S = 1200   // no wave may be planned later than this
// what a figure may carry and wear, and what may stand behind the board; the page draws them
export const GEAR = ['none', 'sheaf', 'bow', 'longbow', 'crossbow', 'pike', 'pot', 'bell', 'hive', 'ladle', 'dice', 'staff']
export const HATS = ['none', 'cap', 'straw', 'hood', 'helmet', 'band']
export const FOE_GEAR = ['none', 'club', 'axe', 'spear', 'sword', 'sack', 'drum', 'pole']
export const BACKDROPS = ['hills', 'village', 'river', 'quay']
const SCALE_NAMES = ['major', 'minor', 'dorian', 'mixolydian']

export function loadPack(raw) {
  const errors = []
  const bad = (where, what) => { errors.push(`${where}: ${what}`) }
  const obj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
  const isId = (v) => typeof v === 'string' && ID.test(v)
  const num = (v, [lo, hi], where, dflt) => {
    if (v === undefined && dflt !== undefined) return dflt
    if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) { bad(where, `must be a number from ${lo} to ${hi}`); return lo }
    return v
  }
  const whole = (v, range, where, dflt) => { const n = num(v, range, where, dflt); if (!Number.isInteger(n)) bad(where, 'must be a whole number'); return n }
  const text = (v, max, where, dflt) => {
    if (v === undefined && dflt !== undefined) return dflt
    if (typeof v !== 'string' || v.length > max) { bad(where, `must be text of at most ${max} characters`); return '' }
    return v
  }
  const colour = (v, where, dflt) => {
    if (v === undefined) return dflt
    if (typeof v !== 'string' || !COLOUR.test(v)) { bad(where, 'must be a colour like #a0b1c2'); return dflt }
    return v
  }
  const oneOf = (v, list, where, dflt) => {
    if (v === undefined) return dflt
    if (!list.includes(v)) { bad(where, `must be one of: ${list.join(', ')}`); return dflt }
    return v
  }
  const flag = (v, where, dflt) => {
    if (v === undefined) return dflt
    if (typeof v !== 'boolean') { bad(where, 'must be true or false'); return dflt }
    return v
  }
  // An optional part: {} when left out, an error when present in the wrong form, and an error for
  // every key the loader does not know, so a misspelt key is never silently ignored.
  const part = (v, where, keys, required = false) => {
    if (v === undefined && !required) return {}
    if (!obj(v)) { bad(where, required ? 'is missing or is not an object' : 'must be an object'); return {} }
    for (const k of Object.keys(v)) if (!keys.includes(k)) bad(`${where}.${k}`, `is not a known key (known: ${keys.join(', ')})`)
    return v
  }
  const list = (v, where, max) => {
    if (v === undefined) return []
    if (!Array.isArray(v)) { bad(where, 'must be a list'); return [] }
    if (v.length > max) bad(where, `at most ${max} entries`)
    return v.slice(0, max)
  }
  const entries = (v, where, max) => {
    if (!obj(v)) { bad(where, 'is missing or is not an object'); return [] }
    const e = Object.entries(v)
    if (e.length < 1 || e.length > max) bad(where, `must have 1 to ${max} entries`)
    for (const [id] of e) if (!ID.test(id)) bad(`${where}.${id}`, 'the id must be lower-case letters, digits or _, starting with a letter')
    return e.filter(([id]) => ID.test(id)).slice(0, max)
  }
  if (!obj(raw)) return { ok: false, errors: ['the pack is not an object'], pack: null }
  part(raw, 'pack', ['id', 'name', 'story', 'currency', 'start', 'trickle', 'board', 'ground', 'scene', 'music', 'defenders', 'attackers', 'waves'])

  const trickle = part(raw.trickle, 'trickle', ['amount', 'every']), board = part(raw.board, 'board', ['rows', 'cols'])
  if (raw.ground !== undefined && !(Array.isArray(raw.ground) && raw.ground.length === 2)) bad('ground', 'must be a list of two colours')
  const ground = Array.isArray(raw.ground) ? raw.ground : []
  const p = {
    id: isId(raw.id) ? raw.id : (bad('id', 'must be lower-case letters, digits or _, starting with a letter'), 'pack'),
    name: text(raw.name, 60, 'name'),
    story: text(raw.story, 600, 'story', ''),
    currency: text(raw.currency, 20, 'currency', 'Grain'),
    start: num(raw.start, [0, 10000], 'start'),
    trickle: raw.trickle === undefined ? null : { amount: num(trickle.amount, [0, 1000], 'trickle.amount'), every: num(trickle.every, [1, 600], 'trickle.every') },
    board: { rows: whole(board.rows, [1, 8], 'board.rows', 5), cols: whole(board.cols, [4, 14], 'board.cols', 9) },
    ground: [colour(ground[0], 'ground[0]', '#5d7a3c'), colour(ground[1], 'ground[1]', '#688646')],
    defenders: {}, attackers: {}, waves: { phases: [], surges: [], last: null },
  }
  {
    // the look of the place and its tune; every pack gets both, from its own numbers or from defaults
    const sc = part(raw.scene, 'scene', ['sky', 'backdrop']), mu = part(raw.music, 'music', ['seed', 'tempo', 'root', 'scale'])
    if (sc.sky !== undefined && !(Array.isArray(sc.sky) && sc.sky.length === 2)) bad('scene.sky', 'must be a list of two colours')
    const sky = Array.isArray(sc.sky) ? sc.sky : []
    p.scene = { sky: [colour(sky[0], 'scene.sky[0]', '#8fb4c8'), colour(sky[1], 'scene.sky[1]', '#d8dcc0')], backdrop: oneOf(sc.backdrop, BACKDROPS, 'scene.backdrop', 'hills') }
    let h = 7; for (const ch of p.id) h = (h * 31 + ch.charCodeAt(0)) % 99991
    p.music = { seed: whole(mu.seed, [1, 999999], 'music.seed', h + 1), tempo: num(mu.tempo, [60, 180], 'music.tempo', 104), root: whole(mu.root, [48, 69], 'music.root', 57), scale: oneOf(mu.scale, SCALE_NAMES, 'music.scale', 'dorian') }
  }

  // a unit's own code: checked here, so a pack with code that does not compile is refused
  const code = (d, w) => {
    if (d.code === undefined) { if (d.think !== undefined) bad(`${w}.think`, 'only a unit with code has a think time'); return { prog: null, code: '', think: 1 } }
    const src = text(d.code, 4000, `${w}.code`)
    const prog = compile(src, HOST_NAMES)
    if (!prog.ok) { bad(`${w}.code`, prog.error); return { prog: null, code: '', think: 1 } }
    for (const f of prog.functions) if (Object.hasOwn(HOOKS, f) && prog.params[f] !== HOOKS[f]) bad(`${w}.code`, `${f} must take ${HOOKS[f]} value(s)`)
    if (!prog.functions.some((f) => Object.hasOwn(HOOKS, f))) bad(`${w}.code`, `has none of the functions the game calls (${Object.keys(HOOKS).join(', ')})`)
    return { prog, code: src, think: num(d.think, [0.2, 60], `${w}.think`, 1) }
  }

  entries(raw.defenders, 'defenders', 10).forEach(([id, raw_d], n) => {
    const w = `defenders.${id}`, d = part(raw_d, w, ['name', 'cost', 'hp', 'note', 'blocks', 'look', 'abilities', 'code', 'think'], true)
    const abilities = []
    for (const [i, raw_a] of list(d.abilities, `${w}.abilities`, 4).entries()) {
      const wa = `${w}.abilities[${i}]`
      const type = obj(raw_a) && typeof raw_a.type === 'string' ? raw_a.type : null      // a text, never a list or number
      const def = type !== null && Object.hasOwn(ABILITIES, type) ? ABILITIES[type] : null
      if (!def) { bad(wa, `unknown ability type ${JSON.stringify(obj(raw_a) ? raw_a.type : raw_a)} (known: ${Object.keys(ABILITIES).join(', ')})`); continue }
      const keys = ['type', ...Object.keys(def.needs), ...Object.keys(def.may || {}), ...(def.damage ? ['damage'] : []), ...(type === 'shoot' ? ['shot'] : [])]
      const a = part(raw_a, wa, keys, true), out = { type }
      for (const [k, range] of Object.entries(def.needs)) out[k] = num(a[k], range, `${wa}.${k}`)
      for (const [k, range] of Object.entries(def.may || {})) if (a[k] !== undefined) out[k] = num(a[k], range, `${wa}.${k}`)
      if (def.damage) out.damage = a.damage === undefined ? def.damage : isId(a.damage) ? a.damage : (bad(`${wa}.damage`, 'must be a short lower-case word'), def.damage)
      if (type === 'shoot') {
        const sh = part(a.shot, `${wa}.shot`, ['fill', 'size', 'shape'])
        out.shot = { fill: colour(sh.fill, `${wa}.shot.fill`, '#fff6c8'), size: num(sh.size, [1, 12], `${wa}.shot.size`, 2), shape: oneOf(sh.shape, ['line', 'ball'], `${wa}.shot.shape`, 'line') }
      }
      abilities.push(out)
    }
    // A trap only goes off when the attacker walks onto the unit, so a unit with a trap cannot also
    // block: attackers would stop in front of it and never step on.
    const trap = abilities.some((a) => a.type === 'trap')
    const blocks = flag(d.blocks, `${w}.blocks`, !trap)
    if (trap && blocks) bad(`${w}.blocks`, 'a unit with a trap cannot block; leave "blocks" out or set it to false')
    const name = text(d.name, 24, `${w}.name`)
    const look = part(d.look, `${w}.look`, ['fill', 'mark', 'shape', 'gear', 'hat'])
    const sh = abilities.find((a) => a.type === 'shoot')
    const gearGuess = abilities.some((a) => a.type === 'produce') ? 'sheaf' : sh ? (sh.slow ? 'pot' : sh.dmg >= 40 ? 'crossbow' : sh.reload < 1 ? 'longbow' : 'bow') : abilities.some((a) => a.type === 'melee') ? 'pike' : 'none'
    p.defenders[id] = {
      name, cost: num(d.cost, [0, 10000], `${w}.cost`), hp: num(d.hp, [1, 100000], `${w}.hp`),
      note: text(d.note, 60, `${w}.note`, ''), blocks, abilities, ...code(d, w),
      look: {
        fill: colour(look.fill, `${w}.look.fill`, PALETTE[n % PALETTE.length]),
        mark: text(look.mark, 2, `${w}.look.mark`, (name[0] || '?').toUpperCase()),
        gear: oneOf(look.gear, GEAR, `${w}.look.gear`, gearGuess), hat: oneOf(look.hat, HATS, `${w}.look.hat`, 'cap'),
        shape: oneOf(look.shape, ['round', 'square', 'pit', 'barrel'], `${w}.look.shape`, trap ? 'pit' : abilities.some((a) => a.type === 'blast') ? 'barrel' : 'round'),
      },
    }
  })

  entries(raw.attackers, 'attackers', 8).forEach(([id, raw_d], n) => {
    const w = `attackers.${id}`, d = part(raw_d, w, ['name', 'hp', 'speed', 'bite', 'resist', 'leap', 'look', 'code', 'think'], true)
    const look = part(d.look, `${w}.look`, ['fill', 'r', 'plate', 'gear', 'hat']), resist = {}
    const rs = d.resist === undefined ? [] : obj(d.resist) ? Object.entries(d.resist) : (bad(`${w}.resist`, 'must be an object'), [])
    if (rs.length > 8) bad(`${w}.resist`, 'at most 8 entries')
    for (const [k, v] of rs.slice(0, 8)) {
      if (!ID.test(k)) bad(`${w}.resist.${k}`, 'must be a damage word'); else resist[k] = num(v, [0, 5], `${w}.resist.${k}`)
    }
    p.attackers[id] = {
      name: text(d.name, 24, `${w}.name`), hp: num(d.hp, [1, 100000], `${w}.hp`),
      speed: num(d.speed, [0.02, 3], `${w}.speed`), bite: num(d.bite, [0, 10000], `${w}.bite`), resist, leap: flag(d.leap, `${w}.leap`, false), ...code(d, w),
      look: { fill: colour(look.fill, `${w}.look.fill`, FOE_PALETTE[n % FOE_PALETTE.length]), r: num(look.r, [8, 36], `${w}.look.r`, 22), plate: flag(look.plate, `${w}.look.plate`, false), gear: oneOf(look.gear, FOE_GEAR, `${w}.look.gear`, 'club'), hat: oneOf(look.hat, HATS, `${w}.look.hat`, 'none') },
    }
  })

  const mix = (m, where) => {
    const out = []
    if (!obj(m) || !Object.keys(m).length) { bad(where, 'must name at least one attacker'); return out }
    for (const [id, wgt] of Object.entries(m)) {
      if (!Object.hasOwn(p.attackers, id)) bad(`${where}.${id}`, 'is not one of this pack\'s attackers')
      else out.push([id, num(wgt, [0.001, 1000], `${where}.${id}`)])
    }
    return out
  }
  const wv = part(raw.waves, 'waves', ['phases', 'surges', 'last'], true)
  for (const [i, raw_ph] of list(wv.phases, 'waves.phases', 10).entries()) {
    const w = `waves.phases[${i}]`, ph = part(raw_ph, w, ['from', 'to', 'every', 'mix'], true)
    const out = { from: num(ph.from, [0, MAX_DAY_S], `${w}.from`), to: num(ph.to, [0, MAX_DAY_S], `${w}.to`), every: num(ph.every, [0.3, 120], `${w}.every`), mix: mix(ph.mix, `${w}.mix`) }
    if (out.to <= out.from) bad(w, '"to" must be later than "from"')
    p.waves.phases.push(out)
  }
  // a surge is a crowd that comes all at once; `last` is the final one and ends the day
  const surge = (raw_s, w) => {
    const g = part(raw_s, w, ['at', 'count', 'gap', 'mix'], true)
    return { at: num(g.at, [5, MAX_DAY_S], `${w}.at`), count: whole(g.count, [1, 60], `${w}.count`), gap: num(g.gap, [0.1, 10], `${w}.gap`, 0.9), mix: mix(g.mix, `${w}.mix`) }
  }
  p.waves.surges = list(wv.surges, 'waves.surges', 4).map((g, i) => surge(g, `waves.surges[${i}]`))
  p.waves.last = surge(wv.last, 'waves.last')
  for (const [i, g] of p.waves.surges.entries()) if (g.at >= p.waves.last.at) bad(`waves.surges[${i}].at`, 'must be earlier than waves.last.at')

  if (!errors.length) {
    const n = schedule(p, 1).length
    if (n > 400) bad('waves', `${n} attackers in a day; at most 400`)
  }
  return { ok: errors.length === 0, errors, pack: errors.length ? null : p }
}

// ---------------------------------------------------------------- a day
function rng(seed) {        // mulberry32: the same seed gives the same day
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function pick(mix, p) {     // mix = [[id, weight], ...], p in 0..1
  let total = 0
  for (const [, w] of mix) total += w
  let at = p * total
  for (const [id, w] of mix) { if (at < w) return id; at -= w }
  return mix[mix.length - 1][0]
}

// The whole day's arrivals, decided up front: [{ at, kind, row }], sorted by time.
export function schedule(pack, seed) {
  const r = rng(seed), rows = pack.board.rows
  const out = []
  for (const ph of pack.waves.phases) {
    for (let t = ph.from; t < ph.to; t += ph.every) { const kind = pick(ph.mix, r()); out.push({ at: t, kind, row: Math.floor(r() * rows) }) }
  }
  for (const L of [...pack.waves.surges, pack.waves.last]) {
    for (let i = 0; i < L.count; i++) out.push({ at: L.at + i * L.gap, kind: pick(L.mix, r()), row: i % rows })
  }
  return out.sort((a, b) => a.at - b.at)
}

export function newGame(pack, seed = 1) {
  return {
    pack, seed, rows: pack.board.rows, cols: pack.board.cols,
    time: 0, grain: pack.start, status: 'play',
    units: [], foes: [], shots: [], burns: [], drops: [], dropId: 0, rand: rng(seed * 7919 + 13),
    uid: 0, says: [], trails: [], scriptErrors: [], off: new Set(), host: null, actor: null,
    arrivals: schedule(pack, seed), next: 0, trickle: 0, killed: 0,
  }
}

export const unitAt = (s, row, col) => s.units.find((u) => u.row === row && u.col === col)

// Returns '' when placed, or the reason it was refused.
export function place(s, kind, row, col) {
  const d = Object.hasOwn(s.pack.defenders, kind) ? s.pack.defenders[kind] : null
  if (!d) return 'not in this pack'
  if (s.status !== 'play') return 'the day is over'
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row >= s.rows || col < 0 || col >= s.cols) return 'off the board'
  if (unitAt(s, row, col)) return 'cell is taken'
  if (s.grain < d.cost) return `not enough ${s.pack.currency.toLowerCase()}`
  s.grain -= d.cost
  const u = { id: ++s.uid, kind, row, col, hp: d.hp, ab: d.abilities.map(() => ({ t: 0 })), mem: Object.create(null), age: 0, thinkT: 0, bit: -9 }
  s.units.push(u)
  hook(s, 'unit', u, d, 'placed')
  return ''
}

export function remove(s, row, col) {
  const n = s.units.length
  s.units = s.units.filter((u) => !(u.row === row && u.col === col))
  return s.units.length < n
}

// Picks up one drop. Returns the amount, or 0 when that drop is gone.
export function collect(s, id) {
  const i = s.drops.findIndex((d) => d.id === id)
  if (i < 0 || s.status !== 'play') return 0
  const [d] = s.drops.splice(i, 1)
  s.grain += d.amount
  return d.amount
}

export function step(s, dt) {
  if (s.status !== 'play') return
  const P = s.pack
  s.time += dt

  if (P.trickle) {
    s.trickle += dt
    while (s.trickle >= P.trickle.every) { s.trickle -= P.trickle.every; drop(s, Math.floor(s.rand() * s.rows), 0.6 + s.rand() * (s.cols - 1.2), P.trickle.amount) }
  }
  if (s.drops.length) {
    for (const d of s.drops) d.t -= dt
    s.drops = s.drops.filter((d) => d.t > 0)
  }

  while (s.next < s.arrivals.length && s.arrivals[s.next].at <= s.time) {
    const a = s.arrivals[s.next++]
    s.foes.push({ id: ++s.uid, kind: a.kind, row: a.row, x: s.cols + 0.4, hp: P.attackers[a.kind].hp, mem: Object.create(null), thinkT: 0 })
  }

  for (const u of [...s.units]) {
    const d = P.defenders[u.kind], list = d.abilities
    u.age += dt
    for (let i = 0; i < list.length; i++) ABILITIES[list[i].type].tick(s, u, list[i], u.ab[i], dt, i)
    if (d.prog && u.hp > 0) { u.thinkT += dt; if (u.thinkT >= d.think) { u.thinkT -= d.think; hook(s, 'unit', u, d, 'think') } }
  }
  for (const f of [...s.foes]) {
    const d = P.attackers[f.kind]
    if (d.prog && f.hp > 0) { f.thinkT = (f.thinkT || 0) + dt; if (f.thinkT >= d.think) { f.thinkT -= d.think; hook(s, 'foe', f, d, 'think') } }
  }

  for (const sh of s.shots) {
    const from = sh.x
    sh.x += SHOT_SPEED * dt
    let hit = null
    for (const f of s.foes) {
      if (f.row !== sh.row || f.hp <= 0) continue
      if (f.x >= from - 0.25 && f.x <= sh.x && (!hit || f.x < hit.x)) hit = f
    }
    if (hit) {
      if (sh.splash) {
        for (const f of s.foes) if (Math.abs(f.row - hit.row) <= 1 && Math.abs(f.x - hit.x) <= sh.splash) hurt(s, f, sh.dmg, sh.type)
        s.burns.push({ row: hit.row, x: hit.x, r: sh.splash, rows: 1, t: 0.35 })
      } else hurt(s, hit, sh.dmg, sh.type)
      if (sh.slow) { hit.slow = sh.slow; hit.slowT = sh.slowFor }
      sh.done = true
    } else if (sh.x > sh.end) sh.done = true
  }
  s.shots = s.shots.filter((sh) => !sh.done)
  for (const b of s.burns) b.t -= dt
  s.burns = s.burns.filter((b) => b.t > 0)

  for (const f of [...s.foes]) {
    if (f.hp <= 0) continue
    const d = P.attackers[f.kind]
    const blocker = s.units.find((u) => u.row === f.row && u.hp > 0 && P.defenders[u.kind].blocks && u.col + 0.5 >= f.x - 0.6 && u.col + 0.5 <= f.x + 0.1)
    const pace = f.slowT > 0 ? f.slow : 1
    if (f.slowT > 0) f.slowT -= dt
    // a leaper jumps the first unit that would stop it, once
    if (blocker && d.leap && !f.leapt) { f.leapt = true; f.x = blocker.col + 0.5 - 0.65 }
    else if (blocker) {
      blocker.hp -= d.bite * pace * dt
      if (s.time - blocker.bit >= 0.25) { blocker.bit = s.time; hook(s, 'unit', blocker, P.defenders[blocker.kind], 'bitten', [foeView(s, f)]) }
    }
    else f.x -= d.speed * pace * dt
    if (f.x < 0) s.status = 'lost'
  }

  for (const t of s.trails) t.t -= dt
  s.trails = s.trails.filter((t) => t.t > 0)
  for (const t of s.says) t.t -= dt
  s.says = s.says.filter((t) => t.t > 0)

  // the dead get their last word; what that kills gets its own, a few rounds at most
  for (let round = 0; round < 3; round++) {
    let any = false
    for (const f of [...s.foes]) if (f.hp <= 0 && !f.gone) { f.gone = any = true; hook(s, 'foe', f, P.attackers[f.kind], 'died') }
    for (const u of [...s.units]) if (u.hp <= 0 && !u.gone) { u.gone = any = true; hook(s, 'unit', u, P.defenders[u.kind], 'died') }
    if (!any) break
  }
  const before = s.foes.length
  s.foes = s.foes.filter((f) => f.hp > 0)
  s.killed += before - s.foes.length
  s.units = s.units.filter((u) => u.hp > 0)

  if (s.status === 'play' && s.next >= s.arrivals.length && s.foes.length === 0) s.status = 'won'
}
