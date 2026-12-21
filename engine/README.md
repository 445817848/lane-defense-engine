# Lane defense engine with story packs (2026-12-16)

Goal: one engine for this kind of game, so that a new set of defenders, attackers and story is a
data file ("pack") and not new code. This is step 1 of that: packs loaded while the game runs.
Its own folder; nothing else in `ideas/` is used or changed.

    python3 -m http.server 8842 --bind 127.0.0.1      # then open http://127.0.0.1:8842/index.html
    node test.mjs                                     # 254 checks without a browser
    node check.mjs packs_extra/harbour.json           # is this pack valid and playable?
    node check.mjs arts/field_frostnight.json         # does this art pack load and draw?
    node check.mjs arts/kit_critters.json             # does this kit load, and draw every shipped pack?

In the page, "Load a pack file" takes any pack from disk. `?pack=ford&seed=7` opens one pack on one day.
The look of a set is an add-on too: an **art pack**, and the figures themselves come from a **kit**, a
file of drawing code (see "Kits and art packs" below). The game holds no figure art of its own: with
no kit and no art pack every unit is a plain token. The "Look" list changes the look at any moment,
mid-battle, and "Load an art file" takes an art pack or a kit from disk. `?art=field_frostnight` opens
with that look, `?art=none` with the default kit alone, `?art=kit:kit_critters` with that kit alone,
`?art=tokens` with no art. `concept.html?pack=field&art=field_frostnight` draws
the set's concept sheet.

- `engine.js`  the rules: abilities, the pack loader (`loadPack`), a day (`newGame`, `place`, `step`)
- `script.js`  the unit language: the code a unit carries in its pack (see below)
- `music.js`   composes a pack's looping tune from four numbers (seed, tempo, root, scale); also MIDI export
- `sound.js`   plays those notes and the sound effects with Web Audio; there are no sound files
- `judge.js`   a plain player that works out a build order for any pack, and `judge(pack)`, which
               plays days with it and answers playable / too hard / too easy / no threat / broken
- `judge-worker.js` runs the judge off the page's main thread, so the page keeps drawing
- `index.html` the page: draws whatever pack is loaded; every pack is checked and judged before it
               is offered; all pack text is shown as text, never as markup
- `art.js`     the painter. It holds no figure art. It replays recorded display lists (`replay`, which
               also blends between two recorded steps), draws picture sheets, and draws by code only:
               the plain token (`token`: a disc or box with a letter, for a unit nothing loadable
               draws), contact shadows, health bars, the currency, shots, effects and banners
- `scene.js`   the place: sky, backdrop, ground, fence and foreground, painted once per stage into
               offscreen layers that the page copies each frame; all of it from the style sheet
- `artpack.js` kits and art packs, the part with no canvas in it: the loaders (`loadKit`, `loadArt`),
               the style sheet (`resolveStyle`), the sandbox that runs drawing code and records
               display lists (`makeArtist`), and the art check (`checkArt`). The rules never import it
- `skin.js`    one rule pack as it is drawn right now (picture, own code, kit, or token); the page and
               the concept sheet draw every figure through it; it adds the shake and flash of a hit
- `concept.html` the concept sheet: one picture of a set's whole look before it is played
- `arts/`      the shipped kits and art packs (`index.json` lists them and names the default kit) and
               `snow_wall.png`. `kit_storybook.json` holds all the figure art the game used to have built in
- `arts_extra/` `broken.json`, which must be refused; `loop.json`, whose drawing code never ends
- `make_test_image.mjs` draws `arts/snow_wall.png` by code
- `packs/`     the shipped packs (`index.json` lists them): `field`, `ford`, `odd` (units with their own code),
               `lights` (a whole set added as data only, see "The Long Night of Lights")
- `packs_src/`, `arts_src/` readable sources of the generated JSON files (`python3 packs_src/build_lights.py`, `python3 arts_src/build_lights.py`)
- `packs_extra/` `harbour.json`, a third story written only as data (4 lanes, 10 columns, its own
               currency, a unit with two abilities); `broken.json`, which must be refused
- `test.mjs`, `check.mjs`, `shot.mjs` (headless browser run, saves `shots/`)

## What a pack holds

    id, name, story, currency, start, trickle {amount, every}, board {rows, cols}, ground [2 colours]
    defenders  { id: { name, cost, hp, note, blocks, look {fill, mark, shape}, abilities [...] } }
    attackers  { id: { name, hp, speed, bite, resist {damage word: share that gets through}, look {fill, r, plate} } }
    waves      { phases [ {from, to, every, mix {attacker: weight}} ], surges [ up to 4 {at, count, gap, mix} ], last {at, count, gap, mix} }

An attacker may also have `leap: true`: it jumps the first unit that would stop it, once.
Up to 10 defenders and 8 attackers in a pack.

The default stage `field` has 9 defenders, 6 attackers, 3 charges and 108 attackers in a day.

The view is drawn from the front and a little above (far lanes narrower, figures standing and
covering the lane behind). That is drawing only; the rules are a flat grid.

Abilities a defender can list (up to 4), each with its own numbers:

| type | numbers | does |
|---|---|---|
| `produce` | amount, every | leaves a coin of currency on the board on a timer; the player clicks it to pick it up, and it is lost after 15 s. The pack's `trickle` drops coins the same way |
| `shoot` | dmg, reload, range?, splash?, damage?, shot look | shoots down its lane; `range` limits how far it sees; `splash` also hits the lanes above and below; `slow` + `slowFor` slow the attacker it hits |
| `melee` | dps, reach, damage? | hurts the nearest attacker in front |
| `trap` | dmg, arm?, damage? | the first attacker to step on it takes the damage; the unit is used up; `arm` = seconds before it works |
| `blast` | dmg, radius, fuse, damage? | goes off `fuse` seconds after placing and hurts everything within `radius` cells, other lanes too; used up |

`damage` is a free word (`shot`, `fire`, `blade`, `trap` by default) that an attacker's `resist` can name.
The loader refuses anything outside fixed ranges and lengths, any ability type or key it does not
know, and any part given in the wrong form; it never silently drops or changes what a pack says.
A unit with a trap does not block (attackers must walk onto it). No wave may be later than 1200 s.

## Look and sound: hints in the pack

    scene  { sky [2 colours], backdrop: hills | village | river | quay }
    music  { seed, tempo 60-180, root (MIDI note 48-69), scale: major | minor | dorian | mixolydian }
    a defender's look: gear (none sheaf bow longbow crossbow pike pot bell hive ladle dice staff), hat (none cap straw hood helmet band)
    an attacker's look: gear (none club axe spear sword sack drum pole), hat

These `look` and `scene` words are the fallback: they are what is drawn when a pack has no art pack,
and what an art pack starts from. A pack that names no scene, music or gear gets defaults (gear is guessed from the unit's abilities; the tune's seed comes from
the pack id). The tune has a calm layer and a drum-and-bass layer that joins when 6 or more
attackers are on the board. `music/*.mid` are the shipped tunes exported as MIDI files (`toMidi(compose(pack.music))`).

## Phones

`phone.js` and `phone.css` are the whole of the phone support, and nothing else knows about phones:
`index.html` loads `phone.js` with one line, and the game starts the same without the two files.
They add a small-screen layout (upright and sideways), a Remove switch, and press-and-hold to remove
a unit. Taps place units and pick coins through the page's ordinary click handling.

    node phone_check.mjs http://127.0.0.1:8842/index.html shots     # touch screens of 390x844, 844x390, 667x375

## Installing as an app

The game can be installed from the browser (a home-screen icon, full screen, plays with no network).
This too is a separate part: `app/` (manifest, icons, `install.js`), `sw.js` (the offline store; it
must sit at the top of the folder), and one marked block and one line in `index.html`.

Browsers only allow installing from an **https** address (or from the device itself). Opened over
plain http from another machine, the game plays but cannot be installed, and says so.

    node app_check.mjs http://127.0.0.1:8842/index.html     # installable, and starts with the network off

When a shipped file changes, raise the number in `CACHE` in `sw.js` so installed copies drop old files.

## Units with their own code

A defender or attacker may carry `code` (text, up to 4000 characters) and `think` (seconds between
calls, 0.2 to 60). The code is written in the unit language of `script.js`, a small language of its
own: it is not JavaScript given to the browser. It can only call the game functions below, every
call has a step limit, and it cannot reach the page or the network. The loader refuses code that
does not compile or names anything unknown. Code that goes wrong during play is switched off for
the day, and the judge calls that pack `broken`.

    function think(me) {                       // Beekeeper: stings the raider nearest the fence, in any lane
      let best = null
      for (let f of foes()) { if (best == null || f.x < best.x) { best = f } }
      if (best != null) { hurt(best, 22, 'sting') }
    }

The game calls: `placed(me)`, `think(me)`, `bitten(me, foe)`, `died(me)`. `me.mem` is the unit's own memory.

| the code may call | |
|---|---|
| `foes()`, `foes_in(row)`, `units()`, `drops()`, `time()`, `rand()`, `rows()`, `cols()` | look at the game |
| `hurt(foe, dmg, type)`, `push(foe, cells)`, `slow(foe, factor, secs)`, `lure(foe, row)` | act on an attacker (`slow` factor 0 holds it, above 1 hurries it; `lure` moves it one lane) |
| `heal(unit, n)`, `harm(unit, n)` | act on a defender |
| `drop(amount)`, `take(drop)` | leave a coin, or take one away |
| `shoot(dmg, type)`, `move(row, col)`, `die()` | the unit itself (`shoot`, `move`: defenders) |
| `spawn(kind, row, x)` | attackers only: bring in another attacker of the pack |
| `spark(row, x, r)`, `say(text)` | show something |
| `len add min max abs floor ceil round sqrt` | helpers |

The stage `odd` uses it for 7 defenders (Apprentice, Briar, Beekeeper, Scarecrow, Bell ringer, Cook,
Dice man) and 3 attackers (Thief, Drummer, Brood). The page lists a pack's unit code under the board.

## The Long Night of Lights (`lights`)

A fourth set, added without touching the engine, the judge, the page or any other pack: one rule pack
(`packs/lights.json`, built from `packs_src/build_lights.py`) and one art pack
(`arts/lights_emberlow.json`, built from `arts_src/build_lights.py`). `?pack=lights` opens it;
`concept.html?pack=lights&art=lights_emberlow` is its concept sheet; `music/lights.mid` its tune.

The town of Emberlow keeps its lights burning through the longest night; the Hush comes up the lane to
put them out. The currency is Wax. **Flames burn their own wax**: their code calls `harm(me, n)` in
`think`, so a candle's life is also its fuel, and the art draws each candle from `me.hp`, shorter at
every tenth burnt.

| defender | cost | what it does |
|---|---|---|
| Chandler | 50 | plain producer: 25 wax every 12 s; does not burn |
| Taper | 100 | plain shooter (20 `flame` / 1.4 s); burns 4 every 5 s, gone in 150 s unless fed |
| Flare | 75 | burns out in under a minute; its shot grows from 15 to 60 as it shrinks; burnt right out (not bitten down) it flashes: 80 `spark` within 1.5 cells |
| Wax pourer | 100 | every 3 s gives 12 to the most burnt flame within one cell (not lanterns, not sparklers) |
| Glass lantern | 50 | plain wall, 450; a gust that meets a lantern first cannot blow at the flames behind it |
| Beacon | 125 | bonfire of 600 that burns 3 a second; its heat does 10 `flame` a second to all within 1.3 cells, it singes its biter, and being the fullest flame it draws the moths |
| Sparkler | 25 | does not block; after 4 s it waits for two creatures within 1.2 cells, then 40 `spark` to all within 1.2 cells; sparklers next to it follow about half a second later, one after another |
| Lamplighter | 150 | every 2 s walks along its column to the lane where the Hush is nearest the town, and shoots 34 `shot` |
| Ember pot | 25 | plain trap: 150 `flame`, hot after 6 s |

| attacker | |
|---|---|
| Hush, Scurry | plain; the Scurry is fast |
| Gust | every 2 s blows 12 off the first flame within 3 cells ahead, unless the first thing in its way is a Glass lantern |
| Dusk-moth | each second flutters one lane towards the fullest flame within 4 cells; takes 1.5 times `flame` |
| Damp | heavy; takes half from `flame`, so it wants `shot` (Lamplighter) or `spark` (Sparkler, a Flare's last flash) |
| Pinch | small; leaps the first thing that would stop it |
| Soot cloud | when it bursts, every light within 1.5 cells loses 30 (and a sparkler goes off) |

What it needed from the engine: nothing new. Things worth knowing when writing such a set: `placed`
and `bitten` are called for defenders only; a unit may write another unit's `mem` (the sparkler's fuse
is passed that way); deaths chain at most 3 rounds in one step, so a chain reaction has to be spread
over `think` calls; art cannot see `mem`, position or time, only `me.hp`, `me.charge`, pose and phase;
the concept sheet shows every unit at full life only. The plain player buys Chandlers, Tapers, Lanterns,
then Lamplighters and Beacons; it never buys Flares, Sparklers or Pourers, and Ember pots only before
the last charge, so those were tried with scripted plans instead.

## Not done

- No screen for a player to describe a story, and no model writing packs. Next step.
- Unit code can only do what the game functions allow. Something outside them (a unit that changes
  the board's size, say) still needs a new game function in `engine.js`.
- The judge is one plain player. It cannot tell a dull pack from a good one, and `field` passes with
  20 of 20 days. It never uses blast units and never misses a coin.
- The art is drawn shapes, not painted pictures (an art pack can now carry pictures; only one small
  test picture is shipped); the music is generated, not composed by a person.
- Art packs cannot change sound, the backdrops' layout (the place is still painted by `scene.js`; an
  art pack recolours it and may add to it), or how effects move, and cannot rename anything: names
  and story belong to the rule pack.
- Still drawn by the game's own code, not by loadable files: the place, the currency, shots, effects
  (dust, sparks, blasts, a flying bee, speed streaks), health bars, banners, and the plain token.

## Kits and art packs

A rule pack says what the units do. An **art pack** says what the set looks like. It is a separate
JSON file, loaded while the game runs, never trusted, and checked as strictly as a rule pack: an
unknown key, a wrong type or a value out of range refuses the whole file, and every problem is named.
A refused art pack changes nothing; the game goes on with the look it had.

- A **kit** is a file of drawing code that knows how to draw figures (see "Kits" below). All unit
  pictures come from a kit, from an art pack's own code, or from a picture file. The game itself
  holds none: a unit that nothing loadable draws, or whose code faults, is a plain token (a disc for
  a defender, a box for an attacker, with the unit's letter).
- An art pack names the rule pack it dresses with `for` and the kit it uses with `kit`. One rule pack
  may have several art packs (skins). A rule pack with none is drawn by the default kit alone
  (`arts/index.json`: `default_kit`), which fits any rule pack; so does a pack loaded from disk.
- Who draws a unit, first that applies: its picture in the art pack; its own code in the art pack;
  the kit's default draw; the token. The concept sheet writes this under every unit
  ("picture", "own code", "kit <id>", "placeholder"), and `window.STATS.sources` lists it.
- The rules never see art: `engine.js`, `judge.js` and `node check.mjs <pack>` run with no art at all.
- The order of work for a new set: write the rule pack; write the art pack's `style` first; open
  `concept.html?pack=<id>&art=<art id>` and look at the whole set on one sheet (palette, every unit in
  every pose, the place, the coin, a card, the banners; "Save as PNG"); then add per-unit drawing
  code where the kit's figure is not enough; then play.

Shipped kits: `kit_storybook` (hand-drawn people with tools, hats and props; the default) and
`kit_critters` (another body plan: birds, a snail, a burrow and a toad defend, bristle-boars attack).
Shipped art packs: `field_storybook` (the default style written out), `field_frostnight` (the same
rules on a snowy night: 6 units drawn by their own code, 1 from a picture, scene code),
`field_critters` (the same rules drawn by `kit_critters`), `ford_crossing`, `harbour_silver` (for
`packs_extra/harbour.json`: load that pack file first), `lights_emberlow` (for `lights`: all 16 units by own code).

`arts/index.json` is `{ "default_kit": "<kit id>", "kits": [ids], "arts": [ids] }`. Kits are loaded
first. With `arts/` empty the game still starts and plays, every unit a token.

### Kits

    {
      "kind": "kit",                     must be "kit"
      "id":   "kit_storybook",           lower-case letters, digits, _ ; starts with a letter; at most 32
      "name": "Storybook people",        text, at most 40 characters
      "note": "...",                     optional text, at most 300
      "code": "function draw_defender(me) { ... }  function draw_attacker(me) { ... }  ..."
    }

- `code` is text of at most 120000 characters in the unit language (see "Drawing code"). It is
  untrusted like all pack code: compiled by the loader, refused if it does not compile or names
  anything unknown, given only the drawing functions, step-limited, and never run as JavaScript.
- **A kit must provide** `draw_defender(me)` and `draw_attacker(me)`, each taking one value. The game
  calls them for every unit that has no code or picture of its own, with the same `me` a unit's own
  `draw(me)` gets. They should draw from `me.look` (`fill gear hat mark shape r plate`), `me.does`
  (what the unit does), `me.shot`, `me.pose`, `me.phase`, `me.hp` and `me.charge`, never from the
  unit's id: a kit must draw any rule pack. A look word a kit does not know should still draw something.
- Any other function in the kit may be called by the own code of an art pack that names this kit, as
  if it were its own (the number of values must match). That is how a unit's code builds on the kit
  instead of starting from nothing. A function of the same name in the unit's code wins, in that
  unit's code only. An art pack whose code calls a function its kit does not have is refused.
- `kit_storybook` offers: `figure(me, o)` the whole figure of this unit in its pose; `o` is a record
  that may change `fill gear hat shape mark plate`, give `hand: [x, y]` (the front hand goes there,
  empty, so the code can draw what it holds) or `shadow: false`. `head(me, x, y, r, o)` a head with
  face, hair and hat; `o`: `{hat, fill, skin, hair, mood, foe}`, mood `calm happy aim strike hurt
  angry` (left out, it follows the pose). `tool(me, kind, x, y, turn)` a hand tool `club axe sword
  spear pole`, grip at (x, y). `kit_critters` offers `figure(me, o)` (`o`: `fill`).
- A kit draws nothing by itself and fits every rule pack: pick "Kit alone: ..." in the Look list.
  Loading a kit file into a running game puts it on at once.
- A unit the kit fails on (too many steps, a wrong value, far outside the box) becomes a token and
  is named under the title; the other units go on being drawn.

### A complete small kit

    {
      "kind": "kit",
      "id": "kit_pegs",
      "name": "Peg dolls",
      "code": "function peg(me, fill) {\n  let bob = me.pose == 'idle' ? wave(me.phase) * 1.5 : 0\n  if (me.pose == 'dead') { alpha(1 - me.phase) }\n  shadow(16)\n  rect(-12, -34, 24, 34, fill, 8)\n  circle(0, -44 + bob, 12, me.c.skin)\n  circle(5, -45 + bob, 1.6, me.c.ink)\n  if (me.look.mark != '') { text(0, -16, me.look.mark, 12, me.c.paper) }\n}\nfunction draw_defender(me) { peg(me, me.look.fill) }\nfunction draw_attacker(me) {\n  let lift = me.pose == 'attack' ? wave(me.phase) * 8 : 0\n  peg(me, dark(me.look.fill, 0.2))\n  stick([10, -20, 26, -40 - lift], me.c.wood, 4)\n}"
    }

Check it with `node check.mjs my_kit.json` (it is drawn against every shipped rule pack), or load it
into a running game with "Load an art file".

### The file

    {
      "id":   "field_frostnight",        lower-case letters, digits, _ ; starts with a letter; at most 32
      "name": "Frost night",             text, at most 40 characters (shown in the Look list)
      "for":  "field",                   the id of the rule pack it dresses
      "kit":  "kit_storybook",           optional; the id of a loaded kit. Left out: the default kit
      "note": "...",                     optional text, at most 300
      "style":     { ... },              optional; the style sheet, see below
      "defenders": { "<defender id>": { ... } },   optional; ids must be defenders of the rule pack
      "attackers": { "<attacker id>": { ... } },   optional; ids must be attackers of the rule pack
      "scene":     { "code": "function draw_scene(me) { ... }" }     optional
    }

The whole file may be at most 600 KB. Every part is optional except `id`, `name`, `for`.
Colours are always `"#rrggbb"` (six hex digits).

### style: the set's style sheet

Every key is optional; what is left out keeps the default value (shown as the default). The kit's
figures, the place and the page's interface all take their colours and proportions from here.

| key | type and range | default | what it does |
|---|---|---|---|
| `palette.ink` | colour | `#3a2719` | every outline and drawn line |
| `palette.skin`, `palette.skin_foe` | colour | `#f6d3a8`, `#d6a47a` | defenders' and attackers' skin |
| `palette.legs`, `palette.legs_foe` | colour | `#6a5038`, `#4a3a34` | trousers; boots are a darker tone of it |
| `palette.metal`, `palette.wood`, `palette.straw` | colour | `#b9bfcc`, `#9a6b3c`, `#e9cd72` | helmets, blades, plate; handles, posts, the fence; straw hats |
| `palette.accent` | colour | `#f2c63c` | buckles, bells, trim |
| `palette.shadow`, `palette.light` | colour | `#2b1a38`, `#fff2c2` | what shaded and lit tones lean towards (`dark()`, `lite()`) |
| `palette.paper` | colour | `#fbf1d6` | speech bubbles and text boards |
| `palette.cloth` | list of 1 to 10 colours | none | the cloth set: defender number n of the rule pack wears colour n (wrapping round) instead of its own `look.fill` |
| `palette.cloth_foe` | list of 1 to 8 colours | none | the same for attackers |
| `palette.hair` | list of 1 to 5 colours | five browns and greys | hair colours |
| `outline` | number 0 to 5 | 2.2 | outline weight; 0 = no outlines |
| `head` | number 0.7 to 1.5 | 1 | head size against the body |
| `build` | number 0.8 to 1.3 | 1 | how broad bodies are |
| `shading` | `flat`, `two_tone`, `bold` | `two_tone` | how far shade and light depart from the base colour |
| `wash` | `{colour, amount 0 to 0.6}` | amount 0 | one tint mixed into every figure (moonlight, sunset) |
| `ground` | `{kind, colours [2]}`; kind: `grass earth stone planks sand snow` | the rule pack's two ground colours; kind read from them | the board and the land around it |
| `time` | `day`, `dawn`, `dusk`, `night` | `day` | sun or moon and stars, the tint over the land, lit windows |
| `weather` | `clear`, `rain`, `snow`, `fog` | `clear` | falling rain or snow, haze, snow on roofs and trees |
| `backdrop` | `{kind, sky [2], far, foliage, water, glow}`; kind: `hills village river quay` | the rule pack's scene | what stands behind the board; `sky` = top and horizon colour, `far` = far mountains, `foliage` = hedges and trees, `water` = river or sea, `glow` = the sun's or moon's light |
| `coin` | `{kind, colour, mark}`; kind: `coin`, `gem`, `sack`; mark: text of at most 2 | gold `coin`, `#f5c93a` | the currency on the board, in the purse and on unit cards (a silver coin is `coin` with a grey colour) |
| `font` | `serif`, `sans`, `slab`, `script`, `mono` | `serif` | banners, numbers, the whole page (installed fonts only) |
| `banner` | `{colour, text}` | `#b8382c`, `#fff3d6` | the "A charge!" ribbon |
| `ui` | `{bg, panel, card, accent, text}` | browns, cream, gold | the page: background, buttons, unit cards, the chosen card and title, text |
| `effects` | `{spark, dust, blast, number}` | cream, cream, orange, white | hit sparks, dust puffs, explosions, damage numbers |

### defenders and attackers: per-unit look

    "defenders": { "<id>": { "fill", "mark", "gear", "hat", "shape", "shot", "code" | "image" } }
    "attackers": { "<id>": { "fill", "r", "plate", "gear", "hat", "code" | "image" } }

At most 10 entries each. All keys are optional. The first group are the same `look` words a rule pack
may give, laid over the rule pack's own:

- `fill` colour of the unit's cloth. `hat`: `none cap straw hood helmet band`.
- defenders: `gear`: `none sheaf bow longbow crossbow pike pot bell hive ladle dice staff`;
  `shape`: `round` (a person), `square` (a plank wall, or a guard behind a tall shield when it has gear),
  `pit`, `barrel`; `mark`: text of at most 2 (the letter on a wall or a tunic).
- attackers: `gear`: `none club axe spear sword sack drum pole`; `r`: size, 8 to 36 (22 = a person);
  `plate`: true or false (a breastplate).
- `shot` (defenders that shoot): `{shape, fill, size 1 to 12, trail}`; shape: `line` (an arrow), `ball`,
  `star`, `shard`; `trail` = colour of what it leaves behind.

A unit may then have **either** `code` (drawing code, below) **or** `image` (a picture, further below).

### Drawing code

A unit's `code` is text of at most 6000 characters in the unit language of `script.js` (the same
small language unit rules are written in; it is not JavaScript). It must define `function draw(me)`.
It may define helper functions of its own, and call the functions of its kit. It can call only those
and the drawing functions listed here; it cannot reach the canvas, the page, the network or the
game. One drawing (a unit's own code and all the kit code it calls) may take at most 40000 steps and
make at most 1500 shapes. Kit code is written in the same language with the same functions.

The language, in short: `let x = 1`, `let a = 1, b = 2` (a name lasts to the end of its function;
declaring it again just sets it), assignment `x = x + 1`, `x += 1` (also `-= *= /=`, on a name, a
field `r.x += 1` or an entry `l[0] += 1`; there is no `++`), `if (..) {..} else {..}`,
`for (let p of list) {..}`, `for (let i = 0; i < n; i += 1) {..}` (the loop's name lasts for the
loop), `while (..) {..}`, `return`, `a ? b : c`, `&& || !`, `== != < <= > >=`, `+ - * / %`, numbers,
`'text'`, `true false null`, lists `[1, 2]` with `list[0]` (at most 400 entries), records `{a: 1}`
with `rec.a`. Statements need no semicolons. Helpers: `len add min max abs floor ceil round sqrt`.
Functions are only `function name(a, b) {..}` at the top; they are not values, calls nest at most 20
deep, and there are no variables outside functions: pass what a function needs.

Added to the language for kits (unit rule code may use them too; every loop turn still counts as a
step): `+= -= *= /=`; the counting `for`; several names in one `let`; declaring a name again; and a
program may be compiled against an earlier one (`compile(src, names, lib)`), whose functions it may
then call. That last one is how an art pack's code calls its kit.

**The unit box.** The feet are at (0, 0). x grows to the right, y grows downwards, so up is negative:
a person's belt is near y = -24, the neck near -40, the top of the head near -68. Draw inside
x -60 to 80, y -110 to 14. **Always draw the unit facing right**; the game mirrors attackers so that
they face left, and scales an attacker by its `r` / 22. A drawing that reaches more than 20 units
outside the box is refused by the art check (50 for the `dead` pose).

**Drawing code is not called every frame.** It is called once for each (unit kind, pose, phase step)
and, only if the code reads them, each step of `me.hp` and `me.charge`; the shapes it makes are
recorded, and the recording is replayed. Between two phase steps the game blends the two recordings
(every number in them, when they are the same shapes in the same order), so 32 steps move smoothly;
where the shapes differ (a blink, a tool that appears) it switches at the half-way point. Recordings
are made when first needed, not all at once. So the picture may depend only on `me`, and should
move by changing numbers, not by adding or removing shapes. `me` cannot be changed.

Whatever drew a unit, the game adds by itself: the shake and white flash of a hit, the squash of a
unit being placed, the fade of a fall, the red tint of a unit that cannot be afforded, and for
attackers the mirroring and the scaling by size.

| in `me` | |
|---|---|
| `me.pose` | `'idle'`, `'attack'` (it is acting: shooting, striking), `'glad'` (a defender that has just made a coin; draw it as idle if you have nothing better), `'hurt'`, `'walk'` (attackers), `'dead'` (it is falling or gone; the game fades it, you draw the fall) |
| `me.phase` | 0 to 1 through the pose, in steps of 1/32 (0 and 1 are both asked for). idle (3.2 s a turn) and walk loop, an attacker's attack loops once per blow, so draw the same at 0 and at 1; a defender's attack, glad, hurt and dead run once from 0 to 1. A hurt attacker keeps its stride: its phase is the walk's |
| `me.hp` | 0 to 1 in steps of 0.1 (rounded down): how much life is left |
| `me.charge` | 0 to 1 in steps of 0.125: a shooter's reload, a trap's arming (1 = armed), a keg's fuse |
| `me.side`, `me.kind`, `me.name`, `me.facing` | `'defender'` or `'attacker'`; the unit's id; its name; 1 or -1 |
| `me.look` | `{fill, gear, hat, mark, shape, r, plate}` as dressed |
| `me.does` | what the unit does by the rules, a list of ability names such as `['shoot']`, `['produce']`, `['block']`, `['trap']`, `['blast']`, `['melee']`; empty for most attackers |
| `me.shot` | `{shape, fill, size}` of what a shooter shoots, or `null` |
| `me.hairs` | the style's hair colours, a list of 1 to 5 |
| `me.c` | colours by name: `fill` (this unit's cloth), `ink skin legs metal wood straw accent shadow light paper` (skin and legs are already this side's), `ground sky coin banner` |
| `me.style` | `{outline, head, build, time, weather, ground}` |
| `me.box` | `{l: -60, r: 80, t: -110, b: 14}` |

| drawing function | |
|---|---|
| `circle(x, y, r, fill)` | a filled circle with the style's ink outline |
| `ellipse(x, y, rx, ry, fill, turn)` | `turn` in degrees, optional |
| `rect(x, y, w, h, fill, round)` | x, y = its top left corner; `round` = corner radius, optional |
| `poly(points, fill)` | a closed shape with straight edges; `points` = `[x0, y0, x1, y1, ...]`, 2 to 64 points |
| `blob(points, fill)` | a closed smooth shape passing near its points (3 to 64): bodies, cloaks, flames |
| `line(points, colour, width)` | an open line with round ends and no outline |
| `stick(points, colour, width)` | an open line with an ink outline: handles, poles, legs |
| `arc(x, y, r, from, to, colour, width)` | part of a circle's edge; degrees, 0 = to the right, 90 = down |
| `path(steps, fill, width, colour, round)` | a free shape. `steps` is a flat list of letters and numbers (at most 400 entries): `'M', x, y` start; `'L', x, y` line to; `'Q', cx, cy, x, y` curve; `'C', ax, ay, bx, by, x, y` double curve; `'A', x, y, r, from, to` part of a circle (degrees); `'O', x, y, r` a circle; `'E', x, y, rx, ry, turn` an ellipse; `'R', x, y, w, h, round` a box; `'Z'` close. It is filled with `fill` (or `null`), then lined `width` wide (0 = no line; this width is exact, the style's outline is not applied) in `colour` (`null` = the ink colour); `round` true = round ends and corners |
| `clip(steps)` | after a `push()`: until the matching `pop()` only what lies inside this shape is painted (stripes on a barrel, cracks on a wall) |
| `coin(x, y, r)` | the style's currency |
| `rgb(colour)` | `[r, g, b]`, each 0 to 255: to pick something by a colour |
| `text(x, y, text, size, colour)` | at most 24 characters, centred |
| `limb(x0, y0, x1, y1, width, colour)`, `hand(x, y, colour)` | an arm or leg with its outline; a hand |
| `shadow(width)` | the soft shadow on the ground under the feet; draw it first |
| `outline(width)` | the outline weight of the shapes that follow; `outline(0)` = none, `outline(null)` = the style's |
| `alpha(a)` | how solid the shapes that follow are, 0 to 1 |
| `push()`, `pop()`, `move(x, y)`, `turn(degrees)`, `scale(sx, sy)` | move, turn or scale what follows; `push` remembers and `pop` restores (also outline and alpha) |
| `dark(colour, amount)`, `lite(colour, amount)`, `mix(a, b, amount)` | a shaded tone, a lit tone (towards the style's shadow and light; amount 0 to 1, 0.3 if left out), a blend; each returns a colour |
| `sin(degrees)`, `cos(degrees)`, `wave(phase)`, `lerp(a, b, t)` | `wave(p)` = sin of p turns: `wave(me.phase)` swings between -1 and 1 once per loop |

`fill` is a colour or `null` (outline only). A colour is `'#rrggbb'` or `'#rgb'`; colour names do not work.

There are no figure functions among these: figures come from the kit (`figure`, `head`, `tool` in
`kit_storybook`, see "Kits").

Code that fails while drawing (a wrong value, too many steps, too many shapes) is stopped; that unit
is a plain token from then on and the fault is listed under the title and in
`window.STATS.artErrors`. When a look is put on, the page draws every unit in every pose once, a
unit at a time between frames, so faults show soon and not in the middle of a day, and the page
never stops to do it.

### Scene code

`scene.code` (at most 8000 characters) must define `function draw_scene(me)`. It runs once, after the
place is painted, and may add to it (at most 80000 steps, 3000 shapes). Coordinates are
board pixels: (0, 0) is the top left of the board picture. It has the same drawing functions, and:

- `me`: `{w, h, horizon, rows, cols, time, weather, ground, c}`; `me.c` has `ink metal wood straw accent shadow light paper skin ground ground2 sky sky2 coin banner`
- `spot(col, row)` returns `[x, y, k]`: where that place of the board is on the picture and how large things are drawn there (k is about 0.8 at the far edge, 1 at the near edge). Columns run 0 to `me.cols`, rows 0 to `me.rows`; places beside the board work too (`spot(-1, 2)`, `spot(me.cols + 1.5, 4)`).
- `rand()` returns 0 to 1, the same series every time.
- It may call its kit's functions too, where they make sense without a unit.

### Pictures

    "image": { "src": "snow_wall.png", "w": 144, "h": 160, "cols": 3, "feet": [72, 142], "scale": 0.46,
               "frames": { "idle": [0, 1], "hurt": [1, 1], "dead": [2, 1] } }

- `src`: a file name (lower-case letters, digits, `_`, ending `.png` or `.webp`) of a file lying
  next to the art pack in `arts/`, or a `data:image/png;base64,...` / `data:image/webp;base64,...`
  URL of at most 300000 characters. Nothing else: no paths, no other sites.
- The picture is a sheet of equal frames, `w` by `h` pixels each (4 to 512), `cols` to a row (1 to
  16, default 1), numbered from 0 along the rows.
- `feet`: `[x, y]` in a frame where the unit stands (default: bottom middle). `scale`: unit-box units
  per pixel, 0.1 to 8 (default 1). Draw defenders facing right and attackers facing LEFT: a picture
  is not mirrored.
- `frames`: for each pose `[first frame, how many]`; `idle` is needed, any other pose left out uses it.
- A picture that cannot be read, is larger than 4096 px, or is too small for its frames is dropped
  and the unit is a token. While a picture is still loading, the kit draws the unit.

### A complete small example

    {
      "id": "ford_dusk",
      "name": "Dusk at the ford",
      "for": "ford",
      "kit": "kit_storybook",
      "style": {
        "palette": { "ink": "#2a2238", "shadow": "#2a1a48", "light": "#ffd9a0", "accent": "#ffb040",
                     "cloth": ["#c8843a", "#3f8a8a", "#a8a8b8", "#c0503a", "#3a3040"] },
        "outline": 2.6, "head": 1.1, "shading": "bold",
        "wash": { "colour": "#ff9a5a", "amount": 0.1 },
        "ground": { "kind": "sand", "colours": ["#c9b07a", "#d3ba86"] },
        "time": "dusk", "weather": "clear",
        "backdrop": { "kind": "river", "sky": ["#5a5a9a", "#ffb48a"], "water": "#4a6a9a", "glow": "#ffd0a0" },
        "coin": { "kind": "sack", "colour": "#c9a568" },
        "font": "slab",
        "banner": { "colour": "#8a3a2a", "text": "#ffeed0" },
        "ui": { "bg": "#241c2c", "panel": "#7a4a3a", "card": "#f0e0c8", "accent": "#ffb040", "text": "#eadcc8" }
      },
      "defenders": {
        "spearman": { "hat": "helmet" },
        "firepot": { "gear": "pot", "shot": { "shape": "ball", "fill": "#ff9a3a", "size": 6, "trail": "#ffd27a" } },
        "pit": { "code": "function draw(me) {\n  let c = me.c\n  let open = me.charge >= 1 ? 1 : 0.4\n  if (me.pose == 'dead') { alpha(1 - me.phase) }\n  ellipse(0, -3, 30, 11, dark(c.ground, 0.2))\n  ellipse(0, -2, 23 * open, 7.5 * open, '#1c1420')\n  for (let x of [-14, -5, 5, 14]) { poly([x - 3, -3, x, -3 - 12 * open, x + 3, -3], c.paper) }\n}" }
      },
      "attackers": {
        "rider": { "gear": "spear", "hat": "band" },
        "brute": { "code": "function draw(me) {\n  let c = me.c\n  let w = me.pose == 'walk' ? wave(me.phase) : 0\n  let sw = me.pose == 'attack' ? wave(me.phase) : 0\n  if (me.pose == 'dead') { move(me.phase * 8, 0) turn(me.phase * 70) }\n  shadow(26)\n  rect(-15 - w * 4, -16, 12, 16, c.legs, 4)\n  rect(3 + w * 4, -16, 12, 16, c.legs, 4)\n  blob([-24, -12, -28, -44, -12, -66, 12, -66, 26, -44, 22, -12, 0, -8], c.fill)\n  outline(0)\n  blob([4, -14, 8, -60, 20, -44, 18, -16], lite(c.fill, 0.3))\n  outline(null)\n  head(me, 8, -62, 11, {foe: true})\n  push() move(28 + sw * 8, -26 - sw * 14) turn(25 + sw * 55) tool(me, 'club', 0, 0, 0) pop()\n  limb(12, -46, 28 + sw * 8, -26 - sw * 14, 9, dark(c.fill, 0.15))\n  hand(28 + sw * 8, -26 - sw * 14, c.skin)\n}" }
      }
    }

Check it with `node check.mjs my_art.json`, look at it with the concept sheet (put the file in
`arts/` and its id in `arts/index.json`), or load it into a running game with "Load an art file".

### In the page

`window.STATS.art` is the id of the art pack in use (`''` = none), `STATS.kit` the kit that draws,
`STATS.look` the choice (`an art id`, `kit:<id>` or `tokens`), `STATS.sources` who draws each unit
(`picture`, `code`, `kit`, `placeholder`), `STATS.arts` and `STATS.kits` the ids loaded,
`STATS.artErrors` what was refused or became a token. `window.GAME.setArt(x)` puts a look on the
running day: an art pack id, `'kit:<id>'` (that kit alone), `'tokens'` (no art) or `''` (the default
kit alone). `window.GAME.admitArt(rawData, name)` checks raw art-pack or kit data as the file loader
does.
