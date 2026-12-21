# Builds arts/lights_emberlow.json (the look of "The Long Night of Lights") from the readable
# drawing code below, and adds it to arts/index.json.
#   python3 arts_src/build_lights.py
# Drawing code is in the unit language (README, "Drawing code"). A unit's code stands alone, so the
# two shared helpers (a flame, a face) are pasted in front of every unit that uses them.
# What the code may read of the unit: me.hp (steps of 0.1), me.charge, me.pose, me.phase. The
# candles are drawn from me.hp, so a player sees how much wax each one has left.
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)) + '/'
ARTS = HERE + '../arts/'

FLAME = r'''// a flame standing on (x, y): h tall, w half as wide, its tip leaning by `lean`
function flame(x, y, h, w, lean, col) {
  outline(0)
  alpha(0.13) circle(x, y - h * 0.5, h * 0.9 + 4, '#ffb84a')
  alpha(0.24) circle(x, y - h * 0.5, h * 0.55 + 2, '#ffd98a')
  alpha(1) outline(null)
  blob([x - w, y - h * 0.2, x - w * 0.6, y - h * 0.6, x + lean, y - h, x + w * 0.65, y - h * 0.55, x + w, y - h * 0.2, x, y + 1.5], col)
  outline(0)
  blob([x - w * 0.5, y - h * 0.14, x - w * 0.25, y - h * 0.42, x + lean * 0.5, y - h * 0.64, x + w * 0.4, y - h * 0.36, x + w * 0.5, y - h * 0.13, x, y + 0.5], '#fff6c4')
  outline(null)
}
'''
FACE = r'''// a small face: two eyes, cheeks and a mouth; s = its size; mood: 'grin', 'o', 'sleep' or anything else
function face(c, x, y, s, pose, mood) {
  outline(0)
  alpha(0.45) circle(x - 7.5 * s, y + 3.5 * s, 2.7 * s, '#f0806a') circle(x + 8.5 * s, y + 3.5 * s, 2.7 * s, '#f0806a') alpha(1)
  if (pose == 'hurt') {
    line([x - 6 * s, y - 2.2 * s, x - 2.5 * s, y, x - 6 * s, y + 2.2 * s], c.ink, 1.8 * s)
    line([x + 7 * s, y - 2.2 * s, x + 3.5 * s, y, x + 7 * s, y + 2.2 * s], c.ink, 1.8 * s)
    ellipse(x + 0.5 * s, y + 5.5 * s, 2.2 * s, 2.8 * s, c.ink)
  } else if (mood == 'sleep') {
    arc(x - 4 * s, y - 1 * s, 2.4 * s, 20, 160, c.ink, 1.6 * s) arc(x + 5 * s, y - 1 * s, 2.4 * s, 20, 160, c.ink, 1.6 * s)
    line([x - 1.5 * s, y + 5 * s, x + 2.5 * s, y + 5 * s], c.ink, 1.5 * s)
  } else {
    ellipse(x - 4 * s, y, 2 * s, 2.8 * s, c.ink) ellipse(x + 5 * s, y, 2 * s, 2.8 * s, c.ink)
    circle(x - 3.4 * s, y - 1 * s, 0.8 * s, '#ffffff') circle(x + 5.6 * s, y - 1 * s, 0.8 * s, '#ffffff')
    if (mood == 'grin') { arc(x + 0.5 * s, y + 3 * s, 3.6 * s, 10, 170, c.ink, 1.7 * s) }
    else if (mood == 'o') { ellipse(x + 0.5 * s, y + 5.2 * s, 1.9 * s, 2.3 * s, c.ink) }
    else { arc(x + 0.5 * s, y + 3.5 * s, 2.5 * s, 20, 160, c.ink, 1.5 * s) }
  }
  outline(null)
}
'''

# ---------------------------------------------------------------- defenders
taper = FLAME + FACE + r'''// The Taper: a tall thin candle on a brass saucer. Its height is its life (me.hp): it is
// drawn shorter, with a wider pool of wax, at every tenth it has burnt.
function draw(me) {
  let c = me.c, hp = me.hp
  let H = 14 + 46 * hp
  let kick = me.pose == 'attack' ? 1 - me.phase : 0
  let duck = me.pose == 'hurt' ? 3 : 0
  if (me.pose == 'dead') { scale(1 + me.phase * 0.5, 1 - me.phase * 0.75) }
  shadow(20)
  let T = -H - 3 + duck
  arc(-21, -6, 5, 0, 360, c.ink, 5.5) arc(-21, -6, 5, 0, 360, c.accent, 2.6)
  ellipse(0, -2, 21, 6.5, c.accent)
  outline(0) ellipse(0, -3, 16, 4.2, dark(c.accent, 0.28))
  ellipse(1, -3.6, 10.5 + 5 * (1 - hp), 2.8 + 1.2 * (1 - hp), lite(c.fill, 0.25))
  outline(null)
  rect(-10, T, 20, -3 - T, c.fill, 5)
  outline(0)
  rect(3.5, T + 4, 4.5, -9 - T, dark(c.fill, 0.2), 2)
  rect(-7.5, T + 5, 2.6, -12 - T, lite(c.fill, 0.6), 1.3)
  outline(null)
  blob([-11.5, T, -11.5, T + 7, -7.5, T + 10, -4, T + 4, 0.5, T + 6, 4, T + 12, 7.5, T + 5, 11.5, T + 7, 11.5, T, 0, T - 3], lite(c.fill, 0.4))
  let s = 0.72 + 0.28 * hp
  let fy = T + 13 + 9 * hp
  circle(-12.5, fy + 8 * s, 3.2, c.fill) circle(12.5, fy + 7 * s - kick * 5, 3.2, c.fill)
  face(c, 0, fy, s, me.pose, kick > 0.2 || hp < 0.2 ? 'o' : 'smile')     // nearly out: it looks worried
  line([0.5, T - 1, 1.5, T - 6], c.ink, 2)
  let h = (12 + 8 * hp) * (1 + 0.07 * wave(me.phase * 3)) + kick * 7
  flame(1.5, T - 5, h, 5 + 2.2 * hp + kick * 2, wave(me.phase * 2) * 2.4 + kick * 7, '#ffb030')
}'''

flare = FLAME + FACE + r'''// The Flare: a squat striped candle. As it burns down (me.hp) the body sinks and the flame
// grows: at the end it is nearly all flame.
function draw(me) {
  let c = me.c, hp = me.hp, hot = 1 - hp
  let H = 13 + 33 * hp
  let kick = me.pose == 'attack' ? 1 - me.phase : 0
  let duck = me.pose == 'hurt' ? 3 : 0
  if (me.pose == 'dead') { scale(1 + me.phase * 0.6, 1 - me.phase * 0.75) }
  shadow(24)
  let T = -H - 2 + duck
  ellipse(0, -2, 24, 6, '#3a3048')
  outline(0) ellipse(1, -3.2, 17 + 5 * hot, 3.4 + hot, lite(c.fill, 0.3)) outline(null)
  rect(-17, T, 34, -2 - T, c.fill, 7)
  push() clip(['R', -17, T, 34, -2 - T, 7])
  outline(0)
  rect(-18, T + 5 + 6 * hp, 36, 4, '#ffe9c0', 0) rect(-18, -11, 36, 4, '#ffe9c0', 0)
  rect(7, T, 10, -2 - T, dark(c.fill, 0.2), 0)
  pop()
  outline(null)
  blob([-18.5, T, -18.5, T + 6, -13, T + 9, -8, T + 4, -2, T + 6, 3, T + 11, 8, T + 5, 13, T + 8, 18.5, T + 5, 18.5, T, 0, T - 3.5], lite(c.fill, 0.42))
  let s = 0.8 + 0.3 * hp
  let fy = T + 12 + 6 * hp
  outline(0)
  line([-8 * s, fy - 6.5 * s, -2 * s, fy - 4.5 * s], c.ink, 1.9) line([9 * s, fy - 6.5 * s, 3 * s, fy - 4.5 * s], c.ink, 1.9)
  outline(null)
  face(c, 0, fy, s, me.pose, 'grin')
  line([0, T - 1, 1, T - 6], c.ink, 2.4)
  let h = (16 + 30 * hot) * (1 + 0.08 * wave(me.phase * 3)) + kick * 10
  let w = 7 + 9 * hot + kick * 2
  let lean = wave(me.phase * 2) * 3 + kick * 9
  flame(1, T - 5, h, w, lean, mix('#ff8a2a', '#ffc23a', hot))
  outline(0)
  for (let i of [0, 1, 2]) {
    let a = me.phase * 360 + i * 120
    circle(1 + cos(a) * (w + 4 + 5 * hot), T - 8 - h * 0.5 + sin(a) * h * 0.4, 1 + 1.6 * hot, '#fff0a0')
  }
  outline(null)
}'''

lantern = FLAME + FACE + r'''// The Glass lantern: a wall. A square lamp of glass in an iron frame with a quiet flame inside.
// It does not burn down; bites crack its glass and dim it (me.hp).
function draw(me) {
  let c = me.c, hp = me.hp
  let duck = me.pose == 'hurt' ? 2.5 : 0
  if (me.pose == 'dead') { scale(1 + me.phase * 0.3, 1 - me.phase * 0.7) }
  shadow(27)
  scale(0.88, 0.8)
  let iron = '#3e3656'
  let glass = mix('#ffe6a8', c.fill, 0.3 + 0.4 * (1 - hp))
  rect(-26, -8, 52, 9, iron, 3)
  outline(0) alpha(0.1 + 0.1 * hp) circle(0, -36 + duck, 46, '#ffd27a') alpha(1) outline(null)
  rect(-22, -64 + duck, 44, 57 - duck, glass, 3)
  outline(0)
  alpha(0.55 * hp + 0.1) circle(0, -30 + duck, 18, '#fff3c0') alpha(1)
  rect(-17, -60 + duck, 5, 46 - duck, lite(glass, 0.5), 2)
  outline(null)
  flame(0, -12, 15 + 5 * hp + wave(me.phase * 3), 5, wave(me.phase * 2) * 1.5, '#ffb030')
  face(c, 0, -46 + duck, 1.05, me.pose, hp < 0.35 ? 'o' : 'smile')
  if (hp < 0.75) { line([-21, -40 + duck, -12, -33 + duck, -15, -24, -8, -18], iron, 1.5) }
  if (hp < 0.5) { line([21, -52 + duck, 12, -42 + duck, 16, -34, 9, -27], iron, 1.5) line([12, -42 + duck, 6, -44 + duck], iron, 1.3) }
  if (hp < 0.25) { line([-4, -64 + duck, -8, -56 + duck, -2, -52 + duck], iron, 1.5) line([-15, -24, -19, -14], iron, 1.4) line([9, -27, 14, -16, 10, -10], iron, 1.4) }
  rect(-25, -66 + duck, 6, 60 - duck, iron, 2) rect(19, -66 + duck, 6, 60 - duck, iron, 2)
  poly([-30, -63 + duck, -15, -80 + duck, 15, -80 + duck, 30, -63 + duck], iron)
  outline(0) poly([-9, -66 + duck, -3, -77 + duck, 12, -77 + duck, 22, -66 + duck], lite(iron, 0.22)) outline(null)
  rect(-7, -87 + duck, 14, 8, iron, 2)
  arc(0, -91 + duck, 5, 180, 360, c.ink, 5.6) arc(0, -91 + duck, 5, 180, 360, c.accent, 2.6)
}'''

beacon = r'''// The Beacon: a bonfire in an iron basket. The fire is its life (me.hp): tall and wide when
// fresh, a few low tongues over embers at the end. It pulses each time it burns.
function tongue(x, y, h, w, lean, col) {
  blob([x - w, y - h * 0.18, x - w * 0.62, y - h * 0.58, x + lean, y - h, x + w * 0.66, y - h * 0.52, x + w, y - h * 0.18, x, y + 2], col)
}
function draw(me) {
  let c = me.c, hp = me.hp
  let kick = me.pose == 'attack' ? 1 - me.phase : 0
  let big = (0.3 + 0.7 * hp) * (1 + kick * 0.1)
  let f1 = wave(me.phase * 2), f2 = wave(me.phase * 3 + 0.3)
  let duck = me.pose == 'hurt' ? 3 : 0
  if (me.pose == 'dead') { scale(1 + me.phase * 0.4, 1 - me.phase * 0.7) }
  shadow(31)
  let iron = '#352e4a'
  stick([-21, 0, -13, -24], iron, 4) stick([21, 0, 13, -24], iron, 4) stick([0, 3, 0, -22], dark(iron, 0.3), 4)
  outline(0)
  alpha(0.1 + 0.1 * hp) circle(0, -44, 34 + 30 * hp, '#ffb24a')
  alpha(0.16 + 0.1 * hp) circle(0, -44, 20 + 20 * hp, '#ffd27a') alpha(1)
  outline(null)
  let y = -32 + duck
  tongue(-15, y, (40 + f2 * 5) * big, 10 * big + 3, -3 + f1 * 3, '#f0602a')
  tongue(15, y, (44 - f1 * 5) * big, 10 * big + 3, 3 + f2 * 3, '#f0602a')
  tongue(0, y, (66 + f1 * 6) * big, 15 * big + 4, f2 * 4, '#ff9a2a')
  outline(0)
  tongue(-9, y, (30 - f1 * 4) * big, 7 * big + 2, f2 * 2, '#ffc23a')
  tongue(9, y, (32 + f2 * 4) * big, 7 * big + 2, f1 * 2, '#ffc23a')
  tongue(0, y, (42 + f2 * 5) * big, 10 * big + 2, f1 * 3, '#ffe27a')
  // the face in the fire
  let fy = y - 9 - 12 * big
  let s = 0.8 + 0.5 * hp
  if (me.pose == 'hurt') {
    line([-7 * s, fy - 2.5 * s, -3 * s, fy, -7 * s, fy + 2.5 * s], '#7a2a10', 2) line([7 * s, fy - 2.5 * s, 3 * s, fy, 7 * s, fy + 2.5 * s], '#7a2a10', 2)
  } else {
    ellipse(-5 * s, fy, 2.3 * s, 3.2 * s, '#7a2a10') ellipse(5 * s, fy, 2.3 * s, 3.2 * s, '#7a2a10')
  }
  arc(0, fy + 3.5 * s, 4.5 * s, 15, 165, '#7a2a10', 1.9)
  outline(null)
  // logs: fewer as it burns
  if (hp >= 0.6) { stick([-22, y - 3, 12, y - 13], '#6a4630', 6.5) }
  if (hp >= 0.3) { stick([22, y - 3, -12, y - 12], '#7a5238', 6.5) }
  stick([-18, y - 1, 18, y - 1], '#5a3a28', 6.5)
  // the basket
  blob([-27, y - 6, -23, y + 9, 0, y + 14, 23, y + 9, 27, y - 6, 0, y - 1], iron)
  outline(0)
  for (let x of [-16, -8, 0, 8, 16]) { rect(x - 1.6, y + 1, 3.2, 8 - abs(x) * 0.12, mix('#ff7a2a', '#5a2a1a', 1 - hp), 1) }
  for (let p of [[-11, 0.2], [3, 0.55], [12, 0.8]]) {
    let t = (me.phase + p[1]) % 1
    alpha(1 - t) circle(p[0] + wave(t) * 4, y - 20 - t * (30 + 40 * hp), 1.6, '#ffe27a')
  }
  alpha(1) outline(null)
}'''

sparkler = FACE + r'''// The Sparkler: a little clay cup with a wire stuck in it, fizzing at the tip. It waits
// for a crowd. When it goes (the dead pose) the fizz becomes a wide burst of sparks.
function burst(x, y, r, turn0, col, w) {
  for (let i = 0; i < 8; i += 1) {
    let a = turn0 + i * 45, k = i % 2 == 0 ? 1 : 0.62
    line([x + cos(a) * r * 0.25, y + sin(a) * r * 0.25, x + cos(a) * r * k, y + sin(a) * r * k], col, w)
  }
}
function draw(me) {
  let c = me.c
  let tw = wave(me.phase * 4)
  let fizz = me.pose == 'attack' ? 1.25 : 1
  let boom = me.pose == 'dead' ? me.phase : 0
  shadow(11)
  stick([0, -11, 5, -50], '#9a96aa', 2)
  line([2.6, -31, 5, -50], '#55506a', 4.4)
  blob([-10, -13, -9, -3, 0, 1, 9, -3, 10, -13, 0, -11], '#c0683e')
  outline(0) blob([3, -11, 8, -12.5, 7.5, -3.5, 3, -1], dark('#c0683e', 0.25)) outline(null)
  ellipse(0, -13, 10, 2.6, '#8a4428')
  face(c, -1, -8.5, 0.62, me.pose, 'smile')
  outline(0)
  let r = (12 + tw * 3) * fizz + boom * 42
  alpha(0.16 + boom * 0.2) circle(5, -52, r * 1.25 + 3, '#ffe27a') alpha(1 - boom * 0.5)
  burst(5, -52, r, me.phase * 90, '#ffd24a', 1.8 + boom * 2)
  burst(5, -52, r * 0.7, 22 - me.phase * 90, '#fff6c4', 1.4 + boom * 1.5)
  circle(5, -52, 2.8 + boom * 6, '#ffffff')
  alpha(1) outline(null)
}'''

ember = FACE + r'''// The Ember pot: a clay pot of coals under a lid. While it heats up (me.charge) the lid is
// shut and it sleeps; armed, the lid lifts and the coals glow.
function draw(me) {
  let c = me.c
  let on = me.charge >= 1 ? 1 : 0
  let heat = 0.15 + 0.85 * me.charge
  let fl = wave(me.phase * 2)
  outline(0) alpha(0.1 + 0.22 * on) circle(0, -16, 26 + on * 4 + fl, '#ff9a3a') alpha(1) outline(1.9)
  blob([-21, -17, -24, -8, -15, 0, 15, 0, 24, -8, 21, -17, 0, -20], '#8a4a36')
  outline(0) blob([7, -17, 19, -15, 21, -8, 14, -2, 9, -1], dark('#8a4a36', 0.28)) outline(1.9)
  ellipse(0, -17, 18.5, 5.2, '#2a1a22')
  outline(0)
  ellipse(0, -16.5, 14.5, 3.6, mix('#5a2a1a', '#ff8a2a', heat))
  for (let p of [[-8, -17], [-1, -15.6], [6, -17.4], [11, -16]]) { circle(p[0], p[1], 2.3, mix('#7a3a1a', '#ffd86a', heat)) }
  outline(1.9)
  push() move(-3 * on, -19 - 13 * on) turn(-16 * on)
  ellipse(0, 0, 19, 5.4, '#a85a40') circle(0, -5, 3.4, '#a85a40')
  pop()
  outline(null)
  face(c, 0, -8.5, 0.8, me.pose, on == 1 ? 'grin' : 'sleep')
  if (me.charge < 1) { arc(0, -8, 30, -90, -90 + 360 * me.charge, '#ffd86a', 2.2) }
}'''

chandler = r'''// The Chandler: the kit's figure, holding a dipping rod with three fresh candles; a pot of
// melted wax stands behind. The rod goes up when a batch is done.
function draw(me) {
  let c = me.c
  if (me.pose == 'dead') { move(0, me.phase * 8) scale(1 + me.phase * 0.2, 1 - me.phase * 0.6) }
  let up = me.pose == 'glad' ? sin(me.phase * 180) * 9 : wave(me.phase) * 1
  let hx = 17, hy = -42 - up
  blob([-37, -17, -40, -5, -27, 1, -14, -5, -17, -17, -27, -19], '#4a4060')
  ellipse(-27, -17, 10.5, 3.4, '#f2b84a')
  outline(0) ellipse(-29, -17.5, 5, 1.4, '#ffe2a0') outline(null)
  figure(me, {gear: 'none', hat: 'cap', mark: '', hand: [hx, hy]})
  // an apron
  outline(1.6) blob([-7, -31, -8, -12, 0, -9, 8, -12, 7, -31, 0, -33], '#f0e2c8') outline(null)
  stick([hx - 15, hy + 2, hx + 17, hy - 3], c.wood, 3)
  for (let i of [0, 1, 2]) {
    let x = hx - 9 + i * 11, y = hy + 1.5 - i * 1.6
    line([x, y, x, y + 5], c.ink, 1.3)
    rect(x - 2.8, y + 5, 5.6, 17 - i * 3, '#f4e6c0', 2.4)
  }
  hand(hx, hy, c.skin)
}'''

pourer = r'''// The Wax pourer: the kit's figure with a long-spouted jug of melted wax. When she pours
// (the attack pose) the jug tips and a thread of wax runs out.
function draw(me) {
  let c = me.c
  if (me.pose == 'dead') { move(0, me.phase * 8) scale(1 + me.phase * 0.2, 1 - me.phase * 0.6) }
  let pour = me.pose == 'attack' ? sin(me.phase * 180) : 0
  let hx = 18 + pour * 4, hy = -40 - pour * 8 + wave(me.phase) * (1 - pour)
  figure(me, {gear: 'none', hat: 'band', mark: '', hand: [hx, hy]})
  outline(1.6) blob([-7, -31, -8, -12, 0, -9, 8, -12, 7, -31, 0, -33], '#f0e2c8') outline(null)
  let a = 12 + pour * 58
  push() move(hx + 3, hy - 3) turn(a)
  if (me.pose == 'attack') { alpha(pour) line([18, -13, 18 + sin(a) * 30, -13 + cos(a) * 30], '#f2b84a', 3) alpha(1) }
  arc(-9, -1, 6, 60, 300, c.ink, 5.6) arc(-9, -1, 6, 60, 300, '#b87a3e', 2.6)
  blob([-8, -10, -10, 4, 0, 9, 10, 4, 8, -10, 0, -12], '#d08a4a')
  poly([6, -9, 19, -15, 18, -10, 8, -3], '#d08a4a')
  outline(0) blob([3, -9, 7, -8, 8, 3, 3, 7], dark('#d08a4a', 0.25)) outline(null)
  ellipse(0, -10.5, 7.6, 2.4, '#f2b84a')
  pop()
  hand(hx, hy, c.skin)
}'''

lamplighter = FLAME + r'''// The Lamplighter: the kit's hooded figure with a cape and a long lighting pole, a wick
// burning at its tip. The pole thrusts forward when the Lamplighter shoots.
function draw(me) {
  let c = me.c
  if (me.pose == 'dead') { move(0, me.phase * 8) scale(1 + me.phase * 0.2, 1 - me.phase * 0.6) }
  let th = me.pose == 'attack' ? sin(me.phase * 180) : 0
  let sway = wave(me.phase)
  let hx = 16 + th * 5, hy = -38 - th * 2
  outline(1.8)
  blob([-5, -44, -17, -38, -25 - sway * 2, -14, -19, -7, -9, -12, -3, -30], dark(c.fill, 0.3))
  outline(null)
  figure(me, {gear: 'none', hat: 'hood', mark: '', hand: [hx, hy]})
  let tx = hx + 9 + th * 15, ty = hy - 47 + th * 12
  stick([hx - 6, hy + 30, tx, ty], c.wood, 3)
  stick([tx, ty, tx + 6, ty - 3, tx + 7, ty + 3], c.metal, 2)
  flame(tx + 1, ty - 1, 12 + th * 9 + wave(me.phase * 3), 4.4 + th, sway * 1.6 + th * 5, '#ffb030')
  hand(hx, hy, c.skin)
}'''

# ---------------------------------------------------------------- attackers (drawn facing right)
EYES = r'''// two pale eyes; squeezed shut when hurt
function eyes(c, x, y, s, pose) {
  outline(0)
  if (pose == 'hurt') {
    line([x - 3 * s, y - 3 * s, x + 1 * s, y, x - 3 * s, y + 3 * s], '#f6f2ff', 2 * s)
    line([x + 12 * s, y - 3 * s, x + 8 * s, y, x + 12 * s, y + 3 * s], '#f6f2ff', 2 * s)
  } else {
    ellipse(x, y, 3.7 * s, 5 * s, '#f6f2ff') ellipse(x + 9.5 * s, y, 3.3 * s, 4.6 * s, '#f6f2ff')
    circle(x + 1.2 * s, y + 0.8 * s, 1.7 * s, c.ink) circle(x + 10.5 * s, y + 0.8 * s, 1.6 * s, c.ink)
  }
  outline(null)
}
'''

hush = EYES + r'''// The Hush: a round soft wisp of draught with a long trailing tail. It purses its mouth and
// blows when it bites.
function draw(me) {
  let c = me.c
  let w = wave(me.phase)
  let at = me.pose == 'attack' ? sin(me.phase * 180) : 0
  if (me.pose == 'dead') { move(0, -me.phase * 16) scale(1 + me.phase * 0.5, 1 + me.phase * 0.3) }
  shadow(15)
  let y = -31 + w * 2.5
  blob([-8, y - 13, -27, y - 4 + w * 3, -45, y + 8 - w * 5, -54, y + 17 + w * 4, -39, y + 14 - w * 3, -23, y + 16, -6, y + 16], dark(c.fill, 0.18))
  blob([-21, y, -16, y - 17, 0, y - 23, 16, y - 17, 22 + at * 3, y, 16, y + 16, 0, y + 20, -16, y + 15], c.fill)
  outline(0)
  blob([-2, y - 19, 11, y - 16, 17, y - 5, 8, y - 11], lite(c.fill, 0.4))
  blob([-17, y + 4, -12, y + 13, 0, y + 17, 12, y + 14, 0, y + 12], dark(c.fill, 0.2))
  outline(null)
  eyes(c, 3, y - 5, 1, me.pose)
  outline(1.5) ellipse(11, y + 8, 2.3 + at * 2.6, 2.6 + at * 3, c.ink)
  circle(19, y + 13 - at * 3, 4, c.fill) circle(-6, y + 16, 4, dark(c.fill, 0.1))
  outline(0)
  if (me.pose == 'attack') { alpha(at * 0.75) circle(27 + at * 8, y + 8, 4 + at * 3, '#ece8fa') circle(38 + at * 12, y + 5, 3 + at * 2, '#ece8fa') alpha(1) }
  outline(null)
}'''

scurry = EYES + r'''// The Scurry: a small low draught that runs along the ground, all lean and streaks.
function draw(me) {
  let c = me.c
  let w = wave(me.phase * 2)
  let at = me.pose == 'attack' ? sin(me.phase * 180) : 0
  if (me.pose == 'dead') { move(0, -me.phase * 12) scale(1 + me.phase * 0.5, 1 + me.phase * 0.3) }
  shadow(17)
  let y = -19 + w * 1.5
  for (let p of [[-9, 30, 2.6], [-2, 40, 3.2], [6, 26, 2.4]]) {
    line([-12, y + p[0], -12 - p[1] - w * 4, y + p[0] + 3 + w * 2], dark(c.fill, 0.1), p[2] + 2.6)
    line([-12, y + p[0], -12 - p[1] - w * 4, y + p[0] + 3 + w * 2], lite(c.fill, 0.25), p[2])
  }
  blob([-18, y + 2, -9, y - 12, 9, y - 15, 25 + at * 4, y - 5, 23 + at * 4, y + 7, 7, y + 12, -9, y + 10], c.fill)
  poly([-2, y - 13, -15, y - 27 + w * 2, 5, y - 15], c.fill) poly([8, y - 15, 1, y - 31 - w * 2, 15, y - 13], c.fill)
  outline(0) blob([1, y - 11, 14, y - 11, 21, y - 3, 10, y - 6], lite(c.fill, 0.4)) outline(null)
  eyes(c, 8, y - 3, 0.85, me.pose)
  outline(0) line([12, y + 6, 17 + at * 2, y + 6.5 + at * 2, 21 + at * 2, y + 4], c.ink, 1.6)
  line([-9 - w * 5, 0, -1 - w * 5, -6 + w, 4 - w * 5, 0], dark(c.fill, 0.25), 3) line([9 + w * 5, 0, 15 + w * 5, -6 - w, 20 + w * 5, 0], dark(c.fill, 0.25), 3)
  outline(null)
}'''

gust = EYES + r'''// The Gust: a head with blown-out cheeks on a turning curl of wind. Lines of breath fly
// ahead of it; they reach further when it blows.
function draw(me) {
  let c = me.c
  let w = wave(me.phase)
  let at = me.pose == 'attack' ? sin(me.phase * 180) : 0
  if (me.pose == 'dead') { move(0, -me.phase * 16) scale(1 + me.phase * 0.6, 1 + me.phase * 0.3) }
  shadow(16)
  let y = -40 + w * 2
  let p = [], q = []
  for (let i = 0; i < 15; i += 1) {
    let a = i * 38 - me.phase * 360, r = 3 + i * 1.25
    add(p, -8 + cos(a) * r * 1.15) add(p, -17 + sin(a) * r * 0.8)
  }
  line(p, c.ink, 8.6) line(p, lite(c.fill, 0.15), 4.6)
  blob([-17, y + 1, -13, y - 15, 2, y - 20, 17, y - 14, 23 + at * 3, y + 2, 16, y + 15, 0, y + 17, -13, y + 13], c.fill)
  outline(0) blob([-1, y - 17, 12, y - 14, 17, y - 4, 8, y - 9], lite(c.fill, 0.42)) outline(null)
  blob([-9, y - 17, -22, y - 25 - w * 2, -30, y - 15, -21, y - 16, -15, y - 8], dark(c.fill, 0.15))
  eyes(c, 3, y - 5, 0.95, me.pose)
  circle(15 + at * 2, y + 7, 6 + at * 2, lite(c.fill, 0.2))
  outline(0) ellipse(20.5 + at * 3, y + 7.5, 1.8, 2.6 + at, c.ink)
  let reach = 9 + at * 16 + w * 2
  line([27, y + 2, 27 + reach, y - 1], '#ece8fa', 2.2) line([29, y + 8, 31 + reach * 1.3, y + 8], '#ece8fa', 2.6) line([27, y + 14, 27 + reach, y + 17], '#ece8fa', 2.2)
  outline(null)
}'''

moth = r'''// The Dusk-moth: a fuzzy body under two big wing-ovals that beat as it flies. The spots on
// its wings are the colour of the flames it is after.
function wing(x, y, rx, ry, tilt, col, spot, ink) {
  push() move(x, y) turn(tilt)
  ellipse(0, -ry, rx, ry, col)
  outline(1.3) ellipse(0, -ry * 1.15, rx * 0.42, ry * 0.3, spot)
  outline(0) ellipse(0, -ry * 1.15, rx * 0.18, ry * 0.13, ink)
  pop()
  outline(null)
}
function draw(me) {
  let c = me.c
  let beat = me.pose == 'attack' ? wave(me.phase * 2) : wave(me.phase * 3)
  let flap = 0.72 + 0.28 * beat
  let w = wave(me.phase)
  if (me.pose == 'dead') { move(me.phase * 6, me.phase * 30) turn(me.phase * 70) }
  shadow(12)
  let y = -38 + w * 3
  wing(6, y - 3, 12, 5 + 17 * flap, 24 - beat * 8, dark(c.fill, 0.3), '#c88a3a', c.ink)
  ellipse(-12, y + 5, 9, 3 + 5 * flap, dark(c.fill, 0.36), -30)
  blob([-16, y + 6, -11, y - 4, 4, y - 8, 15, y - 3, 13, y + 6, 0, y + 10], dark(c.fill, 0.12))
  outline(0) for (let x of [-9, -4, 1]) { line([x, y - 3, x - 2, y + 8], dark(c.fill, 0.4), 1.6) } outline(null)
  circle(14, y - 3, 8.5, c.fill)
  circle(5, y - 1, 6.5, lite(c.fill, 0.35))
  line([13, y - 10, 16, y - 20, 23 + w * 2, y - 23], c.ink, 1.6) line([17, y - 10, 23, y - 17, 30 + w * 2, y - 17], c.ink, 1.6)
  outline(0)
  if (me.pose == 'hurt') { line([11, y - 6, 15, y - 3, 11, y], c.ink, 2) line([21, y - 6, 17, y - 3, 21, y], c.ink, 2) }
  else { circle(12.5, y - 4, 3.3, c.ink) circle(19.5, y - 4, 3, c.ink) circle(13.3, y - 5, 1, '#ffffff') circle(20.2, y - 5, 0.9, '#ffffff') }
  outline(null)
  wing(-5, y - 3, 14, 6 + 20 * flap, -22 + beat * 8, lite(c.fill, 0.1), '#f2b84a', c.ink)
  ellipse(-15, y + 7, 10, 3.5 + 6 * flap, c.fill, -35)
}'''

damp = r'''// The Damp: a wide, heavy cloud that droops and drips. Heavy-lidded and slow.
function draw(me) {
  let c = me.c
  let w = wave(me.phase)
  let at = me.pose == 'attack' ? sin(me.phase * 180) : 0
  if (me.pose == 'dead') { move(0, me.phase * 6) scale(1 + me.phase * 0.5, 1 - me.phase * 0.5) }
  shadow(27)
  let y = -33 + w * 1.5
  let sag = 1 + w * 0.05
  outline(0)
  for (let p of [[-17, 0], [-2, 0.4], [13, 0.7]]) {
    let t = (me.phase + p[1]) % 1
    alpha(sin(t * 180) * 0.9) blob([p[0] - 2.4, -12 + t * 9, p[0], -18 + t * 9, p[0] + 2.4, -12 + t * 9, p[0], -9 + t * 9], lite(c.fill, 0.45))
  }
  alpha(1) outline(null)
  blob([-31, y + 2, -29, y - 12, -17, y - 22, -3, y - 26, 12, y - 23, 26, y - 13, 31 + at * 3, y + 2, 26, y + 13 * sag, 17, y + 21 * sag, 9, y + 14 * sag, 0, y + 23 * sag, -9, y + 14 * sag, -18, y + 21 * sag, -26, y + 13 * sag], c.fill)
  outline(0)
  blob([-8, y - 22, 8, y - 21, 22, y - 12, 26, y - 3, 12, y - 13, -4, y - 16], lite(c.fill, 0.3))
  blob([-27, y + 6, -18, y + 17, -9, y + 11, 0, y + 19, 9, y + 11, 17, y + 17, 25, y + 8, 12, y + 7, 0, y + 11, -12, y + 7], dark(c.fill, 0.25))
  if (me.pose == 'hurt') {
    line([3, y - 6, 8, y - 3, 3, y], '#eef0ff', 2.2) line([21, y - 6, 16, y - 3, 21, y], '#eef0ff', 2.2)
  } else {
    ellipse(6, y - 2, 4.6, 4.6, '#eef0ff') ellipse(18, y - 2, 4.2, 4.2, '#eef0ff')
    circle(7, y - 0.5, 1.9, c.ink) circle(19, y - 0.5, 1.8, c.ink)
    blob([0.5, y - 2.5, 6, y - 8.5, 11.5, y - 2.5], c.fill) blob([13, y - 2.5, 18, y - 8, 23, y - 2.5], c.fill)
    line([1, y - 3, 11, y - 2], c.ink, 1.8) line([13.5, y - 2, 22.5, y - 3], c.ink, 1.8)
  }
  arc(13, y + 11 - at * 2, 5 + at, 200, 340, c.ink, 2)
  outline(null)
}'''

pinch = r'''// The Pinch: a tiny draught on a springy tail, with two long finger-and-thumb hands for
// pinching out wicks. It hops, and jumps the first thing in its way.
function claw(x, y, open, col, ink) {
  line([x, y, x + 9, y - 4 - open], ink, 6.4) line([x, y, x + 9, y + 3 + open], ink, 6.4)
  line([x, y, x + 9, y - 4 - open], col, 3.2) line([x, y, x + 9, y + 3 + open], col, 3.2)
}
function draw(me) {
  let c = me.c
  let hop = me.pose == 'walk' ? abs(wave(me.phase)) : 0.25
  let at = me.pose == 'attack' ? sin(me.phase * 180) : 0
  if (me.pose == 'dead') { move(0, -me.phase * 14) scale(1 + me.phase * 0.5, 1 + me.phase * 0.3) }
  shadow(14)
  let y = -32 - hop * 18
  let z = (0 - y - 18) / 5
  line([-2, y + 16, 7, y + 18 + z, -8, y + 18 + z * 2, 7, y + 18 + z * 3, -8, y + 18 + z * 4, 0, 0], c.ink, 6.4)
  line([-2, y + 16, 7, y + 18 + z, -8, y + 18 + z * 2, 7, y + 18 + z * 3, -8, y + 18 + z * 4, 0, 0], lite(c.fill, 0.1), 3)
  stick([-10, y + 4, -20, y + 10 - hop * 6], dark(c.fill, 0.2), 3.2)
  blob([-19, y, -14, y - 16, 0, y - 21, 15, y - 16, 20, y, 14, y + 15, 0, y + 19, -14, y + 15], c.fill)
  poly([-9, y - 17, -14, y - 32, -1, y - 20], c.fill) poly([4, y - 20, 11, y - 33, 13, y - 17], c.fill)
  outline(0) blob([-1, y - 17, 10, y - 15, 15, y - 5, 7, y - 10], lite(c.fill, 0.42))
  if (me.pose == 'hurt') { line([0, y - 7, 4, y - 4, 0, y - 1], '#f6f2ff', 2.4) line([15, y - 7, 11, y - 4, 15, y - 1], '#f6f2ff', 2.4) }
  else { ellipse(2, y - 4, 4.4, 5.6, '#f6f2ff') ellipse(12.5, y - 4, 4, 5.2, '#f6f2ff') circle(3.4, y - 3, 2.1, c.ink) circle(13.6, y - 3, 2, c.ink) }
  arc(8, y + 5, 6, 15, 165, c.ink, 2.2)
  outline(null)
  let ax = 26 + at * 6, ay = y + 4 - at * 8
  stick([13, y + 6, ax, ay], dark(c.fill, 0.1), 3.4)
  claw(ax, ay, 4 - at * 4 + hop * 2, lite(c.fill, 0.3), c.ink)
}'''

soot = r'''// The Soot cloud: a dark puff with two ember eyes, shedding specks. When it bursts (the dead
// pose) the puff swells and the specks fly out.
function draw(me) {
  let c = me.c
  let w = wave(me.phase)
  let at = me.pose == 'attack' ? sin(me.phase * 180) : 0
  let out = me.pose == 'dead' ? me.phase : 0
  if (me.pose == 'dead') { scale(1 + me.phase * 0.9, 1 + me.phase * 0.7) }
  shadow(22)
  let y = -34 + w * 2
  blob([-27, y + 4, -24, y - 12, -12, y - 14, -8, y - 26, 8, y - 27, 13, y - 15, 25, y - 12, 28 + at * 3, y + 3, 20, y + 16, 6, y + 14, -3, y + 21, -14, y + 14, -22, y + 16], c.fill)
  outline(0)
  circle(-13, y - 4, 10, lite(c.fill, 0.14)) circle(4, y - 15, 9.5, lite(c.fill, 0.16)) circle(15, y - 2, 9, lite(c.fill, 0.1))
  circle(-4, y + 10, 8, dark(c.fill, 0.3)) circle(13, y + 9, 6, dark(c.fill, 0.3))
  if (me.pose == 'hurt') { line([2, y - 6, 7, y - 3, 2, y], '#ffb060', 2.4) line([20, y - 6, 15, y - 3, 20, y], '#ffb060', 2.4) }
  else {
    alpha(0.35) circle(5, y - 3, 6.5, '#ff8a3a') circle(17, y - 3, 6, '#ff8a3a') alpha(1)
    ellipse(5, y - 3, 3.4, 4 + w * 0.5, '#ffb060') ellipse(17, y - 3, 3.1, 3.7 + w * 0.5, '#ffb060')
    circle(6, y - 2.4, 1.3, '#fff0c0') circle(18, y - 2.4, 1.2, '#fff0c0')
  }
  arc(11, y + 9, 4.5 + at * 2, 190, 350, '#ffb060', 1.8)
  for (let p of [[-32, -14, 0], [-22, -32, 0.3], [2, -38, 0.6], [26, -26, 0.15], [33, -2, 0.75], [-30, 10, 0.5]]) {
    let t = (me.phase + p[2]) % 1
    alpha(sin(t * 180)) circle(p[0] * (1 + out * 0.5) + wave(t) * 2, y + p[1] * (1 + out * 0.5) - t * 5, 2.2, c.fill)
  }
  alpha(1) outline(null)
}'''

# ---------------------------------------------------------------- the place
scene = r'''// Emberlow: the town's roofs and lit windows along the far side of the lane, stars, and a
// string of lanterns on posts above the far edge of the board.
function house(x, y, k, w, h, roof, lit) {
  push() move(x, y) scale(k)
  outline(1.6)
  rect(-w / 2, -h, w, h, '#33284a', 1)
  poly([-w / 2 - 4, -h, -w * 0.12 * roof, -h - w * 0.42, w * 0.12 * roof, -h - w * 0.42, w / 2 + 4, -h], '#231b38')
  rect(w * 0.22, -h - w * 0.42, 5, 9, '#231b38', 1)
  outline(0)
  let n = floor(w / 13)
  for (let i = 0; i < n; i += 1) {
    let wx = -w / 2 + 6 + i * 13, wy = -h + 7 + ((i + lit) % 2) * 9
    if ((i + lit) % 3 != 2) {
      alpha(0.2) circle(wx + 3, wy + 4, 11, '#ffc86a') alpha(1)
      rect(wx, wy, 6, 8, '#ffd27a', 1)
      line([wx + 3, wy, wx + 3, wy + 8], '#8a5a30', 0.8)
    } else { rect(wx, wy, 6, 8, '#1c1630', 1) }
  }
  pop()
}
function lamp(x, y, k) {
  push() move(x, y) scale(k)
  outline(0) alpha(0.2) circle(0, 5, 15, '#ffc86a') alpha(0.4) circle(0, 5, 7.5, '#ffe2a0') alpha(1)
  outline(1.3) rect(-3.2, 1, 6.4, 8, '#ffd98a', 2) rect(-4, 0, 8, 2.4, '#231b38', 1)
  pop()
}
function draw_scene(me) {
  outline(0)
  for (let i = 0; i < 70; i += 1) {
    let sx = rand() * me.w, sy = rand() * me.horizon * 0.8, r = 0.5 + rand() * 1.1
    alpha(0.3 + rand() * 0.6) circle(sx, sy, r, '#fff4dc')
  }
  alpha(1)
  let cols = [-0.75, 0.2, 1.25, 2.1, 3.3, 4.2, 5.35, 6.3, 7.4, 8.5, 9.6]
  let i = 0
  for (let col of cols) {
    let p = spot(col, -0.2)
    house(p[0], p[1] - 3, p[2], 34 + rand() * 22, 22 + rand() * 20, 0.4 + rand() * 1.6, i)
    i += 1
  }
  // the string of lanterns: posts, a sagging line, a lamp at every knot
  let posts = [-0.35, 2.25, 4.75, 7.25, 9.4]
  let last = null
  for (let col of posts) {
    let p = spot(col, -0.06)
    let top = p[1] - 56 * p[2]
    stick([p[0], p[1], p[0], top], '#2a2140', 3)
    if (last != null) {
      let pts = []
      for (let j = 0; j <= 8; j += 1) {
        let t = j / 8
        add(pts, lerp(last[0], p[0], t)) add(pts, lerp(last[1], top, t) + sin(t * 180) * 13)
      }
      line(pts, '#2a2140', 1.4)
      for (let j = 1; j < 8; j += 2) { lamp(pts[j * 2], pts[j * 2 + 1], p[2]) }
    }
    last = [p[0], top]
  }
}'''

art = {
 "id": "lights_emberlow",
 "name": "Emberlow by candlelight",
 "for": "lights",
 "kit": "kit_storybook",
 "note": "Dusk and fog over the hill town: plum and umber setts, indigo ink, amber lights. Candles and lamps with faces, drawn from their life: the less wax, the shorter. The Hush are grey-violet wisps, moths and clouds.",
 "style": {
  "palette": {"ink": "#221a3e", "skin": "#f2d2b0", "skin_foe": "#b8b4d0", "legs": "#4a3f5e", "legs_foe": "#3a3450",
              "metal": "#8f8aa8", "wood": "#7a5a48", "straw": "#e0c888", "accent": "#e8a83a", "shadow": "#1a1238", "light": "#ffe6b0", "paper": "#fbefd8",
              "hair": ["#3a2c44", "#8a5a3a", "#d8c8b0", "#5a4a6a", "#b06a3a"]},
  "outline": 2.6, "head": 1.1, "build": 1.0, "shading": "bold",
  "ground": {"kind": "stone", "colours": ["#3a2c46", "#463840"]},
  "time": "dusk", "weather": "fog",
  "backdrop": {"kind": "hills", "sky": ["#141030", "#6e4468"], "far": "#2c2450", "foliage": "#2c2c4a", "water": "#2a3a6a", "glow": "#ffc27a"},
  "coin": {"kind": "gem", "colour": "#f2b84a", "mark": ""},
  "font": "serif",
  "banner": {"colour": "#6a3a7a", "text": "#ffe9c0"},
  "ui": {"bg": "#17122a", "panel": "#4a3a6a", "card": "#f0e2cc", "accent": "#f2b84a", "text": "#eadfd0"},
  "effects": {"spark": "#ffe9a0", "dust": "#cfc8e0", "blast": "#ffb24a", "number": "#fff2d0"}
 },
 "defenders": {
  "chandler": {"code": chandler},
  "taper": {"code": taper, "shot": {"shape": "ball", "fill": "#ffb84a", "size": 4, "trail": "#ffe2a0"}},
  "flare": {"code": flare},
  "pourer": {"code": pourer},
  "lantern": {"code": lantern},
  "beacon": {"code": beacon},
  "sparkler": {"code": sparkler},
  "lamplighter": {"code": lamplighter},
  "ember": {"code": ember},
 },
 "attackers": {
  "hush": {"code": hush}, "scurry": {"code": scurry}, "gust": {"code": gust}, "moth": {"code": moth},
  "damp": {"code": damp}, "pinch": {"code": pinch}, "soot": {"code": soot},
 },
 "scene": {"code": scene},
}
for side in ("defenders", "attackers"):
    for k, v in art[side].items():
        assert len(v["code"]) <= 6000, (k, len(v["code"]))
assert len(scene) <= 8000
json.dump(art, open(ARTS + 'lights_emberlow.json', 'w'), indent=1, ensure_ascii=False)
print('arts/lights_emberlow.json', os.path.getsize(ARTS + 'lights_emberlow.json'), {k: len(v["code"]) for s in ("defenders", "attackers") for k, v in art[s].items()})
idx = json.load(open(ARTS + 'index.json'))
if art["id"] not in idx["arts"]:
    idx["arts"].append(art["id"])
    json.dump(idx, open(ARTS + 'index.json', 'w'))
    print('added to arts/index.json')
