// A skin: one rule pack as it is drawn right now. The page and the concept sheet both draw every
// figure through a skin and never ask what is behind it. A unit is drawn by the first of these:
//   a picture sheet named by the art pack           (source 'picture')
//   the unit's own drawing code in the art pack     (source 'code')
//   the kit's default draw                          (source 'kit')
//   the plain token of art.js                       (source 'placeholder')
// All drawing code is recorded into display lists (artpack.js) and replayed by art.js; this file adds
// what every figure gets whatever drew it: the shake and flash of a hit, the pop of being placed,
// the fade of a fall. A unit whose code or picture fails is a token from then on, named in skin.errors.
import * as art from './art.js'
import { resolveStyle, dress, makeArtist, checkArt, checkUnit, sceneEnvForCheck } from './artpack.js'

const frac = (x) => ((x % 1) + 1) % 1
export const IDLE_LOOP = 3.2              // seconds for one turn of the idle pose
// what a live defender is doing, as a pose. v is the page's view of it (kick, pull, hurt, glad...)
export function poseOfDefender(v, u) {
  const charge = v.fuse !== undefined ? v.fuse : v.armed !== undefined ? (v.armed ? 1 : v.arming || 0) : v.pull === 0.3 ? 1 : v.pull || 0
  if (v.hurt > 0.15) return { pose: 'hurt', phase: Math.min(1, 1 - v.hurt), charge }
  if (v.kick > 0.05) return { pose: 'attack', phase: Math.min(1, 1 - v.kick), charge }
  if (v.glad > 0.1) return { pose: 'glad', phase: Math.min(1, 1 - v.glad), charge }
  return { pose: 'idle', phase: frac((v.t || 0) / IDLE_LOOP + (u ? u.id * 0.37 : 0)), charge }
}
export function poseOfAttacker(v, f) {
  if (v.hit) return { pose: 'hurt', phase: frac((v.walk || 0) / 6.2832), charge: 0 }      // a hit attacker keeps its stride: the phase is the walk's
  if (v.bite) return { pose: 'attack', phase: frac(((v.t || 0) * 10 + (f ? f.id : 0)) / 6.2832), charge: 0 }
  if (v.walk == null) return { pose: 'idle', phase: frac((v.t || 0) / IDLE_LOOP), charge: 0 }
  return { pose: 'walk', phase: frac(v.walk / 6.2832), charge: 0 }
}

// kit: the kit that draws units when there is no art pack (an art pack brings its own: artPack.kit)
export function makeSkin(pack, artPack = null, base = 'arts/', kit = null) {
  kit = artPack ? artPack.kit : kit
  const style = resolveStyle(pack, artPack), units = dress(pack, artPack, style), artist = makeArtist(pack, artPack, style, units, kit)
  const pics = new Map()                  // 'defenders.id' -> a loaded picture
  const D = units.defenders, A = units.attackers
  const pic = (side, id) => { const im = artist.image(side, id); return im && pics.get(`${side}s.${id}`) ? [pics.get(`${side}s.${id}`), im] : null }
  const skin = {
    pack, art: artPack, kit, id: artPack ? artPack.id : '', name: artPack ? artPack.name : kit ? kit.name : 'Tokens', style, D, A, artist, errors: artist.errors,
    use() { art.setStyle(style) },
    // draws every unit once in every pose; the ones that fail become tokens and are listed
    check() { return checkArt(pack, artPack, () => performance.now(), artist) },
    // the same check a unit at a time, between frames, so putting a look on never holds the page
    checkSlowly(done = () => {}, later = (f) => setTimeout(f, 0)) {
      const todo = []
      for (const side of ['defender', 'attacker']) for (const id of Object.keys(pack[side + 's'])) todo.push([side, id])
      const n0 = artist.errors.length
      const step = () => {
        const t0 = Date.now()
        while (todo.length && Date.now() - t0 < 6) { const [side, id] = todo.shift(); checkUnit(artist, side, id) }
        if (todo.length) later(step); else done(artist.errors.length > n0)
      }
      if (artPack && artPack.scene) artist.scene(sceneEnvForCheck(pack))
      later(step)
    },
    // who draws a unit: 'picture', 'code', 'kit' or 'placeholder'
    source: (side, id) => artist.source(side, id),
    // true when the art pack itself draws this unit (own code or a picture)
    coded: (side, id) => { const s = artist.source(side, id); return s === 'code' || s === 'picture' },
    // pictures load in the background; until one is there its unit is drawn by the kit (or as a token)
    loadImages(onChange = () => {}) {
      const jobs = []
      if (!artPack) return Promise.resolve()
      for (const side of ['defender', 'attacker']) for (const [id, e] of Object.entries(artPack[side + 's'])) {
        if (!e.image || !Object.hasOwn(pack[side + 's'], id)) continue
        const key = `${side}s.${id}`, im = e.image
        jobs.push(new Promise((done) => {
          const el = new Image()
          el.onload = () => {
            const last = Math.max(...Object.values(im.frames).map(([a, n]) => a + n - 1))
            if (el.naturalWidth > 4096 || el.naturalHeight > 4096) artist.fail(key, 'image: the picture is larger than 4096 px')
            else if (im.cols * im.w > el.naturalWidth || (Math.floor(last / im.cols) + 1) * im.h > el.naturalHeight) artist.fail(key, `image: frame ${last} lies outside the picture (${el.naturalWidth}x${el.naturalHeight} px)`)
            else { pics.set(key, el); onChange() }
            done()
          }
          el.onerror = () => { artist.fail(key, 'image: the picture could not be read'); done() }
          el.src = im.src.startsWith('data:') ? im.src : base + im.src
        }))
      }
      return Promise.all(jobs)
    },
    // a defender at the origin (feet at 0,0). u = the live unit or null; v = the page's view; pp = a pose to force
    defender(kind, u, v, pp) {
      const d = D[kind], p = pic('defender', kind), g = art.ctx(), pop = v.pop ?? 1
      pp ??= poseOfDefender(v, u)
      g.save()
      if (pop < 1) { const e = 1 + Math.sin(pop * Math.PI) * 0.22 - (1 - pop) * 0.5; g.scale(2 - e, e) }      // it lands with a squash
      if (v.hurt > 0) g.translate(Math.sin((v.t || 0) * 60) * 2.2 * v.hurt, 0)                              // a hit shakes it
      if (p) { if (v.tint) g.globalAlpha *= 0.8; art.sprite(p[0], p[1], pp.pose, pp.phase) }
      else {
        const fr = artist.frame('defender', kind, pp.pose, pp.phase, v.hpFrac ?? 1, pp.charge)
        if (fr) art.replay(fr.a, { to: fr.b, f: fr.f, flash: v.hurt > 0.6 ? 0.55 : 0, tint: v.tint || null })
        else { if (pp.pose === 'dead') g.scale(1 + pp.phase * 0.25, 1 - pp.phase * 0.7); art.token('defender', d, v.tint) }
      }
      g.restore()
    },
    // an attacker at the origin, drawn facing left at its own size
    attacker(kind, f, v, pp) {
      const a = A[kind], p = pic('attacker', kind), g = art.ctx(), k = a.look.r / 22
      pp ??= poseOfAttacker(v, f)
      if (v.slow) art.tar(a.look.r)
      g.save()
      if (p) { g.scale(k, k); art.sprite(p[0], p[1], pp.pose, pp.phase) }
      else {
        const fr = artist.frame('attacker', kind, pp.pose, pp.phase, 1, 0)
        if (fr) { g.scale(-k, k); art.replay(fr.a, { to: fr.b, f: fr.f, flash: v.hit ? 0.8 : 0 }) }
        else { if (pp.pose === 'dead') { g.translate(pp.phase * 10, 0); g.rotate(pp.phase * 1.15) } g.scale(k, k); art.token('attacker', a) }
      }
      g.restore()
    },
    // a figure in a named pose (the concept sheet, portraits): phase 0..1
    pose(side, kind, pose, phase = 0, charge = 0) {
      if (pose === 'dead') return side === 'defender' ? skin.defenderGone(kind, phase) : skin.attackerDown(kind, { id: 0 }, phase, 1)
      if (side === 'defender') skin.defender(kind, null, { t: 0, hurt: pose === 'hurt' ? Math.max(0.2, 1 - phase) : 0 }, { pose, phase, charge })
      else skin.attacker(kind, { id: 0 }, { t: 0, hit: pose === 'hurt' }, { pose, phase, charge })
    },
    // a beaten attacker falling, a = 0..1 through the fall
    attackerDown(kind, f, a, walk) {
      const g = art.ctx(), a0 = g.globalAlpha
      g.save(); g.globalAlpha = a0 * (1 - a * a)
      skin.attacker(kind, f, { t: 0, walk, hit: a < 0.3 }, { pose: 'dead', phase: Math.min(1, a), charge: 0 })
      g.restore(); g.globalAlpha = a0
    },
    // a defender that is gone, a = 0..1
    defenderGone(kind, a) {
      const g = art.ctx(), a0 = g.globalAlpha
      g.save(); g.globalAlpha = a0 * (1 - a) * 0.8
      skin.defender(kind, null, { t: 0, hurt: 0.5 }, { pose: 'dead', phase: Math.min(1, a), charge: 0 })
      g.restore(); g.globalAlpha = a0
    },
    // the scene's own decoration, drawn once over the painted land
    decorate(env) { const l = artist.scene(env); if (l) art.replay(l, {}) },
  }
  return skin
}
