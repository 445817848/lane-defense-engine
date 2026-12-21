// Art packs and kits: how a set LOOKS, as add-on files that are loaded while the game runs.
//   a kit       a file of drawing code (unit language) that knows how to draw figures: it gives
//               draw_defender(me) and draw_attacker(me) and any shared functions it likes
//   an art pack names the rule pack it dresses (`for`) and the kit it uses (`kit`); it holds the style
//               sheet, look words, and per unit: nothing (the kit draws it), own code, or a picture
// The game itself holds NO figure art: a unit nothing loadable draws is a plain token (art.js: token).
// This file is the part with no canvas and no page in it, so it runs under node as well:
//   loadKit(raw)            checks a kit
//   loadArt(raw, kits)      checks an art pack as strictly as engine.js checks a rule pack
//   fitArt(art, pack)       checks it against the rule pack it dresses (unit ids)
//   resolveStyle(pack, art) the full style sheet: built-in defaults <- the rule pack's hints <- the art pack
//   dress(pack, art, style) the pack's units with the art pack's look words laid over their own
//   makeArtist(...)         runs a unit's drawing code ONCE per (unit, pose, phase step...) and keeps the
//                           recorded display list; art.js replays lists onto a canvas
//   checkArt(...)           the light art check: every unit draws in every pose, in budget, in its box
// Drawing code is written in the unit language of script.js and is handed drawing functions only.
// The rules (engine.js, judge.js) never import this file.
import { compile, ScriptError } from './script.js'

const ID = /^[a-z][a-z0-9_]{0,31}$/
const COLOUR = /^#[0-9a-fA-F]{6}$/
const ANY_COLOUR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

export const GEAR = ['none', 'sheaf', 'bow', 'longbow', 'crossbow', 'pike', 'pot', 'bell', 'hive', 'ladle', 'dice', 'staff']
export const FOE_GEAR = ['none', 'club', 'axe', 'spear', 'sword', 'sack', 'drum', 'pole']
export const HATS = ['none', 'cap', 'straw', 'hood', 'helmet', 'band']
export const SHAPES = ['round', 'square', 'pit', 'barrel']
export const BACKDROPS = ['hills', 'village', 'river', 'quay']
export const GROUNDS = ['grass', 'earth', 'stone', 'planks', 'sand', 'snow']
export const TIMES = ['day', 'dawn', 'dusk', 'night']
export const WEATHERS = ['clear', 'rain', 'snow', 'fog']
export const COINS = ['coin', 'gem', 'sack']
export const FONTS = ['serif', 'sans', 'slab', 'script', 'mono']
export const SHADINGS = ['flat', 'two_tone', 'bold']
export const SHOT_SHAPES = ['line', 'ball', 'star', 'shard']
export const POSES = ['idle', 'attack', 'hurt', 'walk', 'dead', 'glad']
export const PHASES = 32                 // a pose's phase 0..1 is recorded at this many steps (0, 1/32 .. 1); the replay blends between two
export const HP_STEPS = 10, CHARGE_STEPS = 8
export const BOX = Object.freeze({ l: -60, r: 80, t: -110, b: 14 })    // the unit box around the feet (0, 0); up is negative y
export const LIMITS = Object.freeze({ file: 600000, code: 6000, kitCode: 120000, sceneCode: 8000, image: 300000, steps: 40000, sceneSteps: 80000, ops: 1500, sceneOps: 3000, points: 64, path: 400, slack: 20 })
export const PALETTE_KEYS = ['ink', 'skin', 'skin_foe', 'legs', 'legs_foe', 'metal', 'wood', 'straw', 'accent', 'shadow', 'light', 'paper']

// the built-in look ("storybook"), and what every missing style key falls back to
export const DEFAULT_STYLE = Object.freeze({
  palette: { ink: '#3a2719', skin: '#f6d3a8', skin_foe: '#d6a47a', legs: '#6a5038', legs_foe: '#4a3a34', metal: '#b9bfcc', wood: '#9a6b3c', straw: '#e9cd72', accent: '#f2c63c', shadow: '#2b1a38', light: '#fff2c2', paper: '#fbf1d6', cloth: [], cloth_foe: [], hair: ['#5a3a22', '#2e241e', '#a0562a', '#c9a24a', '#6e6a66'] },
  outline: 2.2, head: 1, build: 1, shading: 'two_tone', wash: { colour: '#ffffff', amount: 0 },
  ground: { kind: 'grass', colours: ['#5d7a3c', '#688646'] }, time: 'day', weather: 'clear',
  backdrop: { kind: 'hills', sky: ['#8fb4c8', '#d8dcc0'], far: '', foliage: '', water: '#3c7aa6', glow: '#fff4c8' },
  coin: { kind: 'coin', colour: '#f5c93a', mark: '' }, font: 'serif', banner: { colour: '#b8382c', text: '#fff3d6' },
  ui: { bg: '#2b2016', panel: '#8a5a2c', card: '#f6e8c4', accent: '#f2c63c', text: '#f3e6c8' },
  effects: { spark: '#fff3b0', dust: '#f3ead6', blast: '#ff7a2a', number: '#ffffff' },
})

// ---------------------------------------------------------------- colour maths (no canvas)
const rgb = (hex) => { let h = String(hex).slice(1); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0) }
const h2 = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
export function mixHex(a, b, t) { const A = rgb(a), B = rgb(b); t = Math.max(0, Math.min(1, t)); return '#' + h2(A[0] + (B[0] - A[0]) * t) + h2(A[1] + (B[1] - A[1]) * t) + h2(A[2] + (B[2] - A[2]) * t) }
export function hslOf(hex) {
  const [r, g, b] = rgb(hex).map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
  if (!d) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1)), h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}
// what the ground is made of when nobody says: read from its colour
export function groundKindOf(base) { const [h, s, l] = hslOf(base); return l > 0.8 ? 'snow' : s < 0.1 ? 'stone' : h >= 62 && h < 170 ? 'grass' : h >= 12 && h < 62 ? 'earth' : 'stone' }

// ---------------------------------------------------------------- the loader
export const DRAW_HOOK = 'draw', SCENE_HOOK = 'draw_scene'
export const DRAW_NAMES = ['circle', 'ellipse', 'rect', 'poly', 'blob', 'line', 'stick', 'arc', 'path', 'clip', 'text', 'outline', 'alpha', 'push', 'pop', 'move', 'turn', 'scale',
  'shadow', 'coin', 'limb', 'hand', 'dark', 'lite', 'mix', 'rgb', 'sin', 'cos', 'wave', 'lerp']
export const KIT_HOOKS = ['draw_defender', 'draw_attacker']

// A kit: { kind: 'kit', id, name, note, code }. Its code is compiled here; nothing of it runs yet.
export function loadKit(raw) {
  const errors = [], bad = (where, what) => { errors.push(`${where}: ${what}`) }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, errors: ['the kit is not an object'], kit: null }
  for (const k of Object.keys(raw)) if (!['kind', 'id', 'name', 'note', 'code'].includes(k)) bad(`kit.${k}`, 'is not a known key (known: kind, id, name, note, code)')
  if (raw.kind !== 'kit') bad('kind', 'must be "kit"')
  const kit = { kind: 'kit', id: 'kit', name: '', note: '', prog: null, src: '' }
  if (typeof raw.id === 'string' && ID.test(raw.id)) kit.id = raw.id; else bad('id', 'must be lower-case letters, digits or _, starting with a letter')
  if (typeof raw.name === 'string' && raw.name.length <= 40) kit.name = raw.name; else bad('name', 'is missing or longer than 40 characters')
  if (raw.note !== undefined) { if (typeof raw.note === 'string' && raw.note.length <= 300) kit.note = raw.note; else bad('note', 'must be text of at most 300 characters') }
  if (typeof raw.code !== 'string' || raw.code.length > LIMITS.kitCode) bad('code', `must be text of at most ${LIMITS.kitCode} characters`)
  else {
    const prog = compile(raw.code, DRAW_NAMES)
    if (!prog.ok) bad('code', prog.error)
    else {
      for (const h of KIT_HOOKS) { if (!prog.functions.includes(h)) bad('code', `has no function ${h}(me)`); else if (prog.params[h] !== 1) bad('code', `${h} must take 1 value`) }
      kit.prog = prog; kit.src = raw.code
    }
  }
  return { ok: errors.length === 0, errors, kit: errors.length ? null : kit }
}
// arts/index.json: { default_kit: id, kits: [ids], arts: [ids] }  (a bare list of ids is read as art packs only)
export function readIndex(raw) {
  const ids = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && ID.test(x)).slice(0, 64) : [])
  if (Array.isArray(raw)) return { kits: [], arts: ids(raw), dflt: '' }
  if (raw === null || typeof raw !== 'object') return { kits: [], arts: [], dflt: '' }
  const kits = ids(raw.kits)
  return { kits, arts: ids(raw.arts), dflt: typeof raw.default_kit === 'string' && kits.includes(raw.default_kit) ? raw.default_kit : '' }
}
// The kits that are loaded: a Map id -> kit; the default kit (for a rule pack with no art pack, and
// for an art pack that names none) is also kept under the key ''.
export const kitOf = (kits, id) => (kits && typeof kits.get === 'function' ? kits.get(id ?? '') || null : null)
export const SCENE_NAMES = [...DRAW_NAMES, 'spot', 'rand']

export function loadArt(raw, kits = null) {
  const errors = []
  const bad = (where, what) => { errors.push(`${where}: ${what}`) }
  const obj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
  const num = (v, [lo, hi], where, dflt) => {
    if (v === undefined) return dflt
    if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) { bad(where, `must be a number from ${lo} to ${hi}`); return dflt }
    return v
  }
  const whole = (v, range, where, dflt) => { const n = num(v, range, where, dflt); if (n !== undefined && !Number.isInteger(n)) bad(where, 'must be a whole number'); return n }
  const text = (v, max, where, dflt) => {
    if (v === undefined) return dflt
    if (typeof v !== 'string' || v.length > max) { bad(where, `must be text of at most ${max} characters`); return dflt }
    return v
  }
  const colour = (v, where) => {
    if (v === undefined) return undefined
    if (typeof v !== 'string' || !COLOUR.test(v)) { bad(where, 'must be a colour like #a0b1c2'); return undefined }
    return v
  }
  const colours = (v, where, min, max) => {
    if (v === undefined) return undefined
    if (!Array.isArray(v) || v.length < min || v.length > max) { bad(where, min === max ? `must be a list of ${min} colours` : `must be a list of ${min} to ${max} colours`); return undefined }
    const out = v.map((c, i) => colour(c === undefined ? null : c, `${where}[${i}]`))
    return out.includes(undefined) ? undefined : out
  }
  const oneOf = (v, list, where) => {
    if (v === undefined) return undefined
    if (typeof v !== 'string' || !list.includes(v)) { bad(where, `must be one of: ${list.join(', ')}`); return undefined }
    return v
  }
  const flag = (v, where) => {
    if (v === undefined) return undefined
    if (typeof v !== 'boolean') { bad(where, 'must be true or false'); return undefined }
    return v
  }
  const part = (v, where, keys, required = false) => {
    if (v === undefined && !required) return {}
    if (!obj(v)) { bad(where, required ? 'is missing or is not an object' : 'must be an object'); return {} }
    for (const k of Object.keys(v)) if (!keys.includes(k)) bad(`${where}.${k}`, `is not a known key (known: ${keys.join(', ')})`)
    return v
  }
  const put = (o, k, v) => { if (v !== undefined) o[k] = v }
  if (!obj(raw)) return { ok: false, errors: ['the art pack is not an object'], art: null }
  part(raw, 'art', ['kind', 'id', 'name', 'for', 'kit', 'note', 'style', 'defenders', 'attackers', 'scene'])
  if (raw.kind !== undefined && raw.kind !== 'art') bad('kind', 'must be "art" (or left out)')
  const art = {
    id: typeof raw.id === 'string' && ID.test(raw.id) ? raw.id : (bad('id', 'must be lower-case letters, digits or _, starting with a letter'), 'art'),
    name: text(raw.name, 40, 'name') ?? (bad('name', 'is missing'), ''),
    for: typeof raw.for === 'string' && ID.test(raw.for) ? raw.for : (bad('for', 'must be the id of the rule pack this art dresses'), ''),
    note: text(raw.note, 300, 'note', ''),
    style: {}, defenders: {}, attackers: {}, scene: null, kit: null,
  }
  // the kit whose functions this art pack's own code may call, and which draws every unit it gives no code for
  if (raw.kit !== undefined && (typeof raw.kit !== 'string' || !ID.test(raw.kit))) bad('kit', 'must be the id of a kit')
  else {
    art.kit = kitOf(kits, raw.kit)
    if (raw.kit !== undefined && !art.kit) bad('kit', `the kit "${raw.kit}" is not loaded${kits && kits.size ? ` (loaded: ${[...kits.keys()].filter(Boolean).join(', ')})` : ''}`)
  }
  const lib = art.kit ? art.kit.prog : null

  // ---- the style sheet
  const st = part(raw.style, 'style', ['palette', 'outline', 'head', 'build', 'shading', 'wash', 'ground', 'time', 'weather', 'backdrop', 'coin', 'font', 'banner', 'ui', 'effects'])
  const S = art.style
  {
    const pl = part(st.palette, 'style.palette', [...PALETTE_KEYS, 'cloth', 'cloth_foe', 'hair']), out = {}
    for (const k of PALETTE_KEYS) put(out, k, colour(pl[k], `style.palette.${k}`))
    put(out, 'cloth', colours(pl.cloth, 'style.palette.cloth', 1, 10)); put(out, 'cloth_foe', colours(pl.cloth_foe, 'style.palette.cloth_foe', 1, 8)); put(out, 'hair', colours(pl.hair, 'style.palette.hair', 1, 5))
    if (st.palette !== undefined) S.palette = out
    put(S, 'outline', num(st.outline, [0, 5], 'style.outline')); put(S, 'head', num(st.head, [0.7, 1.5], 'style.head')); put(S, 'build', num(st.build, [0.8, 1.3], 'style.build'))
    put(S, 'shading', oneOf(st.shading, SHADINGS, 'style.shading'))
    if (st.wash !== undefined) { const w = part(st.wash, 'style.wash', ['colour', 'amount']), o = {}; put(o, 'colour', colour(w.colour, 'style.wash.colour')); put(o, 'amount', num(w.amount, [0, 0.6], 'style.wash.amount')); S.wash = o }
    if (st.ground !== undefined) { const w = part(st.ground, 'style.ground', ['kind', 'colours']), o = {}; put(o, 'kind', oneOf(w.kind, GROUNDS, 'style.ground.kind')); put(o, 'colours', colours(w.colours, 'style.ground.colours', 2, 2)); S.ground = o }
    put(S, 'time', oneOf(st.time, TIMES, 'style.time')); put(S, 'weather', oneOf(st.weather, WEATHERS, 'style.weather'))
    if (st.backdrop !== undefined) {
      const w = part(st.backdrop, 'style.backdrop', ['kind', 'sky', 'far', 'foliage', 'water', 'glow']), o = {}
      put(o, 'kind', oneOf(w.kind, BACKDROPS, 'style.backdrop.kind')); put(o, 'sky', colours(w.sky, 'style.backdrop.sky', 2, 2))
      for (const k of ['far', 'foliage', 'water', 'glow']) put(o, k, colour(w[k], `style.backdrop.${k}`))
      S.backdrop = o
    }
    if (st.coin !== undefined) { const w = part(st.coin, 'style.coin', ['kind', 'colour', 'mark']), o = {}; put(o, 'kind', oneOf(w.kind, COINS, 'style.coin.kind')); put(o, 'colour', colour(w.colour, 'style.coin.colour')); put(o, 'mark', text(w.mark, 2, 'style.coin.mark')); S.coin = o }
    put(S, 'font', oneOf(st.font, FONTS, 'style.font'))
    const group = (name, keys) => { if (st[name] === undefined) return; const w = part(st[name], `style.${name}`, keys), o = {}; for (const k of keys) put(o, k, colour(w[k], `style.${name}.${k}`)); S[name] = o }
    group('banner', ['colour', 'text']); group('ui', ['bg', 'panel', 'card', 'accent', 'text']); group('effects', ['spark', 'dust', 'blast', 'number'])
  }

  // ---- drawing code: compiled here, so an art pack whose code does not compile is refused
  const code = (src, where, max, hook, names) => {
    const t = text(src, max, where)
    if (t === undefined) return null
    const prog = compile(t, names, lib)
    if (!prog.ok) { bad(where, prog.error); return null }
    if (!prog.functions.includes(hook)) { bad(where, `has no function ${hook}(me)`); return null }
    if (prog.params[hook] !== 1) { bad(where, `${hook} must take 1 value`); return null }
    return { prog, src: t }
  }
  // ---- a picture instead of code: a PNG or WebP sheet of equal frames
  const image = (v, where) => {
    const w = part(v, where, ['src', 'w', 'h', 'cols', 'feet', 'scale', 'frames'], true), o = { src: '', w: 0, h: 0, cols: 1, feet: [0, 0], scale: 1, frames: {} }
    if (typeof w.src !== 'string') bad(`${where}.src`, 'must be a data: URL (PNG or WebP) or a file name like sheet.png next to the art pack')
    else if (w.src.startsWith('data:')) {
      if (!/^data:image\/(png|webp);base64,[A-Za-z0-9+/]+=*$/.test(w.src)) bad(`${where}.src`, 'a data: URL must be data:image/png;base64,... or data:image/webp;base64,...')
      else if (w.src.length > LIMITS.image) bad(`${where}.src`, `is larger than ${LIMITS.image} characters`)
      else o.src = w.src
    } else if (!/^[a-z0-9_]{1,40}\.(png|webp)$/.test(w.src)) bad(`${where}.src`, 'a file name must be lower-case letters, digits or _ and end in .png or .webp')
    else o.src = w.src
    o.w = whole(w.w, [4, 512], `${where}.w`) ?? (bad(`${where}.w`, 'is missing (the width of one frame in pixels)'), 4)
    o.h = whole(w.h, [4, 512], `${where}.h`) ?? (bad(`${where}.h`, 'is missing (the height of one frame in pixels)'), 4)
    o.cols = whole(w.cols, [1, 16], `${where}.cols`, 1)
    if (w.feet !== undefined) { if (!Array.isArray(w.feet) || w.feet.length !== 2 || !w.feet.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 512)) bad(`${where}.feet`, 'must be [x, y] in the frame, in pixels'); else o.feet = [w.feet[0], w.feet[1]] } else o.feet = [o.w / 2, o.h]
    o.scale = num(w.scale, [0.1, 8], `${where}.scale`, 1)
    const fr = part(w.frames, `${where}.frames`, POSES)
    for (const p of POSES) if (fr[p] !== undefined) {
      const f = fr[p]
      if (!Array.isArray(f) || f.length !== 2 || !Number.isInteger(f[0]) || !Number.isInteger(f[1]) || f[0] < 0 || f[0] > 255 || f[1] < 1 || f[1] > 32) bad(`${where}.frames.${p}`, 'must be [first frame, how many], e.g. [0, 2]')
      else o.frames[p] = [f[0], f[1]]
    }
    if (!o.frames.idle) bad(`${where}.frames.idle`, 'is missing; every other pose falls back to idle')
    return o
  }
  const units = (rawSet, side) => {
    if (rawSet === undefined) return
    if (!obj(rawSet)) return bad(side, 'must be an object')
    const all = Object.entries(rawSet)
    if (all.length > 10) bad(side, 'at most 10 entries')
    for (const [id, raw_u] of all.slice(0, 10)) {
      const w = `${side}.${id}`
      if (!ID.test(id)) { bad(w, 'the id must be lower-case letters, digits or _, starting with a letter'); continue }
      const def = side === 'defenders'
      const u = part(raw_u, w, def ? ['fill', 'mark', 'gear', 'hat', 'shape', 'shot', 'code', 'image'] : ['fill', 'r', 'plate', 'gear', 'hat', 'code', 'image'], true), look = {}, out = { look, code: null, src: '', image: null, shot: null }
      put(look, 'fill', colour(u.fill, `${w}.fill`)); put(look, 'hat', oneOf(u.hat, HATS, `${w}.hat`))
      if (def) {
        put(look, 'mark', text(u.mark, 2, `${w}.mark`)); put(look, 'gear', oneOf(u.gear, GEAR, `${w}.gear`)); put(look, 'shape', oneOf(u.shape, SHAPES, `${w}.shape`))
        if (u.shot !== undefined) { const sh = part(u.shot, `${w}.shot`, ['shape', 'fill', 'size', 'trail']), o = {}; put(o, 'shape', oneOf(sh.shape, SHOT_SHAPES, `${w}.shot.shape`)); put(o, 'fill', colour(sh.fill, `${w}.shot.fill`)); put(o, 'size', num(sh.size, [1, 12], `${w}.shot.size`)); put(o, 'trail', colour(sh.trail, `${w}.shot.trail`)); out.shot = o }
      } else { put(look, 'r', num(u.r, [8, 36], `${w}.r`)); put(look, 'plate', flag(u.plate, `${w}.plate`)); put(look, 'gear', oneOf(u.gear, FOE_GEAR, `${w}.gear`)) }
      if (u.code !== undefined && u.image !== undefined) bad(w, 'give code or an image, not both')
      if (u.code !== undefined) { const c = code(u.code, `${w}.code`, LIMITS.code, DRAW_HOOK, DRAW_NAMES); if (c) { out.code = c.prog; out.src = c.src } }
      if (u.image !== undefined) out.image = image(u.image, `${w}.image`)
      art[side][id] = out
    }
  }
  units(raw.defenders, 'defenders'); units(raw.attackers, 'attackers')
  if (raw.scene !== undefined) {
    const sc = part(raw.scene, 'scene', ['code'], true)
    const c = code(sc.code, 'scene.code', LIMITS.sceneCode, SCENE_HOOK, SCENE_NAMES)
    if (sc.code === undefined) bad('scene.code', 'is missing')
    if (c) art.scene = { code: c.prog, src: c.src }
  }
  return { ok: errors.length === 0, errors, art: errors.length ? null : art }
}

// An art pack names units of one rule pack; a unit that pack does not have is a mistake, not a no-op.
export function fitArt(art, pack) {
  const errors = []
  if (art.for !== pack.id) errors.push(`for: this art dresses the pack "${art.for}", not "${pack.id}"`)
  for (const side of ['defenders', 'attackers']) for (const id of Object.keys(art[side])) if (!Object.hasOwn(pack[side], id)) errors.push(`${side}.${id}: is not one of the ${side} of the pack "${pack.id}" (it has: ${Object.keys(pack[side]).join(', ')})`)
  return errors
}

// ---------------------------------------------------------------- the style sheet in full
// pack and art may each be null. Nothing here is ever missing afterwards.
export function resolveStyle(pack, art) {
  const D = DEFAULT_STYLE, a = art ? art.style : {}, merge = (k) => ({ ...D[k], ...(a[k] || {}) })
  const st = {
    palette: merge('palette'), outline: a.outline ?? D.outline, head: a.head ?? D.head, build: a.build ?? D.build, shading: a.shading ?? D.shading,
    wash: merge('wash'), ground: { ...D.ground }, time: a.time ?? D.time, weather: a.weather ?? D.weather, backdrop: { ...D.backdrop },
    coin: merge('coin'), font: a.font ?? D.font, banner: merge('banner'), ui: merge('ui'), effects: merge('effects'),
  }
  if (pack) { st.ground.colours = [...pack.ground]; st.ground.kind = groundKindOf(pack.ground[0]); st.backdrop.kind = pack.scene.backdrop; st.backdrop.sky = [...pack.scene.sky] }   // the rule pack's hints
  if (a.ground) { if (a.ground.colours) { st.ground.colours = [...a.ground.colours]; st.ground.kind = groundKindOf(a.ground.colours[0]) } if (a.ground.kind) st.ground.kind = a.ground.kind }
  Object.assign(st.backdrop, a.backdrop || {})
  return st
}

// The units as they are to be drawn: the rule pack's own `look`, then the style's cloth set, then the
// art pack's look words for that unit. The rule pack itself is not touched.
export function dress(pack, art, style) {
  const out = { defenders: {}, attackers: {} }
  for (const side of ['defenders', 'attackers']) {
    const cloth = style.palette[side === 'defenders' ? 'cloth' : 'cloth_foe'] || []
    Object.entries(pack[side]).forEach(([id, d], n) => {
      const au = art && Object.hasOwn(art[side], id) ? art[side][id] : null
      const look = { ...d.look, ...(cloth.length ? { fill: cloth[n % cloth.length] } : {}), ...(au ? au.look : {}) }
      const u = { ...d, look }
      if (au && au.shot && d.abilities) u.abilities = d.abilities.map((ab) => (ab.type === 'shoot' ? { ...ab, shot: { ...ab.shot, ...au.shot } } : ab))
      out[side][id] = u
    })
  }
  return out
}

// ---------------------------------------------------------------- recording a drawing
// The code never sees a canvas. Every drawing function checks what it is given and appends one
// entry to a display list; art.js replays the list later, as often as it likes.
const deg = Math.PI / 180
const freeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) freeze(v) } return o }
function makeRecorder(style, limits) {
  let ops = [], M = [1, 0, 0, 1, 0, 0], stack = [], ow = style.outline, al = 1, bounds = null, seed = 1, env = null
  const shade = style.shading === 'flat' ? 0.3 : style.shading === 'bold' ? 1.4 : 1
  const err = (m) => { throw new ScriptError(m) }
  const N = (v, what) => { if (typeof v !== 'number' || !(v > -5000 && v < 5000)) err(`${what} must be a number`); return Math.round(v * 100) / 100 }
  const POS = (v, what, max = 2000) => { const n = N(v, what); if (n < 0 || n > max) err(`${what} must be from 0 to ${max}`); return n }
  const C = (v, what, orNone = false) => { if (v === null && orNone) return null; if (typeof v !== 'string' || !ANY_COLOUR.test(v)) err(`${what} must be a colour like #a0b1c2${orNone ? ' or null' : ''}`); return v }
  const PTS = (v, what) => {
    if (!Array.isArray(v) || v.length < 4 || v.length % 2 || v.length > limits.points * 2) err(`${what} must be a list [x0, y0, x1, y1, ...] of 2 to ${limits.points} points`)
    return v.map((n) => N(n, what))
  }
  const push = (op) => { if (ops.length >= limits.ops) err(`draws more than ${limits.ops} things`); ops.push(op) }
  const grow = (x, y, pad = 0) => {
    const X = M[0] * x + M[2] * y + M[4], Y = M[1] * x + M[3] * y + M[5], p = pad * Math.max(Math.hypot(M[0], M[1]), Math.hypot(M[2], M[3]))
    if (!bounds) bounds = [X - p, Y - p, X + p, Y + p]
    else { if (X - p < bounds[0]) bounds[0] = X - p; if (Y - p < bounds[1]) bounds[1] = Y - p; if (X + p > bounds[2]) bounds[2] = X + p; if (Y + p > bounds[3]) bounds[3] = Y + p }
  }
  const growBox = (x0, y0, x1, y1, pad = 0) => { grow(x0, y0, pad); grow(x1, y0, pad); grow(x0, y1, pad); grow(x1, y1, pad) }
  const growPts = (p, pad) => { for (let i = 0; i < p.length; i += 2) grow(p[i], p[i + 1], pad) }
  const mul = (m) => { const [a, b, c, d, e, f] = M; M = [a * m[0] + c * m[1], b * m[0] + d * m[1], a * m[2] + c * m[3], b * m[2] + d * m[3], a * m[4] + c * m[5] + e, b * m[4] + d * m[5] + f] }
  // a free shape: a flat list of steps, each a letter and its numbers
  //   'M' x y  start    'L' x y  line    'Q' cx cy x y  curve    'C' ax ay bx by x y  double curve
  //   'A' x y r from to  part of a circle (degrees)    'O' x y r  circle    'E' x y rx ry turn  ellipse
  //   'R' x y w h round  box    'Z' close
  const ARITY = { M: 2, L: 2, Q: 4, C: 6, A: 5, O: 3, E: 5, R: 5, Z: 0 }
  const PATH = (v, what, pad) => {
    if (!Array.isArray(v) || v.length < 3 || v.length > limits.path) err(`${what} must be a list of steps like ['M', 0, 0, 'L', 10, 0], at most ${limits.path} entries`)
    const out = new Array(v.length)
    for (let i = 0; i < v.length;) {
      const c = v[i], n = typeof c === 'string' && Object.hasOwn(ARITY, c) ? ARITY[c] : -1
      if (n < 0) err(`${what}: ${JSON.stringify(c)} is not a step (known: ${Object.keys(ARITY).join(' ')})`)
      if (i + n >= v.length + (n ? 0 : 1)) err(`${what}: step ${c} needs ${n} numbers`)
      out[i] = c
      for (let j = 1; j <= n; j++) out[i + j] = N(v[i + j], what)
      const a = out
      if (c === 'M' || c === 'L') grow(a[i + 1], a[i + 2], pad)
      else if (c === 'Q') { grow(a[i + 1], a[i + 2], pad); grow(a[i + 3], a[i + 4], pad) }
      else if (c === 'C') { grow(a[i + 1], a[i + 2], pad); grow(a[i + 3], a[i + 4], pad); grow(a[i + 5], a[i + 6], pad) }
      else if (c === 'A' || c === 'O') { if (a[i + 3] < 0) err(`${what}: a radius cannot be negative`); growBox(a[i + 1] - a[i + 3], a[i + 2] - a[i + 3], a[i + 1] + a[i + 3], a[i + 2] + a[i + 3], pad); if (c === 'A') { a[i + 4] *= deg; a[i + 5] *= deg } }
      else if (c === 'E') { if (a[i + 3] < 0 || a[i + 4] < 0) err(`${what}: a radius cannot be negative`); const m = Math.max(a[i + 3], a[i + 4]); growBox(a[i + 1] - m, a[i + 2] - m, a[i + 1] + m, a[i + 2] + m, pad); a[i + 5] *= deg }
      else if (c === 'R') { if (a[i + 3] < 0 || a[i + 4] < 0 || a[i + 5] < 0) err(`${what}: a box cannot have a negative size`); growBox(a[i + 1], a[i + 2], a[i + 1] + a[i + 3], a[i + 2] + a[i + 4], pad) }
      i += n + 1
    }
    return out
  }
  const host = {
    circle(x, y, r, fill) { x = N(x, 'circle x'); y = N(y, 'circle y'); r = POS(r, 'circle r'); push(['circle', x, y, r, C(fill, 'circle fill', true), ow]); growBox(x - r, y - r, x + r, y + r, ow / 2) },
    ellipse(x, y, rx, ry, fill, turn) { x = N(x, 'ellipse x'); y = N(y, 'ellipse y'); rx = POS(rx, 'ellipse rx'); ry = POS(ry, 'ellipse ry'); const m = Math.max(rx, ry); push(['ellipse', x, y, rx, ry, N(turn ?? 0, 'ellipse turn') * deg, C(fill, 'ellipse fill', true), ow]); growBox(x - m, y - m, x + m, y + m, ow / 2) },
    rect(x, y, w, h, fill, round) { x = N(x, 'rect x'); y = N(y, 'rect y'); w = POS(w, 'rect w'); h = POS(h, 'rect h'); push(['rect', x, y, w, h, POS(round ?? 0, 'rect round'), C(fill, 'rect fill', true), ow]); growBox(x, y, x + w, y + h, ow / 2) },
    poly(points, fill) { const p = PTS(points, 'poly points'); push(['poly', p, C(fill, 'poly fill', true), ow]); growPts(p, ow / 2) },
    blob(points, fill) { const p = PTS(points, 'blob points'); if (p.length < 6) err('blob needs at least 3 points'); push(['blob', p, C(fill, 'blob fill', true), ow]); growPts(p, ow / 2) },
    line(points, colour, width) { const p = PTS(points, 'line points'), w = POS(width ?? 2, 'line width', 60); push(['line', p, C(colour, 'line colour'), w]); growPts(p, w / 2) },
    stick(points, colour, width) { const p = PTS(points, 'stick points'), w = POS(width ?? 4, 'stick width', 60); push(['stick', p, C(colour, 'stick colour'), w, ow]); growPts(p, w / 2 + ow) },
    arc(x, y, r, from, to, colour, width) { x = N(x, 'arc x'); y = N(y, 'arc y'); r = POS(r, 'arc r'); const w = POS(width ?? 2, 'arc width', 60); push(['arc', x, y, r, N(from, 'arc from') * deg, N(to, 'arc to') * deg, C(colour, 'arc colour'), w]); growBox(x - r, y - r, x + r, y + r, w / 2) },
    text(x, y, s, size, colour) { x = N(x, 'text x'); y = N(y, 'text y'); if (typeof s === 'number') s = String(s); if (typeof s !== 'string' || s.length > 24) err('text must be at most 24 characters'); size = POS(size ?? 12, 'text size', 80); push(['text', x, y, s, size, C(colour, 'text colour')]); growBox(x - s.length * size * 0.32, y - size * 0.6, x + s.length * size * 0.32, y + size * 0.6) },
    outline(w) { ow = w === null || w === undefined ? style.outline : POS(w, 'outline width', 12) },
    alpha(a) { al = Math.max(0, Math.min(1, N(a, 'alpha'))); push(['alpha', al]) },
    push() { if (stack.length >= 16) err('push nested too deep'); stack.push([M, ow, al]); push(['push']) },
    pop() { if (!stack.length) err('pop without push'); [M, ow, al] = stack.pop(); push(['pop']) },
    move(x, y) { x = N(x, 'move x'); y = N(y, 'move y'); mul([1, 0, 0, 1, x, y]); push(['move', x, y]) },
    turn(d) { const a = N(d, 'turn') * deg; mul([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]); push(['turn', a]) },
    scale(sx, sy) { sx = N(sx, 'scale'); sy = sy === undefined || sy === null ? sx : N(sy, 'scale'); if (Math.abs(sx) < 0.01 || Math.abs(sy) < 0.01 || Math.abs(sx) > 20 || Math.abs(sy) > 20) err('scale must be between 0.01 and 20'); mul([sx, 0, 0, sy, 0, 0]); push(['scale', sx, sy]) },
    shadow(w) { w = POS(w ?? 21, 'shadow width', 200); push(['shadow', w]); growBox(-w, -w * 0.3, w, w * 0.3) },
    // path(steps, fill, width, colour, round): fill (or null), then a line of `width` in `colour` (null = the ink colour); round = round ends and corners
    path(steps, fill, width, colour, round) {
      const w = width === null || width === undefined ? 0 : POS(width, 'path width', 60)
      push(['path', PATH(steps, 'path steps', w / 2), C(fill ?? null, 'path fill', true), w, C(colour ?? null, 'path colour', true), round === true])
    },
    // clip(steps): until the matching pop(), only what lies inside this shape is painted
    clip(steps) { if (!stack.length) err('clip must come after push(), and lasts until its pop()'); const b = bounds && bounds.slice(); const p = PATH(steps, 'clip steps', 0); bounds = b; push(['clip', p]) },
    coin(x, y, r) { x = N(x, 'coin x'); y = N(y, 'coin y'); r = POS(r ?? 12, 'coin r', 60); push(['coin', x, y, r]); growBox(x - r * 1.2, y - r * 1.2, x + r * 1.2, y + r * 1.2) },
    limb(x0, y0, x1, y1, width, colour) { const p = [N(x0, 'limb'), N(y0, 'limb'), N(x1, 'limb'), N(y1, 'limb')], w = POS(width ?? 5.5, 'limb width', 60); push(['stick', p, C(colour, 'limb colour'), w, ow * 1.5]); growPts(p, w / 2 + ow) },
    hand(x, y, colour) { x = N(x, 'hand x'); y = N(y, 'hand y'); push(['circle', x, y, 3.8, C(colour ?? style.palette.skin, 'hand colour'), Math.min(ow, 1.8)]); growBox(x - 4, y - 4, x + 4, y + 4) },
    dark(c, t) { return mixHex(C(c, 'dark colour'), style.palette.shadow, (t === undefined || t === null ? 0.3 : N(t, 'dark amount')) * shade) },
    lite(c, t) { return mixHex(C(c, 'lite colour'), style.palette.light, (t === undefined || t === null ? 0.3 : N(t, 'lite amount')) * shade) },
    rgb(c) { return rgb(C(c, 'rgb colour')) },
    mix(a, b, t) { return mixHex(C(a, 'mix colour'), C(b, 'mix colour'), N(t, 'mix amount')) },
    sin(d) { return Math.sin(N(d, 'sin') * deg) }, cos(d) { return Math.cos(N(d, 'cos') * deg) },
    wave(p) { return Math.sin(N(p, 'wave') * 2 * Math.PI) },
    lerp(a, b, t) { return N(a, 'lerp') + (N(b, 'lerp') - N(a, 'lerp')) * N(t, 'lerp') },
    // the scene only
    spot(col, row) { if (!env) err('spot is for the scene'); col = N(col, 'spot column'); row = N(row, 'spot row'); return [Math.round(env.sx(col, row) * 10) / 10, Math.round(env.sy(row) * 10) / 10, Math.round(env.k(row) * 1000) / 1000] },
    rand() { if (!env) err('rand is for the scene'); seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 },
  }
  return {
    host,
    begin(e = null, sd = 1) { ops = []; M = [1, 0, 0, 1, 0, 0]; stack = []; ow = style.outline; al = 1; bounds = null; env = e; seed = sd },
    end() { while (stack.length) { stack.pop(); ops.push(['pop']) } return { ops, bounds: bounds ? bounds.map((n) => Math.round(n)) : [0, 0, 0, 0] } },
  }
}

// what the drawing code is told about the unit it draws; frozen, so the code cannot change it.
// `used` (optional) is told when the code reads me.hp or me.charge: a drawing that never looked at
// them is the same for every value, and is recorded only once.
export function makeMe(side, id, def, style, pose, phase, hp, charge, used = null) {
  const pl = style.palette, look = def.look, ab = def.abilities || [], sh = ab.find((a) => a.type === 'shoot' && a.shot)
  const me = {
    side, kind: id, name: def.name, pose, phase, hp: 0, charge: 0, facing: side === 'defender' ? 1 : -1,
    look: { fill: look.fill, gear: look.gear, hat: look.hat, mark: look.mark ?? '', shape: look.shape ?? 'round', r: look.r ?? 22, plate: !!look.plate },
    does: ab.map((a) => String(a.type)), shot: sh ? { shape: String(sh.shot.shape ?? 'line'), fill: String(sh.shot.fill ?? '#888888'), size: Number(sh.shot.size) || 3 } : null,
    c: { fill: look.fill, ink: pl.ink, skin: side === 'defender' ? pl.skin : pl.skin_foe, legs: side === 'defender' ? pl.legs : pl.legs_foe, metal: pl.metal, wood: pl.wood, straw: pl.straw, accent: pl.accent, shadow: pl.shadow, light: pl.light, paper: pl.paper,
      ground: style.ground.colours[0], sky: style.backdrop.sky[0], coin: style.coin.colour, banner: style.banner.colour },
    hairs: pl.hair && pl.hair.length ? [...pl.hair] : [...DEFAULT_STYLE.palette.hair],
    style: { outline: style.outline, head: style.head, build: style.build, time: style.time, weather: style.weather, ground: style.ground.kind },
    box: { ...BOX },
  }
  freeze(me)                                    // (a frozen record may still carry the two watched fields below)
  const out = Object.create(null)
  for (const k of Object.keys(me)) {
    if (k === 'hp') Object.defineProperty(out, k, { enumerable: true, get() { if (used) used.hp = true; return hp } })
    else if (k === 'charge') Object.defineProperty(out, k, { enumerable: true, get() { if (used) used.charge = true; return charge } })
    else out[k] = me[k]
  }
  return Object.freeze(out)
}

// One artist per (rule pack, art pack, kit). A unit is drawn by, in this order: its picture (skin.js),
// its own code in the art pack, the kit's default draw. frame() gives the recorded display lists of a
// unit in a pose, or null when nothing loadable draws it or its code has failed: the caller then
// draws the plain token.
export function makeArtist(pack, art, style = resolveStyle(pack, art), units = dress(pack, art, style), kit = art ? art.kit : null) {
  const lists = new Map(), failed = new Map(), errors = [], used = { hp: false, charge: false }
  let count = 0
  const rec = makeRecorder(style, { ops: LIMITS.ops, points: LIMITS.points, path: LIMITS.path }), sceneRec = makeRecorder(style, { ops: LIMITS.sceneOps, points: LIMITS.points, path: LIMITS.path })
  const fail = (key, msg) => { if (!failed.has(key)) { failed.set(key, msg); errors.push(`${key}: ${msg}`) } }
  const entry = (side, id) => (art && Object.hasOwn(art[side + 's'], id) ? art[side + 's'][id] : null)
  const q = (v, n) => Math.min(n, Math.max(0, Math.round((Number(v) || 0) * n))) / n
  const LOOPS = (side, pose) => pose === 'idle' || pose === 'walk' || (pose === 'attack' && side === 'attacker')
  // one recorded drawing: pose at phase step k (0..PHASES), hp and charge already cut into steps
  const record = (side, id, pose, k, h, ch) => {
    const key = `${side}s.${id}`
    if (failed.has(key) || !Object.hasOwn(units[side + 's'], id)) return null
    const e = entry(side, id), prog = e && e.code ? e.code : kit ? kit.prog : null
    if (!prog) return null
    const base = `${key}/${pose}/${k}`
    let node = lists.get(base)
    if (!node) { node = new Map(); lists.set(base, node) }
    let l = node.get('*') || node.get(`${h}/*`) || node.get(`*/${ch}`) || node.get(`${h}/${ch}`)
    if (l) return l
    const me = makeMe(side, id, units[side + 's'][id], style, pose, k / PHASES, h, ch, used)
    used.hp = used.charge = false
    rec.begin()
    try { prog.run(e && e.code ? DRAW_HOOK : side === 'defender' ? KIT_HOOKS[0] : KIT_HOOKS[1], [me], rec.host, LIMITS.steps) }
    catch (err) { fail(key, `${pose}: ${err instanceof ScriptError ? err.message : 'failed'}`); return null }
    l = rec.end(); l.side = side; l.id = id; l.pose = pose; l.phase = k / PHASES; l.charge = ch; l.hp = h
    if (count > 6000) { lists.clear(); count = 0; node = new Map(); lists.set(base, node) }
    node.set(used.hp ? (used.charge ? `${h}/${ch}` : `${h}/*`) : used.charge ? `*/${ch}` : '*', l); count++
    return l
  }
  const artist = {
    art, kit, style, units, errors, failed, lists,
    get count() { return count },
    // who draws this unit: 'picture', 'code' (its own, in the art pack), 'kit', or 'placeholder'
    source(side, id) {
      const e = entry(side, id)
      if (failed.has(`${side}s.${id}`)) return 'placeholder'
      return e && e.image ? 'picture' : e && e.code ? 'code' : kit ? 'kit' : 'placeholder'
    },
    has: (side, id) => { const e = entry(side, id); return !!(e && e.code) && !failed.has(`${side}s.${id}`) },
    image: (side, id) => { const e = entry(side, id); return e && e.image && !failed.has(`${side}s.${id}`) ? e.image : null },
    fail,
    // side: 'defender' | 'attacker'. phase, hp, charge: 0..1. Gives { a, b, f }: draw list a blended
    // a fraction f of the way to list b (b is null when a alone is right).
    frame(side, id, pose, phase = 0, hp = 1, charge = 0) {
      let p = Number(phase) || 0
      p = LOOPS(side, pose) ? ((p % 1) + 1) % 1 : Math.min(1, Math.max(0, p))
      const x = p * PHASES, k = Math.min(PHASES, Math.floor(x + 1e-6)), f = x - k
      const h = Math.floor(Math.min(1, Math.max(0, Number(hp) || 0)) * HP_STEPS + 1e-9) / HP_STEPS, ch = q(charge, CHARGE_STEPS)
      const a = record(side, id, pose, k, h, ch)
      if (!a) return null
      const b = f > 0.02 && k < PHASES ? record(side, id, pose, k + 1, h, ch) : null
      return { a, b, f: b ? f : 0 }
    },
    // the nearest recorded drawing alone (checks, tests, still pictures)
    list(side, id, pose, phase = 0, hp = 1, charge = 0) { const fr = artist.frame(side, id, pose, phase, hp, charge); return fr ? (fr.b && fr.f >= 0.5 ? fr.b : fr.a) : null },
    // the scene's decoration, recorded once. env: { W, H, HZ, rows, cols, sx, sy, k, seed }
    scene(env) {
      if (!art || !art.scene || failed.has('scene')) return null
      sceneRec.begin(env, env.seed || 1)
      const me = freeze({ w: env.W, h: env.H, horizon: env.HZ, rows: env.rows, cols: env.cols, time: style.time, weather: style.weather, ground: style.ground.kind,
        c: { ink: style.palette.ink, metal: style.palette.metal, wood: style.palette.wood, straw: style.palette.straw, accent: style.palette.accent, shadow: style.palette.shadow, light: style.palette.light, paper: style.palette.paper, skin: style.palette.skin,
          ground: style.ground.colours[0], ground2: style.ground.colours[1], sky: style.backdrop.sky[0], sky2: style.backdrop.sky[1], coin: style.coin.colour, banner: style.banner.colour } })
      try { art.scene.code.run(SCENE_HOOK, [me], sceneRec.host, LIMITS.sceneSteps) } catch (err) { fail('scene', err instanceof ScriptError ? err.message : 'failed'); return null }
      const l = sceneRec.end(); l.side = 'scene'; l.pose = 'idle'; l.phase = 0
      return l
    },
  }
  return artist
}

// ---------------------------------------------------------------- the light art check
// Every unit that code draws (its own, or the kit's) is drawn in every pose at several phases. A unit
// whose code fails, or draws far outside its box, is named; the page then shows that unit as a token.
// checkUnit does one unit, so a page can spread the check over several frames.
export function checkUnit(artist, side, id) {
  const B = BOX, S = LIMITS.slack, src = artist.source(side, id), out = { source: src, lists: 0, maxOps: 0 }
  if (src === 'placeholder' || (src === 'picture' && !artist.kit)) return out
  let worst = null
  for (const pose of POSES) for (const phase of [0, 0.25, 0.5, 0.75]) for (const [hp, ch] of [[1, 0], [0.25, 1]]) {
    const l = artist.list(side, id, pose, phase, hp, ch)
    if (!l) return out
    out.lists++; out.maxOps = Math.max(out.maxOps, l.ops.length)
    const b = l.bounds, F = pose === 'dead' ? 30 : 0            // a falling figure may tip a little further out
    if (!l.ops.length) worst ??= `${pose}: draws nothing`
    else if (b[0] < B.l - S - F || b[1] < B.t - S - F || b[2] > B.r + S + F || b[3] > B.b + S + F) worst ??= `${pose}: draws outside its box (x ${b[0]}..${b[2]}, y ${b[1]}..${b[3]}; the box is x ${B.l}..${B.r}, y ${B.t}..${B.b})`
  }
  if (worst) artist.fail(`${side}s.${id}`, worst)
  return out
}
export const sceneEnvForCheck = (pack) => ({ W: 884, H: 462, HZ: 112, rows: pack.board.rows, cols: pack.board.cols, sx: (x) => 64 + x * 84, sy: (d) => 124 + d * 62, k: () => 1, seed: 7 })
// art may be null: then the artist's kit alone is checked against the rule pack.
export function checkArt(pack, art, now = () => Date.now(), artist = makeArtist(pack, art)) {
  const problems = art ? [...fitArt(art, pack)] : [], t0 = now()
  let lists = 0, maxOps = 0, coded = 0, kit = 0, pictures = 0, placeholders = 0
  for (const side of ['defender', 'attacker']) for (const id of Object.keys(pack[side + 's'])) {
    const r = checkUnit(artist, side, id), src = artist.source(side, id)          // (asked again: a unit that failed is a token now)
    lists += r.lists; maxOps = Math.max(maxOps, r.maxOps)
    if (src === 'code') coded++; else if (src === 'kit') kit++; else if (src === 'picture') pictures++; else placeholders++
  }
  if (art && art.scene) { const l = artist.scene(sceneEnvForCheck(pack)); if (l) { lists++; maxOps = Math.max(maxOps, l.ops.length) } }
  problems.push(...artist.errors)
  const ms = now() - t0
  if (ms > 5000) problems.push(`drawing took ${ms} ms; the budget is 5000 ms`)
  return { ok: problems.length === 0, problems, failed: [...artist.failed.keys()], coded, kit, pictures, placeholders, lists, maxOps, ms }
}
