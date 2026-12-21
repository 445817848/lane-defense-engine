import json, os
OUT='/local/pan/gamer/game/ideas/lane_defense_v2/'
def save(path, obj):
    json.dump(obj, open(OUT+path,'w'), indent=1, ensure_ascii=False); print(path, os.path.getsize(OUT+path))

# ============================================================ field: frost night
lantern = r'''// The lantern keeper: a cone of cloak under a pointed hood, with a lantern on a crook.
function draw(me) {
  let c = me.c
  let bob = wave(me.phase) * 1.5
  let lift = me.pose == 'attack' ? (1 - me.phase) * 12 : 0
  let duck = me.pose == 'hurt' ? 5 : 0
  if (me.pose == 'dead') { move(0, me.phase * 8) scale(1 + me.phase * 0.2, 1 - me.phase * 0.6) }
  shadow(23)
  let top = -58 + bob + duck
  // the crook and its lantern, behind the cloak
  stick([20, 2, 23, -86 - lift, 36, -90 - lift, 40, -82 - lift], c.wood, 3.4)
  outline(0)
  alpha(0.22 + 0.06 * wave(me.phase)) circle(40, -66 - lift, 24, '#ffd97a')
  alpha(0.4) circle(40, -66 - lift, 13, '#ffe9a0') alpha(1)
  outline(null)
  line([40, -82 - lift, 40, -76 - lift], c.ink, 1.6)
  rect(33, -76 - lift, 14, 18, '#ffe9a0', 3)
  poly([31, -76 - lift, 40, -84 - lift, 49, -76 - lift], c.metal)
  rect(32, -59 - lift, 16, 3.5, c.metal, 1)
  // the cloak: one wide cone
  blob([-25, 1, -22, -24 + duck, -9, top + 4, 7, top + 2, 21, -22 + duck, 27, 1, 0, 6], c.fill)
  outline(0)
  blob([6, -2, 8, top + 8, 19, -22 + duck, 23, -2, 14, 2], lite(c.fill, 0.3))
  blob([-22, -2, -19, -24 + duck, -9, top + 8, -6, -20, -8, 0], dark(c.fill, 0.3))
  outline(null)
  for (let x of [-20, -12, -4, 4, 12, 20]) { circle(x, 0 - abs(x) * 0.08, 5.2, c.paper) }
  // the face in its hood, and the hood's long point
  head(me, 3, top - 6, 12 * me.style.head, {hat: 'hood', fill: c.fill})
  blob([-8, top - 14, -22, top - 34, -30, top - 22, -24, top - 26, -12, top - 4], dark(c.fill, 0.22))
  outline(0) circle(-29, top - 21, 4, c.paper) outline(null)
  limb(9, -36 + duck, 21, -40 - lift * 0.5, 5.5, dark(c.fill, 0.16)) hand(21, -40 - lift * 0.5, c.skin)
}'''
icejaw = r'''// The snare: a ring of ice teeth in the snow. Flat until it is armed (me.charge = 1).
function draw(me) {
  let c = me.c
  let up = me.charge >= 1 ? 1 : 0.2 + me.charge * 0.35
  if (me.pose == 'dead') { alpha(1 - me.phase) }
  outline(1.6)
  ellipse(0, -3, 31, 11.5, mix(c.ground, '#7f93c4', 0.5))
  ellipse(0, -2, 24, 7.6, '#27325e')
  outline(0) ellipse(0, -1, 17, 4, '#141a3c') outline(1.4)
  for (let x of [-19, -12, -4, 4, 12, 19]) {
    let h = (17 - abs(x) * 0.4) * up
    poly([x - 3.6, -5, x + 0.6, -5 - h, x + 3.6, -5], '#bfeaff')
    line([x + 0.6, -6, x + 0.6, -5 - h * 0.7], '#ffffff', 1)
  }
  for (let x of [-15, -5, 5, 15]) {
    let h2 = (13 - abs(x) * 0.3) * up
    poly([x - 4, 2, x, 2 - h2, x + 4, 2], '#e6f8ff')
  }
  if (me.charge < 1) { arc(0, -3, 13, -90, -90 + 360 * me.charge, '#ffffff', 2.4) }
  outline(0) circle(-25, 0, 3, '#ffffff') circle(24, -6, 2.4, '#ffffff')
}'''
brazier = r'''// The powder keg as a fire bowl on three legs: the flames grow as the fuse (me.charge) burns down.
function flame(x, h, col) {
  blob([x - 7, -44, x - 5, -44 - h * 0.5, x, -44 - h, x + 5, -44 - h * 0.45, x + 7, -44], col)
}
function draw(me) {
  let c = me.c
  let f = me.charge
  let fl = wave(me.phase * 3)
  if (me.pose == 'dead') { alpha(1 - me.phase) }
  shadow(23)
  stick([-17, 0, -9, -30], dark(c.metal, 0.35), 3.6) stick([17, 0, 9, -30], dark(c.metal, 0.35), 3.6) stick([0, 2, 0, -26], dark(c.metal, 0.55), 3.6)
  outline(0) alpha(0.18 + f * 0.25) circle(0, -52, 30 + f * 16, '#ffb24a') alpha(1) outline(null)
  let big = 0.7 + f * 1.3
  flame(-10, (16 + fl * 3) * big, '#ff8a2a') flame(9, (19 - fl * 3) * big, '#ff8a2a') flame(0, (27 + fl * 4) * big, '#ffb02a')
  outline(0) flame(0, (14 + fl * 3) * big, '#fff2a0') outline(null)
  blob([-25, -45, -21, -27, 0, -21, 21, -27, 25, -45, 0, -40], mix(c.fill, '#3a3f5c', 0.55))
  outline(0) blob([8, -28, 12, -40, 22, -43, 19, -29], lite(c.metal, 0.2)) outline(null)
  ellipse(0, -45, 25, 5.5, '#ff7a2a')
  outline(0) ellipse(0, -45, 18, 3.2, '#ffd86a')
  for (let p of [[-12, -44], [-3, -47], [7, -44], [14, -46]]) { circle(p[0], p[1], 2.6, '#5a2a1a') }
}'''
scarf = r'''// The archer is the kit's figure, with a long scarf: drawing code may compose instead of starting over.
function draw(me) {
  let c = me.c
  let fl = wave(me.phase) * 4
  if (me.pose == 'dead') { move(0, me.phase * 8) scale(1 + me.phase * 0.2, 1 - me.phase * 0.6) }
  outline(1.6)
  blob([-4, -43, -20, -42 + fl, -36, -30 - fl, -33, -23 - fl, -20, -33 + fl, -4, -35], c.accent)
  outline(null)
  figure(me, {hat: 'hood'})
  outline(1.4) rect(-7, -45, 20, 6.5, c.accent, 3)
}'''
troll = r'''// The giant as a frost troll: a hunched mound of fur, a small horned head set low, a tree for a club.
function draw(me) {
  let c = me.c
  let w = me.pose == 'walk' ? wave(me.phase) : 0
  let sw = me.pose == 'attack' ? wave(me.phase) : w * 0.2
  let hit = me.pose == 'hurt' ? 3 : 0
  if (me.pose == 'dead') { move(me.phase * 8, 0) turn(me.phase * 70) }
  shadow(27)
  rect(-17 - w * 4, -17, 13, 17, c.legs, 4) rect(4 + w * 4, -17, 13, 17, c.legs, 4)
  limb(-12, -46, -23 - w * 5, -14, 9, dark(c.fill, 0.42)) hand(-23 - w * 5, -14, dark(c.skin, 0.2))
  blob([-25, -13, -33, -42, -20, -68 + hit, 4, -74 + hit, 24, -58, 27, -30, 16, -11, -6, -7], c.fill)
  outline(0)
  blob([4, -14, 7, -66 + hit, 21, -54, 22, -30, 13, -15], lite(c.fill, 0.28))
  for (let p of [[-31, -42], [-26, -56], [-15, -67], [-2, -72]]) { poly([p[0] + 3, p[1] - 3, p[0] - 8, p[1] - 2, p[0] + 1, p[1] + 8], dark(c.fill, 0.35)) }
  for (let x of [-16, -6, 4, 14]) { poly([x - 5, -10, x, -2, x + 5, -10], dark(c.fill, 0.2)) }
  outline(null)
  poly([13, -56, 6, -72, 19, -60], c.paper) poly([25, -58, 34, -70, 30, -53], c.paper)
  head(me, 21, -47 + hit, 10.5, {foe: true, hat: 'none', hair: '#e8eef8'})
  let ax = 31 + sw * 8
  let ay = -22 - sw * 16
  push() move(ax, ay) turn(24 + sw * 58) scale(1.25) tool(me, 'club', 0, 0, 0) pop()
  limb(14, -46, ax, ay, 10, dark(c.fill, 0.14)) hand(ax, ay, c.skin)
}'''
imp = r'''// The rabble as a snow imp: a round body lost under a tall bent hood, two lit eyes, a torch.
function draw(me) {
  let c = me.c
  let w = me.pose == 'walk' ? wave(me.phase) : 0
  let sw = me.pose == 'attack' ? wave(me.phase) : 0
  if (me.pose == 'dead') { move(me.phase * 8, 0) turn(me.phase * 75) }
  shadow(17)
  ellipse(-7 - w * 5, -3, 7.5, 4.2, c.legs) ellipse(7 + w * 5, -3, 7.5, 4.2, c.legs)
  blob([-18, -6, -20, -28, 0, -37, 20, -28, 18, -6, 0, -1], c.fill)
  outline(0) blob([6, -5, 9, -33, 18, -27, 16, -7], lite(c.fill, 0.28)) outline(null)
  blob([-19, -25, -15, -50, -29, -80 + w * 2, -3, -60, 15, -47, 21, -27, 0, -21], dark(c.fill, 0.22))
  outline(0) circle(-28, -79 + w * 2, 4.5, c.paper) outline(null)
  ellipse(7, -36, 10.5, 9.5, '#191b33')
  outline(0)
  if (me.pose == 'hurt') { line([1, -39, 6, -36, 1, -33], '#ffe27a', 1.8) line([14, -39, 10, -36, 14, -33], '#ffe27a', 1.8) }
  else { ellipse(3.5, -37, 2.4, 3, '#ffe27a') ellipse(11, -37, 2.2, 2.8, '#ffe27a') }
  outline(null)
  let ax = 23 + sw * 6
  let ay = -24 - sw * 11
  stick([ax - 1, ay + 9, ax + 4, ay - 17], c.wood, 3)
  blob([ax - 3, ay - 16, ax, ay - 30 - wave(me.phase * 2) * 3, ax + 5, ay - 38, ax + 9, ay - 26, ax + 11, ay - 15, ax + 4, ay - 12], '#ff9a2a')
  outline(0) blob([ax + 1, ay - 16, ax + 4, ay - 28, ax + 8, ay - 17, ax + 4, ay - 14], '#fff2a0') outline(null)
  limb(10, -24, ax, ay, 5, dark(c.fill, 0.1)) hand(ax, ay, c.skin)
}'''
frost_scene = r'''// Lamps along the far edge of the board, and a snowman by the road.
function lamp(x, y, k) {
  push() move(x, y) scale(k)
  stick([0, 0, 0, -48], '#2c3252', 3)
  outline(0) alpha(0.22) circle(0, -54, 30, '#ffd97a') alpha(0.45) circle(0, -54, 13, '#ffe9a0') alpha(1) outline(null)
  rect(-5, -60, 10, 13, '#ffe9a0', 2) poly([-8, -60, 0, -68, 8, -60], '#2c3252')
  outline(0) ellipse(0, -68, 7, 2.5, '#f4f8ff')
  pop()
}
function draw_scene(me) {
  for (let col of [1.5, 4.5, 7.5]) { let p = spot(col, -0.08) lamp(p[0], p[1], p[2] * 0.82) }
  let q = spot(me.cols + 1.45, me.rows - 0.25)
  push() move(q[0], q[1]) scale(q[2])
  outline(0) alpha(0.3) ellipse(2, 1, 20, 5, '#0c1230') alpha(1) outline(2)
  circle(0, -13, 15, '#eef4ff') circle(0, -36, 11, '#eef4ff') circle(0, -53, 8, '#eef4ff')
  stick([-10, -38, -26, -48], '#5a4634', 2) stick([10, -38, 25, -30], '#5a4634', 2)
  outline(1) poly([-1, -53, -13, -51, -1, -50], '#ff8a3a')
  outline(0) circle(-3, -56, 1.3, '#141a3c') circle(3, -56, 1.3, '#141a3c') circle(0, -38, 1.3, '#141a3c') circle(0, -31, 1.3, '#141a3c')
  outline(1.5) rect(-7, -64, 14, 5, '#2f5fb8', 1) rect(-5, -72, 10, 9, '#2f5fb8', 2)
  pop()
}'''
save('arts/field_frostnight.json', {
 "id": "field_frostnight", "name": "Frost night", "for": "field", "kit": "kit_storybook",
 "note": "The same field on a winter night: snow, a moon, heavy navy ink, big heads, ice-blue lights and ice gems for coin. Six units are drawn by their own code, the Shield is a picture.",
 "style": {
  "palette": {"ink": "#1d2547", "skin": "#f3dccb", "skin_foe": "#b7c3d9", "legs": "#4a4f6e", "legs_foe": "#343a5a", "metal": "#c9d6ea", "wood": "#7a6560", "straw": "#d9d2b0", "accent": "#8fe0f0",
   "shadow": "#141a44", "light": "#dff2ff", "paper": "#eaf2fc",
   "cloth": ["#d9a13a", "#3f78c2", "#2fa7a0", "#8b93a8", "#3a4460", "#5aa6b8", "#566078", "#a8523a", "#7a55c0"],
   "cloth_foe": ["#9a3848", "#b08a3a", "#c0683a", "#7a4a86", "#5a3044", "#6f86b4"],
   "hair": ["#e8eef8", "#2a2c44", "#8a5a3a", "#b8c2d8", "#5a607a"]},
  "outline": 3, "head": 1.16, "build": 0.94, "shading": "bold",
  "wash": {"colour": "#7f9fe8", "amount": 0.12},
  "ground": {"kind": "snow", "colours": ["#c9d8f0", "#eef4fd"]},
  "time": "night", "weather": "snow",
  "backdrop": {"kind": "village", "sky": ["#0f1a44", "#3a4f8a"], "far": "#2a3870", "foliage": "#3f6a66", "water": "#2a4a7a", "glow": "#dfeaff"},
  "coin": {"kind": "gem", "colour": "#6fd0f0", "mark": ""},
  "font": "sans",
  "banner": {"colour": "#2f5fb8", "text": "#eaf6ff"},
  "ui": {"bg": "#0f1730", "panel": "#3a5a8c", "card": "#e3ecf8", "accent": "#8fe0f0", "text": "#dfe8f8"},
  "effects": {"spark": "#dff6ff", "dust": "#eef4ff", "blast": "#ff8a3a", "number": "#eaf6ff"}
 },
 "defenders": {
  "farmer": {"code": lantern},
  "archer": {"code": scarf, "shot": {"shape": "line", "fill": "#dff6ff", "size": 2, "trail": "#8fe0f0"}},
  "quickbow": {"hat": "hood", "shot": {"shape": "shard", "fill": "#bfeaff", "size": 3, "trail": "#8fe0f0"}},
  "shield": {"image": {"src": "snow_wall.png", "w": 144, "h": 160, "cols": 3, "feet": [72, 142], "scale": 0.46, "frames": {"idle": [0, 1], "hurt": [1, 1], "dead": [2, 1]}}},
  "snare": {"code": icejaw},
  "pikeman": {"hat": "helmet"},
  "tar": {"hat": "hood", "shot": {"shape": "ball", "fill": "#20243c", "size": 5}},
  "keg": {"code": brazier},
  "crossbow": {"shot": {"shape": "star", "fill": "#d8c8ff", "size": 4, "trail": "#b89af0"}}
 },
 "attackers": {
  "raider": {"hat": "hood"},
  "rabble": {"code": imp},
  "runner": {"gear": "spear"},
  "armoured": {"gear": "axe"},
  "giant": {"code": troll}
 },
 "scene": {"code": frost_scene}
})

# ============================================================ ford
slinger = r'''// The slinger holds a sling: it hangs from the hand, and whirls overhead to throw.
function draw(me) {
  let c = me.c
  if (me.pose == 'dead') { move(0, me.phase * 8) scale(1 + me.phase * 0.2, 1 - me.phase * 0.6) }
  let hx = 17
  let hy = -40
  let ang = 180 + wave(me.phase) * 14
  let len = 23
  if (me.pose == 'attack') { hx = 13 hy = -58 ang = 90 + me.phase * 540 len = 20 }
  figure(me, {gear: 'none', hat: 'band', mark: '', hand: [hx, hy]})
  let px = hx + sin(ang) * len
  let py = hy - cos(ang) * len
  line([hx, hy, px - 2.5, py], c.paper, 1.5) line([hx, hy, px + 2.5, py], c.paper, 1.5)
  outline(1.4)
  ellipse(px, py, 5.5, 3.6, c.wood, ang + 90)
  if (me.pose != 'attack' || me.phase < 0.6) { circle(px, py, 3.3, '#d8d8d8') }
  // a pouch of stones at the belt
  blob([-12, -24, -15, -14, -6, -11, -3, -22], c.wood)
  outline(0) circle(-10, -23, 2, '#d8d8d8') circle(-6, -23.5, 2, '#bcbcbc')
}'''
trader = r'''// The trader carries a full grain sack over the back shoulder instead of a sheaf.
function draw(me) {
  let c = me.c
  if (me.pose == 'dead') { move(0, me.phase * 8) scale(1 + me.phase * 0.2, 1 - me.phase * 0.6) }
  let up = me.pose == 'attack' ? (1 - me.phase) * 6 : wave(me.phase) * 1
  blob([-6, -34 - up, -8, -54 - up, -22, -66 - up, -40, -58 - up, -42, -40 - up, -28, -30 - up], '#cdb27c')
  outline(0) blob([-12, -38 - up, -13, -54 - up, -22, -60 - up, -20, -40 - up], '#e6d2a2') outline(null)
  poly([-38, -60 - up, -48, -68 - up, -47, -55 - up], '#cdb27c')
  line([-39, -60 - up, -42, -53 - up], c.wood, 2.2)
  figure(me, {gear: 'none', hat: 'cap', mark: '', hand: [13, -40 - up * 0.5]})
  line([13, -40 - up * 0.5, -4, -47 - up], c.wood, 2)
  hand(13, -40 - up * 0.5, c.skin)
}'''
rider = r'''// The rider comes on a pony: the kit's figure, made smaller, sits on a horse drawn here.
function draw(me) {
  let c = me.c
  let w = me.pose == 'walk' ? wave(me.phase) : 0
  let nod = me.pose == 'attack' ? wave(me.phase) * 4 : w * 1.5
  let hc = '#7b5a3c'
  if (me.pose == 'dead') { move(me.phase * 8, 0) turn(me.phase * 70) }
  shadow(31)
  stick([-15 + w * 6, -24, -17 + w * 11, -1], dark(hc, 0.4), 5) stick([15 - w * 6, -24, 17 - w * 11, -1], dark(hc, 0.4), 5)
  blob([-30, -34, -40, -30, -42, -14, -36, -18, -30, -28], dark(hc, 0.5))
  push() move(-5, -27) scale(0.8) figure(me, {}) pop()
  blob([-29, -31, -25, -45, 0, -47, 18, -45, 25, -31, 15, -20, -19, -20], hc)
  outline(0) blob([-20, -42, 0, -45, 16, -43, 10, -37, -16, -37], lite(hc, 0.25)) outline(null)
  blob([13, -40, 22, -62 + nod, 33, -70 + nod, 45, -60 + nod, 44, -52 + nod, 33, -52 + nod, 25, -32], hc)
  poly([28, -67 + nod, 29, -77 + nod, 34, -68 + nod], hc)
  outline(0) circle(36, -62 + nod, 1.8, c.ink) blob([14, -42, 21, -62 + nod, 27, -66 + nod, 22, -52 + nod, 19, -38], dark(hc, 0.55)) outline(null)
  rect(-13, -48, 17, 9, c.fill, 3)
  stick([-19 - w * 6, -22, -21 - w * 11, -1], hc, 5.5) stick([19 + w * 6, -22, 22 + w * 11, -1], hc, 5.5)
  outline(0) for (let x of [-21 - w * 11, 22 + w * 11]) { ellipse(x, -1, 4.5, 2.6, c.ink) }
}'''
ford_scene = r'''// Stepping stones and reeds where the road meets the water side of the board.
function draw_scene(me) {
  for (let r of [0.2, 1.1, 2.3, 3.2, 4.4]) {
    let p = spot(me.cols + 1.25 + rand() * 0.3, r)
    push() move(p[0], p[1]) scale(p[2])
    outline(1.5) ellipse(0, 0, 13 + rand() * 6, 5, '#a9a294') outline(0) ellipse(2, -1.5, 8, 2, '#c9c2b4')
    pop()
  }
  for (let col of [0.4, 2.8, 5.6, 8.3]) {
    let q = spot(col, -0.12)
    push() move(q[0], q[1]) scale(q[2])
    for (let x of [-8, -3, 2, 7, 11]) { line([x, 0, x + rand() * 6 - 3, -18 - rand() * 12], '#6f8a3e', 2) }
    outline(1) ellipse(2, -26, 2.2, 6, '#6e4a2a') ellipse(-7, -22, 2, 5, '#6e4a2a')
    pop()
  }
}'''
save('arts/ford_crossing.json', {
 "id": "ford_crossing", "name": "River crossing", "for": "ford", "kit": "kit_storybook",
 "note": "The ford at dawn by the river: olive ink, earth underfoot, grain counted by the sack. The slinger has a sling, the trader a sack, the rider a pony, and the raiders carry different arms.",
 "style": {
  "palette": {"ink": "#2f2a1c", "skin": "#eec9a0", "skin_foe": "#c99a74", "legs": "#5f5238", "legs_foe": "#3f3a30", "metal": "#b4b8ae", "wood": "#8a6238", "straw": "#dcc27a", "accent": "#e0b040",
   "shadow": "#28301c", "light": "#ffe9c0", "paper": "#f4ead0"},
  "outline": 2.5, "head": 0.96, "build": 1.06, "shading": "two_tone",
  "ground": {"kind": "earth", "colours": ["#8a7c5a", "#94866a"]},
  "time": "dawn", "weather": "clear",
  "backdrop": {"kind": "river", "sky": ["#8fa9c8", "#f6d6c0"], "water": "#4a86a6", "glow": "#ffe2c0"},
  "coin": {"kind": "sack", "colour": "#c9a568", "mark": ""},
  "font": "slab",
  "banner": {"colour": "#7a4a2a", "text": "#fff0d0"},
  "ui": {"bg": "#262a1c", "panel": "#6a6a3a", "card": "#efe6c8", "accent": "#e0b040", "text": "#ece4c4"},
  "effects": {"spark": "#fff0c0", "dust": "#e6d8b8", "blast": "#ff8a3a", "number": "#ffffff"}
 },
 "defenders": {
  "trader": {"code": trader},
  "slinger": {"code": slinger, "shot": {"shape": "ball", "fill": "#d8d8d8", "size": 3}},
  "spearman": {"hat": "helmet"},
  "firepot": {"gear": "pot", "hat": "hood", "shot": {"shape": "ball", "fill": "#ff9a3a", "size": 6, "trail": "#ffd27a"}}
 },
 "attackers": {
  "rider": {"gear": "spear", "hat": "band", "code": rider},
  "bearer": {"gear": "sword", "hat": "helmet"},
  "brute": {"gear": "axe", "hat": "hood"}
 },
 "scene": {"code": ford_scene}
})

# ============================================================ harbour
merchant = r'''// The merchant weighs silver on a hand balance (no wheat on a quay). A coin jumps when one is paid out.
function draw(me) {
  let c = me.c
  if (me.pose == 'dead') { move(0, me.phase * 8) scale(1 + me.phase * 0.2, 1 - me.phase * 0.6) }
  let tip = wave(me.phase) * 7
  let hx = 20
  let hy = -50
  figure(me, {gear: 'none', hat: 'cap', mark: '', hand: [hx, hy]})
  // a long coat hem over the tunic
  outline(1.6)
  push() move(hx, hy + 3) turn(tip)
  stick([-15, 0, 15, 0], c.accent, 2.4)
  pop()
  let lx = hx - 15 * cos(tip)
  let ly = hy + 3 - 15 * sin(tip)
  let rx = hx + 15 * cos(tip)
  let ry = hy + 3 + 15 * sin(tip)
  for (let p of [[lx, ly], [rx, ry]]) {
    line([p[0], p[1], p[0] - 6, p[1] + 14], c.ink, 1) line([p[0], p[1], p[0] + 6, p[1] + 14], c.ink, 1)
    outline(1.4) blob([p[0] - 8, p[1] + 14, p[0], p[1] + 19, p[0] + 8, p[1] + 14], c.accent)
  }
  outline(0) ellipse(lx, ly + 13, 4, 1.6, c.coin) ellipse(lx + 1, ly + 11.5, 3.4, 1.4, lite(c.coin, 0.4))
  outline(null)
  hand(hx, hy, c.skin)
  if (me.pose == 'attack') { coin(34, -70 - (1 - me.phase) * 14, 7) }
}'''
ballista = r'''// The ballista is a machine, not a person: a great bow on a wheeled frame; the arms kick when it shoots.
function draw(me) {
  let c = me.c
  let kick = me.pose == 'attack' ? (1 - me.phase) : 0
  let draw_ = me.pose == 'attack' ? 0 : me.charge
  if (me.pose == 'dead') { alpha(1 - me.phase) move(0, me.phase * 6) }
  if (me.pose == 'hurt') { move(-2, 0) }
  shadow(27)
  let bx = 0 - kick * 5
  // the frame
  stick([bx - 26, -4, bx + 4, -30], dark(c.wood, 0.3), 4.5)
  stick([bx + 18, -4, bx + 2, -30], dark(c.wood, 0.3), 4.5)
  stick([bx - 26, -30, bx + 34, -40], c.wood, 6)
  // the bow, seen from the side: two arms, a string drawn back along the stock
  let pull = bx + 2 - draw_ * 20
  line([bx + 26, -64, pull, -37, bx + 26, -14], c.paper, 1.4)
  stick([bx + 26, -64, bx + 34, -52, bx + 34, -26, bx + 26, -14], c.fill, 4.5)
  outline(0) line([bx + 28, -60, bx + 33.5, -51, bx + 33.5, -40], lite(c.fill, 0.5), 1.4) outline(null)
  rect(bx + 26, -45, 10, 10, c.metal, 2)
  if (kick < 0.4) {
    stick([pull, -38, pull + 44, -45], c.wood, 2.4)
    outline(1.4) poly([pull + 52, -46.5, pull + 42, -49, pull + 43, -41], c.metal)
  }
  // winch and wheels
  outline(null)
  circle(bx - 22, -32, 6, c.metal) line([bx - 22, -32, bx - 22 + cos(draw_ * 360) * 9, -32 + sin(draw_ * 360) * 9], c.ink, 2)
  for (let x of [bx - 20, bx + 14]) { circle(x, -8, 9, c.wood) outline(0) circle(x, -8, 3, c.metal) line([x - 6, -8, x + 6, -8], dark(c.wood, 0.5), 1.4) line([x, -14, x, -2], dark(c.wood, 0.5), 1.4) outline(null) }
}'''
net = r'''// A weighted net spread on the planks; its corners lift when it is armed.
function draw(me) {
  let c = me.c
  let a = me.charge >= 1 ? 1 : 0.55
  if (me.pose == 'dead') { alpha(1 - me.phase) } else { alpha(a) }
  outline(1.5)
  ellipse(0, -3, 30, 11, mix(c.ground, c.ink, 0.35))
  outline(0)
  for (let x of [-20, -10, 0, 10, 20]) { line([x * 0.7, -13, x, 7], c.paper, 1.1) }
  for (let y of [-9, -5, -1, 3]) { arc(0, y - 26, 38, 60, 120, c.paper, 1.1) }
  outline(1.2)
  for (let p of [[-27, -3], [27, -3], [-14, 6], [14, 6], [0, -14]]) { circle(p[0], p[1], 3, c.metal) }
  if (me.charge < 1) { alpha(1) arc(0, -3, 12, -90, -90 + 360 * me.charge, '#ffffff', 2.4) }
}'''
captain = r'''// The captain: the kit's heavy figure with a cutlass, under a cocked hat with a plume, in a long coat.
function draw(me) {
  let c = me.c
  let w = me.pose == 'walk' ? wave(me.phase) : 0
  if (me.pose == 'dead') { move(me.phase * 8, 0) turn(me.phase * 70) }
  shadow(26)
  blob([-18, -40, -24, -10 + w * 2, -12, -4, -8, -34], dark(c.fill, 0.45))
  figure(me, {gear: 'sword', hat: 'none', plate: false})
  let hx = 9
  let hy = -60
  if (me.pose == 'hurt') { hx = 4 hy = -59 }
  blob([hx - 19, hy + 3, hx - 12, hy - 9, hx, hy - 13, hx + 14, hy - 9, hx + 22, hy + 2, hx + 2, hy - 3], '#22283a')
  outline(0) line([hx - 15, hy + 1, hx + 1, hy - 5, hx + 18, hy], c.accent, 1.8) outline(1.4)
  blob([hx - 8, hy - 9, hx - 20, hy - 26, hx - 30, hy - 16, hx - 20, hy - 14, hx - 12, hy - 5], '#e8e8f0')
  circle(hx + 3, hy - 6, 2.6, c.accent)
}'''
save('arts/harbour_silver.json', {
 "id": "harbour_silver", "name": "Silver quay", "for": "harbour", "kit": "kit_storybook",
 "note": "The harbour as a timber quay by the sea: plank ground, brass and navy, silver coins. The merchant weighs silver, the ballista is a machine, and the three kinds of boarder carry a boat pole, a cutlass and a captain's hat.",
 "style": {
  "palette": {"ink": "#22283a", "skin": "#f0cda4", "skin_foe": "#cfa07c", "legs": "#3f4a5c", "legs_foe": "#2c2c34", "metal": "#c3cbd6", "wood": "#8c6a48", "straw": "#d8c690", "accent": "#d9a441",
   "shadow": "#1a2440", "light": "#fff4d8", "paper": "#f2ecdc",
   "cloth": ["#8a3a5a", "#2f5f9a", "#5a7a6a", "#2a3a4a"],
   "cloth_foe": ["#b04434", "#3a3a48", "#7a2a3a"]},
  "outline": 2.2, "head": 1.04, "build": 1, "shading": "two_tone",
  "ground": {"kind": "planks", "colours": ["#9a7650", "#a6825a"]},
  "time": "day", "weather": "clear",
  "backdrop": {"kind": "quay", "sky": ["#6fa8d8", "#e4eef0"], "water": "#2f6f96", "glow": "#fff8e0"},
  "coin": {"kind": "coin", "colour": "#cdd4e0", "mark": ""},
  "font": "slab",
  "banner": {"colour": "#2f5f9a", "text": "#fff4d8"},
  "ui": {"bg": "#1a2634", "panel": "#4a6a8a", "card": "#ece6d4", "accent": "#d9a441", "text": "#e4e8ec"},
  "effects": {"spark": "#ffffff", "dust": "#e8e0cc", "blast": "#ff7a2a", "number": "#ffffff"}
 },
 "defenders": {
  "merchant": {"code": merchant},
  "marine": {"hat": "band", "gear": "crossbow"},
  "ballista": {"code": ballista, "shot": {"shape": "line", "fill": "#e8dcc0", "size": 5, "trail": "#ffffff"}},
  "net": {"code": net}
 },
 "attackers": {
  "deckhand": {"gear": "pole", "hat": "band"},
  "boarder": {"gear": "sword", "hat": "hood"},
  "captain": {"code": captain}
 }
})

# the storybook art pack is kept as a file; it only has to name its kit
sb = json.load(open(OUT+'arts/field_storybook.json'))
sb = {"id": sb["id"], "name": sb["name"], "for": sb["for"], "kit": "kit_storybook", **{k: v for k, v in sb.items() if k not in ("id", "name", "for", "kit")}}
sb["note"] = "The default style written out as a style sheet: warm brown ink, plum shadows, cream lights, a summer day by the village, gold coins. Every figure is drawn by kit_storybook."
save('arts/field_storybook.json', sb)
# ============================================================ kits: the figure art itself, as loadable code
HERE = os.path.dirname(os.path.abspath(__file__)) + '/'
save('arts/kit_storybook.json', {"kind": "kit", "id": "kit_storybook", "name": "Storybook people",
 "note": "Hand-drawn people with tools, hats and props. For art packs: figure(me, o), head(me, x, y, r, o), tool(me, kind, x, y, turn).",
 "code": open(HERE + 'kit_storybook.txt').read()})
save('arts/kit_critters.json', {"kind": "kit", "id": "kit_critters", "name": "Critters",
 "note": "A second body plan: birds, a snail, a burrow and a toad defend; bristle-boars attack. For art packs: figure(me, o).",
 "code": open(HERE + 'kit_critters.txt').read()})
save('arts/field_critters.json', {
 "id": "field_critters", "name": "Hedgerow critters", "for": "field", "kit": "kit_critters",
 "note": "The same rules drawn by another kit: every figure here comes from kit_critters, none from the storybook kit.",
 "style": {
  "palette": {"ink": "#33261c", "shadow": "#2a2238", "light": "#fff6cc", "wood": "#8a6238", "straw": "#e8c860", "metal": "#b4bcc8", "accent": "#e8b03a", "paper": "#f8f0d8",
              "cloth": ["#e8a23c", "#4f8fc8", "#9a7ad0", "#c9864a", "#6aa84a", "#d85a4a", "#58b0a8"], "cloth_foe": ["#8a6a52", "#6e5a6a", "#5f6a4a", "#7a4a3a"]},
  "outline": 2.2, "shading": "two_tone",
  "ground": {"kind": "grass", "colours": ["#6f9440", "#7aa04a"]},
  "backdrop": {"kind": "hills", "sky": ["#9cc8e0", "#e8ecc8"], "foliage": "#4f8a3a", "glow": "#fff8d0"},
  "coin": {"kind": "gem", "colour": "#e8b03a", "mark": ""},
  "font": "sans",
  "banner": {"colour": "#4f8a3a", "text": "#fff8dc"},
  "ui": {"bg": "#22301c", "panel": "#5a7a3a", "card": "#f4ecc8", "accent": "#e8b03a", "text": "#eef0d8"}
 },
 "defenders": {}, "attackers": {}
})
json.dump({"default_kit": "kit_storybook", "kits": ["kit_storybook", "kit_critters"], "arts": ["field_storybook", "field_frostnight", "field_critters", "ford_crossing", "harbour_silver", "lights_emberlow"]}, open(OUT+'arts/index.json','w'))   # lights_emberlow is built by build_lights.py


# ============================================================ art that must not get in
save('arts_extra/broken.json', {
 "id": "Broken Art", "name": "Broken", "for": "field", "colour": "red",
 "style": {"palette": {"ink": "brown", "glitter": "#ffffff"}, "outline": 40, "time": "midnight", "coin": {"kind": "banknote"}},
 "defenders": {"farmer": {"gear": "laser", "code": "function draw(me) { fetch('http://example.com') }"}, "archer": {"code": "function think(me) { circle(0, 0, 5, '#ffffff') }"}},
 "attackers": {"raider": {"image": {"src": "http://example.com/x.png", "w": 64, "h": 64, "frames": {}}}}
})
save('arts_extra/loop.json', {
 "id": "field_loop", "name": "Endless loop", "for": "field", "kit": "kit_storybook",
 "note": "Compiles, so the loader accepts it. The farmer's code never ends, the archer's draws far outside its box, the raider's breaks while walking: all three must become plain tokens while the game goes on.",
 "style": {"palette": {"ink": "#402010"}, "coin": {"kind": "sack", "colour": "#c9a568"}},
 "defenders": {
  "farmer": {"code": "function draw(me) {\n  let n = 0\n  while (true) { n = n + 1 }\n}"},
  "archer": {"code": "function draw(me) { circle(900, -900, 40, me.c.fill) }"},
  "pikeman": {"code": "function draw(me) { shadow(20) blob([-16, 0, -12, -50, 12, -50, 16, 0], me.c.fill) head(me, 2, -58, 13, {hat: 'helmet'}) }"}
 },
 "attackers": {"raider": {"code": "function draw(me) {\n  if (me.pose == 'walk') { circle(0, -30, 20, 'red') }\n  figure(me, {})\n}"}}
})
