// The unit language: the code a pack's units carry. It is a small language of its own, not
// JavaScript handed to the browser, so unit code can come from anywhere (later: from a model):
//   - it can only call the functions the engine hands it, plus a few maths helpers;
//   - it cannot reach the page, the network, or anything of JavaScript's;
//   - every call has a step limit, so it cannot hang the game.
//
//   function think(me) {
//     let best = null
//     for (let f of foes()) { if (best == null || f.x < best.x) { best = f } }
//     if (best != null) { hurt(best, 20) }
//   }
//
// Statements: let, assignment, if / else, for (let x of list), while, return, calls.
// Also: let a = 1, b = 2;  x += 1 (and -= *= /=);  for (let i = 0; i < n; i += 1) { }.
// A name declared with let lasts to the end of its function (declaring it again just sets it);
// a for loop's name lasts for that loop.
// Values: numbers, text, true / false / null, lists [..], records {a: 1}.
// Only top-level `function name(..) {..}`; no methods, no functions as values.

export class ScriptError extends Error {}

const KEYWORDS = new Set(['function', 'let', 'if', 'else', 'for', 'of', 'while', 'return', 'true', 'false', 'null'])
const TOKEN = /[ \t\r\n]+|\/\/[^\n]*|(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|('[^'\\\n]*'|"[^"\\\n]*")|(==|!=|<=|>=|&&|\|\||\+=|-=|\*=|\/=|[-+*/%<>=!?:.,;()[\]{}])/y

function tokens(src) {
  const out = []
  let i = 0
  const line = (at) => src.slice(0, at).split('\n').length
  while (i < src.length) {
    TOKEN.lastIndex = i
    const m = TOKEN.exec(src)
    if (!m) throw new ScriptError(`line ${line(i)}: unexpected character ${JSON.stringify(src[i])}`)
    const at = i
    i = TOKEN.lastIndex
    if (m[1] !== undefined) out.push({ t: 'num', v: Number(m[1]), at })
    else if (m[2] !== undefined) out.push({ t: KEYWORDS.has(m[2]) ? m[2] : 'id', v: m[2], at })
    else if (m[3] !== undefined) out.push({ t: 'str', v: m[3].slice(1, -1), at })
    else if (m[4] !== undefined) out.push({ t: m[4], at })
  }
  out.push({ t: 'eof', at: src.length })
  out.line = line
  return out
}

// The running call: step counter and the engine's functions. One call at a time.
let R = { ops: 0, max: 0, host: null }
const tick = () => { if (++R.ops > R.max) throw new ScriptError('took too many steps') }
const record = () => Object.create(null)
const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const MAX_LIST = 400

const BUILTINS = {
  len: (v) => (Array.isArray(v) || typeof v === 'string' ? v.length : 0),
  add: (list, v) => { if (!Array.isArray(list) || Object.isFrozen(list)) throw new ScriptError('add needs a list of your own'); if (list.length >= MAX_LIST) throw new ScriptError('list too long'); list.push(v); return list.length },
  min: (...a) => Math.min(...a.map(Number)), max: (...a) => Math.max(...a.map(Number)),
  abs: (v) => Math.abs(v), floor: (v) => Math.floor(v), ceil: (v) => Math.ceil(v), round: (v) => Math.round(v), sqrt: (v) => Math.sqrt(v),
}
export const BUILTIN_NAMES = Object.keys(BUILTINS)

function get(o, key) {
  if (Array.isArray(o)) return Number.isInteger(key) && key >= 0 && key < o.length ? o[key] : null
  if (plain(o) && (typeof key === 'string' || typeof key === 'number') && Object.hasOwn(o, key)) return o[key]
  return null
}
function set(o, key, v) {
  if (Object.isFrozen(o)) throw new ScriptError('that value belongs to the game and cannot be changed; use me.mem')
  if (Array.isArray(o)) { if (!Number.isInteger(key) || key < 0 || key > o.length || key >= MAX_LIST) throw new ScriptError('bad list index'); o[key] = v; return }
  if (!plain(o) || typeof key !== 'string') throw new ScriptError('cannot set a field on that')
  if (!Object.hasOwn(o, key) && Object.keys(o).length >= 64) throw new ScriptError('too many fields')
  o[key] = v
}

// compile(src, hostNames) -> { ok, error, functions: [names], params: {name: count} }.
// Unknown names, unknown functions and wrong syntax are all found here, before any game runs.
// A third value, `lib`, is a program compiled earlier (a kit of shared functions): the new code may
// call its functions as if they were its own. Its own function of the same name wins in its own code.
const LIBS = new WeakMap()      // a compiled program -> its functions (kept out of reach of the page)
export function compile(src, hostNames = [], lib = null) {
  const libFns = lib ? LIBS.get(lib) || null : null
  let toks, p = 0
  const fns = record()          // name -> { params, body, locals }
  const pending = []            // calls to check once every function is known
  const fail = (msg, tok = toks[p]) => { throw new ScriptError(`line ${toks.line(tok.at)}: ${msg}`) }
  const peek = (t) => toks[p].t === t
  const eat = (t) => { if (!peek(t)) fail(`expected ${t} but found ${toks[p].v ?? toks[p].t}`); return toks[p++] }
  const maybe = (t) => (peek(t) ? (p++, true) : false)
  let locals = null

  function block() {
    eat('{')
    const list = []
    while (!peek('}')) list.push(statement())
    eat('}')
    return (v) => { for (let i = 0; i < list.length; i++) { const r = list[i](v); if (r !== undefined) return r } }
  }
  function target() {           // what an assignment writes to
    const name = eat('id')
    if (!locals.has(name.v)) fail(`unknown name "${name.v}"`, name)
    let obj = null, key = null
    let cur = (v) => v[name.v]
    while (peek('.') || peek('[')) {
      const o = cur
      if (maybe('.')) { const k = eat('id').v; obj = o; key = () => k }
      else { p++; const k = expr(); eat(']'); obj = o; key = k }
      const kk = key
      cur = (v) => get(o(v), kk(v))
    }
    return { name: name.v, obj, key, read: cur }
  }
  function assign() {           // x = e, x.f = e, x[i] = e, and the same with += -= *= /=
    const t = target(), op = toks[p].t
    if (!['=', '+=', '-=', '*=', '/='].includes(op)) fail(`expected = but found ${toks[p].v ?? toks[p].t}`)
    p++
    const rhs = expr(), f = op === '=' ? null : OPS[op[0]], e = f ? (v) => f(t.read(v), rhs(v)) : rhs
    if (!t.obj) return (v) => { v[t.name] = e(v) }
    return (v) => { set(t.obj(v), t.key(v), e(v)) }
  }
  function statement() {
    if (maybe('let')) {                 // let a = 1, b = 2   (a name may be declared again: it is then simply set)
      const sets = []
      do { const name = eat('id'); eat('='); const e = expr(); locals.add(name.v); sets.push([name.v, e]) } while (maybe(','))
      maybe(';')
      if (sets.length === 1) { const [n, e] = sets[0]; return (v) => { v[n] = e(v) } }
      return (v) => { for (let i = 0; i < sets.length; i++) v[sets[i][0]] = sets[i][1](v) }
    }
    if (maybe('if')) {
      eat('('); const c = expr(); eat(')'); const a = block()
      const b = maybe('else') ? (peek('if') ? statement() : block()) : null
      return (v) => (c(v) ? a(v) : b ? b(v) : undefined)
    }
    if (maybe('for')) {
      eat('('); eat('let'); const name = eat('id'), had = locals.has(name.v)
      if (peek('=')) {                  // a counting loop: for (let i = 0; i < n; i += 1) { }
        p++; const init = expr(); eat(';'); locals.add(name.v); const cond = expr(); eat(';'); const next = assign(); eat(')'); const body = block()
        if (!had) locals.delete(name.v)
        return (v) => { for (v[name.v] = init(v); cond(v); next(v)) { tick(); const r = body(v); if (r !== undefined) return r } }
      }
      eat('of'); const list = expr(); eat(')'); locals.add(name.v); const body = block()
      if (!had) locals.delete(name.v)   // the loop's name belongs to the loop: a later loop may use the same name
      return (v) => {
        const l = list(v); if (!Array.isArray(l)) return
        const copy = l.slice()
        for (let i = 0; i < copy.length; i++) { tick(); v[name.v] = copy[i]; const r = body(v); if (r !== undefined) return r }
      }
    }
    if (maybe('while')) {
      eat('('); const c = expr(); eat(')'); const body = block()
      return (v) => { while (c(v)) { tick(); const r = body(v); if (r !== undefined) return r } }
    }
    if (maybe('return')) {
      const e = peek('}') || peek(';') ? null : expr(); maybe(';')
      return (v) => ({ v: e ? e(v) : null })
    }
    // assignment or a call
    if (peek('id') && toks[p + 1].t !== '(') { const a = assign(); maybe(';'); return a }
    const e = expr(); maybe(';')
    return (v) => { e(v) }
  }

  const LEVELS = [['||'], ['&&'], ['==', '!='], ['<', '<=', '>', '>='], ['+', '-'], ['*', '/', '%']]
  const OPS = {
    '==': (a, b) => a === b, '!=': (a, b) => a !== b, '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b,
    '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a % b,
    '+': (a, b) => { if ((typeof a === 'number' || typeof a === 'string') && (typeof b === 'number' || typeof b === 'string')) return a + b; throw new ScriptError('+ needs numbers or text') },
  }
  function expr() {
    const c = binary(0)
    if (!maybe('?')) return c
    const a = expr(); eat(':'); const b = expr()
    return (v) => (c(v) ? a(v) : b(v))
  }
  function binary(level) {
    if (level === LEVELS.length) return unary()
    let left = binary(level + 1)
    while (LEVELS[level].includes(toks[p].t)) {
      const op = toks[p++].t, l = left, r = binary(level + 1)
      if (op === '||') left = (v) => l(v) || r(v)
      else if (op === '&&') left = (v) => l(v) && r(v)
      else { const f = OPS[op]; left = (v) => f(l(v), r(v)) }
    }
    return left
  }
  function unary() {
    if (maybe('-')) { const e = unary(); return (v) => -e(v) }
    if (maybe('!')) { const e = unary(); return (v) => !e(v) }
    let e = primary()
    while (peek('.') || peek('[')) {
      const o = e
      if (maybe('.')) { const k = eat('id').v; e = (v) => get(o(v), k) }
      else { p++; const k = expr(); eat(']'); e = (v) => get(o(v), k(v)) }
    }
    return e
  }
  function primary() {
    const t = toks[p++]
    if (t.t === 'num' || t.t === 'str') return () => t.v
    if (t.t === 'true') return () => true
    if (t.t === 'false') return () => false
    if (t.t === 'null') return () => null
    if (t.t === '(') { const e = expr(); eat(')'); return e }
    if (t.t === '[') {
      const items = []
      while (!peek(']')) { items.push(expr()); if (!maybe(',')) break }
      eat(']')
      return (v) => items.map((e) => e(v))
    }
    if (t.t === '{') {
      const fields = []
      while (!peek('}')) { const k = peek('str') ? eat('str').v : eat('id').v; eat(':'); fields.push([k, expr()]); if (!maybe(',')) break }
      eat('}')
      return (v) => { const o = record(); for (const [k, e] of fields) o[k] = e(v); return o }
    }
    if (t.t === 'id') {
      if (!peek('(')) { if (!locals.has(t.v)) fail(`unknown name "${t.v}"`, t); return (v) => { const x = v[t.v]; return x === undefined ? null : x } }
      p++
      const args = []
      while (!peek(')')) { args.push(expr()); if (!maybe(',')) break }
      eat(')')
      const name = t.v
      if (Object.hasOwn(BUILTINS, name)) { const f = BUILTINS[name]; return (v) => f(...args.map((a) => a(v))) }
      if (hostNames.includes(name)) return (v) => { tick(); const r = R.host[name](...args.map((a) => a(v))); return r === undefined ? null : r }
      const ref = { fn: null }
      pending.push({ name, n: args.length, tok: t, ref })
      return (v) => call(ref.fn, args.map((a) => a(v)))
    }
    fail(`unexpected ${t.v ?? t.t}`, t)
  }
  function call(fn, args) {
    tick()
    if (++R.depth > 20) throw new ScriptError('calls nested too deep')
    const v = record()
    for (let i = 0; i < fn.params.length; i++) v[fn.params[i]] = args[i] === undefined ? null : args[i]
    const r = fn.body(v)
    R.depth--
    return r === undefined ? null : r.v
  }

  try {
    if (typeof src !== 'string') throw new ScriptError('the code must be text')
    toks = tokens(src)
    while (!peek('eof')) {
      eat('function')
      const name = eat('id')
      if (fns[name.v] || Object.hasOwn(BUILTINS, name.v) || hostNames.includes(name.v)) fail(`"${name.v}" is already taken`, name)
      eat('(')
      const params = []
      while (!peek(')')) { params.push(eat('id').v); if (!maybe(',')) break }
      eat(')')
      locals = new Set(params)
      const fn = { params, body: null }
      fns[name.v] = fn
      fn.body = block()
    }
    for (const c of pending) {
      const fn = fns[c.name] || (libFns && libFns[c.name])
      if (!fn) fail(`unknown function "${c.name}" (the game offers: ${hostNames.join(', ')})`, c.tok)
      if (fn.params.length !== c.n) fail(`"${c.name}" takes ${fn.params.length} value(s)`, c.tok)
      c.ref.fn = fn
    }
  } catch (e) {
    if (e instanceof ScriptError) return { ok: false, error: e.message }
    throw e
  }
  const params = record()
  for (const [k, f] of Object.entries(fns)) params[k] = f.params.length
  const prog = {
    ok: true, error: '', functions: Object.keys(fns), params,
    // run(name, args, host, maxSteps): calls one function. Throws ScriptError when the code goes wrong.
    run(name, args, host, maxSteps = 4000) {
      const before = R
      R = { ops: 0, max: maxSteps, host, depth: 0 }
      try { return call(fns[name], args) }
      catch (e) {
        if (e instanceof ScriptError) throw e
        throw new ScriptError(e instanceof RangeError ? 'ran too deep' : `bad value: ${String(e?.message || e).slice(0, 80)}`)
      } finally { R = before }
    },
  }
  LIBS.set(prog, fns)
  return prog
}
