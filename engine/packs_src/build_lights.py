# Builds packs/lights.json ("The Long Night of Lights") from the readable source below.
#   python3 packs_src/build_lights.py
# The unit code is in the unit language of script.js (see README, "Units with their own code").
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)) + '/'
OUT = HERE + '../packs/lights.json'

# ---------------------------------------------------------------- defenders' code
taper = r'''// A candle burns its own wax: a little life goes every few seconds, bitten or not.
function think(me) { harm(me, 4) }'''

flare = r'''// Burns fast, and the shorter it gets the harder it shoots. When it burns right out
// (not when it is bitten down) it goes with a flash that hurts everything near.
function think(me) {
  let power = 15 + 45 * (1 - me.hp / me.max)
  for (let f of foes_in(me.row)) {
    if (f.x > me.x - 0.2) { shoot(power, 'flame') break_out(me) return }
  }
  break_out(me)
}
function break_out(me) {
  if (me.hp <= 2.5) { me.mem.out = true }
  harm(me, 2.5)
}
function died(me) {
  if (me.mem.out != true) { return }
  for (let f of foes()) {
    let dx = f.x - me.x, dy = f.row - me.row
    if (sqrt(dx * dx + dy * dy) <= 1.5) { hurt(f, 80, 'spark') }
  }
  spark(me.row, me.x, 1.5) say('fwoosh')
}'''

pourer = r'''// Pours wax on the most burnt-down flame within one cell (lanterns and sparklers take none).
function is_flame(u) { return u.kind == 'taper' || u.kind == 'flare' || u.kind == 'beacon' }
function think(me) {
  let worst = null
  for (let u of units()) {
    if (is_flame(u) && u.hp < u.max && abs(u.row - me.row) <= 1 && abs(u.col - me.col) <= 1) {
      if (worst == null || u.hp / u.max < worst.hp / worst.max) { worst = u }
    }
  }
  if (worst != null) { heal(worst, min(12, worst.max - worst.hp)) say('wax') }
}'''

beacon = r'''// A bonfire: it eats its own wood every second. Its heat hurts every creature within
// 1.3 cells, and it singes whatever bites it.
function think(me) {
  harm(me, 3)
  for (let f of foes()) {
    let dx = f.x - me.x, dy = f.row - me.row
    if (sqrt(dx * dx + dy * dy) <= 1.3) { hurt(f, 10, 'flame') }
  }
}
function bitten(me, foe) { hurt(foe, 9, 'flame') spark(me.row, me.x + 0.4, 0.3) }'''

sparkler = r'''// Set down, it needs 4 s to catch. Then it waits for a crowd: it lights when two or more
// creatures are within 1.2 cells, or when its fuse (set by a neighbour) has run out.
// Whatever ends it, it goes off: sparks hurt all within 1.2 cells, and every sparkler next
// to it gets a short fuse, so sparklers side by side go off one after another.
function near(me) {
  let n = 0
  for (let f of foes()) {
    let dx = f.x - me.x, dy = f.row - me.row
    if (sqrt(dx * dx + dy * dy) <= 1.2) { n += 1 }
  }
  return n
}
function think(me) {
  if (me.mem.fuse != null && time() >= me.mem.fuse) { die() return }
  if (me.age >= 4 && near(me) >= 2) { die() }
}
function died(me) {
  for (let f of foes()) {
    let dx = f.x - me.x, dy = f.row - me.row
    if (sqrt(dx * dx + dy * dy) <= 1.2) { hurt(f, 40, 'spark') }
  }
  for (let u of units()) {
    if (u.kind == 'sparkler' && u.id != me.id && abs(u.row - me.row) <= 1 && abs(u.col - me.col) <= 1 && u.mem.fuse == null) {
      u.mem.fuse = time() + 0.35
    }
  }
  spark(me.row, me.x, 1.2)
}'''

lamplighter = r'''// Walks along its column to the lane where the Hush is nearest the town, then lights it up.
function think(me) {
  let best = null
  for (let f of foes()) {
    if (f.x > me.x - 0.2 && (best == null || f.x < best.x)) { best = f }
  }
  if (best == null) { return }
  if (best.row != me.row) {
    if (move(best.row, me.col)) { say('coming') return }
  }
  for (let f of foes_in(me.row)) {
    if (f.x > me.x - 0.2) { shoot(34, 'shot') return }
  }
}'''

# ---------------------------------------------------------------- attackers' code
gust = r'''// Blows at the first flame within 3 cells ahead in its lane, unless the first thing
// it meets there is a glass lantern: glass keeps the wind off everything behind it.
function is_flame(u) { return u.kind == 'taper' || u.kind == 'flare' || u.kind == 'beacon' }
function think(me) {
  let first = null, flame = null
  for (let u of units()) {
    if (u.row == me.row && u.x < me.x && me.x - u.x <= 3) {
      if (u.blocks && (first == null || u.x > first.x)) { first = u }
      if (is_flame(u) && (flame == null || u.x > flame.x)) { flame = u }
    }
  }
  if (flame == null) { return }
  if (first != null && first.kind == 'lantern') { return }
  harm(flame, 12) spark(flame.row, flame.x, 0.3) say('whoosh')
}'''

moth = r'''// Drawn to the fullest flame within 4 cells, whatever lane it is in: it flutters one
// lane nearer every second.
function is_flame(u) { return u.kind == 'taper' || u.kind == 'flare' || u.kind == 'beacon' }
function think(me) {
  let best = null
  for (let u of units()) {
    let dx = u.x - me.x, dy = u.row - me.row
    if (is_flame(u) && u.x < me.x && sqrt(dx * dx + dy * dy) <= 4 && (best == null || u.hp > best.hp)) { best = u }
  }
  if (best == null || best.row == me.row) { return }
  lure(me, me.row + (best.row > me.row ? 1 : -1))
}'''

soot = r'''// When it bursts, soot falls on every light within 1.5 cells. Burst it far out.
function died(me) {
  for (let u of units()) {
    let dx = u.x - me.x, dy = u.row - me.row
    if (sqrt(dx * dx + dy * dy) <= 1.5) { harm(u, 30) }
  }
  spark(me.row, me.x, 1.5) say('puff')
}'''

FLAME_SHOT = {"fill": "#ffb84a", "size": 4, "shape": "ball"}

pack = {
 "id": "lights",
 "name": "The Long Night of Lights",
 "story": "On the longest night the hill town of Emberlow must keep its lights burning until sunrise. "
          "The Hush (draughts, damp and dusk-moths) creeps up the lane to put them out. Every light burns its own wax away: "
          "choose which flames to feed, which to let blaze out, and where the brightest one stands.",
 "currency": "Wax",
 "start": 150,
 "trickle": {"amount": 25, "every": 10},
 "board": {"rows": 5, "cols": 9},
 "ground": ["#4a3a4e", "#54425a"],
 "scene": {"sky": ["#1c1a3c", "#6a4a6a"], "backdrop": "hills"},
 "music": {"seed": 1221, "tempo": 84, "root": 50, "scale": "minor"},
 "defenders": {
  "chandler": {"name": "Chandler", "cost": 50, "hp": 60, "note": "makes 25 wax every 12 s; does not burn",
   "look": {"fill": "#d9a13a", "mark": "C", "gear": "pot", "hat": "cap"},
   "abilities": [{"type": "produce", "amount": 25, "every": 12}]},
  "taper": {"name": "Taper", "cost": 100, "hp": 120, "note": "candle: shoots flame; burns down in 150 s",
   "look": {"fill": "#f4e6c0", "mark": "T", "gear": "none", "hat": "none"},
   "abilities": [{"type": "shoot", "dmg": 20, "reload": 1.4, "damage": "flame", "shot": FLAME_SHOT}],
   "think": 5, "code": taper},
  "flare": {"name": "Flare", "cost": 75, "hp": 100, "note": "burns fast; the shorter, the harder it hits",
   "look": {"fill": "#f08a5a", "mark": "F", "gear": "none", "hat": "none"},
   "think": 1.3, "code": flare},
  "pourer": {"name": "Wax pourer", "cost": 100, "hp": 60, "note": "feeds the most burnt flame next to her",
   "look": {"fill": "#5aa6a0", "mark": "W", "gear": "ladle", "hat": "band"},
   "think": 3, "code": pourer},
  "lantern": {"name": "Glass lantern", "cost": 50, "hp": 450, "note": "wall; keeps gusts off the flames behind",
   "look": {"fill": "#8fb8c8", "mark": "G", "shape": "square", "gear": "none", "hat": "none"},
   "abilities": []},
  "beacon": {"name": "Beacon", "cost": 125, "hp": 600, "note": "bonfire: heat hurts all near; draws moths; burns out",
   "look": {"fill": "#e8683a", "mark": "B", "shape": "barrel", "gear": "none", "hat": "none"},
   "think": 1, "code": beacon},
  "sparkler": {"name": "Sparkler", "cost": 25, "hp": 30, "blocks": False, "note": "waits for a crowd, then sparks; lights neighbours",
   "look": {"fill": "#ffe9a0", "mark": "*", "gear": "none", "hat": "none"},
   "think": 0.3, "code": sparkler},
  "lamplighter": {"name": "Lamplighter", "cost": 150, "hp": 70, "note": "walks to the lane in most danger and shoots",
   "look": {"fill": "#7a6ac0", "mark": "L", "gear": "staff", "hat": "hood"},
   "think": 2, "code": lamplighter},
  "ember": {"name": "Ember pot", "cost": 25, "hp": 1, "note": "one use; hot 6 s after it is set down",
   "look": {"fill": "#5a3a3a", "mark": "", "gear": "none", "hat": "none"},
   "abilities": [{"type": "trap", "dmg": 150, "arm": 6, "damage": "flame"}]},
 },
 "attackers": {
  "hush": {"name": "Hush", "hp": 100, "speed": 0.25, "bite": 20,
   "look": {"fill": "#8a86a8", "r": 22, "gear": "none", "hat": "none"}},
  "scurry": {"name": "Scurry", "hp": 55, "speed": 0.5, "bite": 12,
   "look": {"fill": "#a8a0c0", "r": 16, "gear": "none", "hat": "none"}},
  "gust": {"name": "Gust", "hp": 90, "speed": 0.3, "bite": 10,
   "look": {"fill": "#9ab0c8", "r": 21, "gear": "none", "hat": "none"},
   "think": 2, "code": gust},
  "moth": {"name": "Dusk-moth", "hp": 70, "speed": 0.38, "bite": 18, "resist": {"flame": 1.5},
   "look": {"fill": "#a890b8", "r": 19, "gear": "none", "hat": "none"},
   "think": 1, "code": moth},
  "damp": {"name": "Damp", "hp": 320, "speed": 0.2, "bite": 30, "resist": {"flame": 0.5},
   "look": {"fill": "#5a6a8a", "r": 28, "gear": "none", "hat": "none"}},
  "pinch": {"name": "Pinch", "hp": 45, "speed": 0.45, "bite": 12, "leap": True,
   "look": {"fill": "#b8a8d0", "r": 13, "gear": "none", "hat": "none"}},
  "soot": {"name": "Soot cloud", "hp": 130, "speed": 0.22, "bite": 20,
   "look": {"fill": "#3a3444", "r": 25, "gear": "none", "hat": "none"},
   "code": soot},
 },
 "waves": {
  "phases": [
   {"from": 25, "to": 70, "every": 11, "mix": {"hush": 1}},
   {"from": 70, "to": 110, "every": 5, "mix": {"hush": 50, "scurry": 22, "gust": 16, "pinch": 12}},
   {"from": 122, "to": 175, "every": 3.2, "mix": {"hush": 34, "scurry": 12, "gust": 14, "moth": 18, "pinch": 8, "soot": 8, "damp": 12}},
   {"from": 190, "to": 235, "every": 2.6, "mix": {"hush": 28, "scurry": 10, "gust": 12, "moth": 20, "pinch": 8, "soot": 10, "damp": 24}},
  ],
  "surges": [
   {"at": 110, "count": 12, "gap": 0.8, "mix": {"hush": 50, "scurry": 25, "gust": 15, "pinch": 10}},
   {"at": 178, "count": 18, "gap": 0.7, "mix": {"hush": 38, "moth": 26, "gust": 12, "soot": 12, "damp": 24}},
  ],
  "last": {"at": 240, "count": 28, "gap": 0.6, "mix": {"hush": 32, "moth": 22, "scurry": 10, "gust": 10, "soot": 12, "damp": 28}},
 },
}

json.dump(pack, open(OUT, 'w'), indent=1, ensure_ascii=False)
print('packs/lights.json', os.path.getsize(OUT))
