# Hold the Jade Gate

A level for the [Lane defense engine](../../README.md), written as one data file. Nothing in the engine,
the judge or the page was changed to make it, and it carries no unit code and no art pack: the engine's
default kit draws every unit from the `look` words in the file.

> Dusk at the Jade Gate, the last pass before the desert. The caravans pay in jade to keep it shut.
> Raiders come up the pass: shield men shrug off arrows, climbers cross the wall, and the war ram
> cares little for spears.

![The level in play](screenshots/2_battle.png)

## Files

| File | What it is |
|---|---|
| `jade_gate.json` | The level. This is the only file the engine needs. |
| `screenshots/` | `1_start.png`, `2_battle.png`, `3_end.png`: one day played in the engine's page with real key presses and mouse clicks |
| `drafts/jade_gate_draft1.json` | The first draft, before the balance change described below. Kept as evidence, not meant to be played |
| `balance_sweep.mjs` | The comparison of the first draft with five changes to it, made with the engine's own judge |

## Play it

From the root of the repository, with the engine served over http (see the top-level README):

1. **Load it into a running page.** Click **Load a pack file** and choose `levels/jade_gate/jade_gate.json`.
   The engine checks the file and plays ten days with its plain player before it offers the level (a few
   seconds), then starts it.
2. **Offered with the engine's own levels.** Start the server with the level named:

       node tools/serve.mjs engine 8842 --pack levels/jade_gate/jade_gate.json

   and open `http://127.0.0.1:8842/index.html?pack=jade_gate`.

## Check it

    node engine/check.mjs levels/jade_gate/jade_gate.json
    levels/jade_gate/jade_gate.json: playable: the plain player wins 10 of 10 days; undefended it is lost at 51 s; units lost 18%
       plain build order: cutter×2@col0, guard×5@col4, cutter×5@col0, netter×5@col3, archer×5@col2, firepot×5@col1, rockfall×5@col6

Over more days the same file gives 59 wins in 60. An empty board is lost at 51 s on the clock, half a
minute after the first jackal arrives.

## The level

- **Board:** 5 lanes, 9 columns. **Currency:** jade. 200 to start, 25 more falls every 10 s.
- **A day:** 108 raiders in four phases, two surges and a last charge; it lasts about five minutes.
  Raiders come from the right; one past the left edge loses the day.
- **Scene and tune:** a dusk sky over hills (hints in the file; the kit and `scene.js` do the drawing), a
  slow minor tune (seed 9127, 96 bpm, root D).

| Defender | Cost | Life | What it does |
|---|---|---|---|
| Jade cutter | 50 | 60 | Cuts 25 jade every 10 s; the jade lies on the board until it is picked up |
| Pass archer | 100 | 60 | Shoots down its lane: 20 every 1.4 s |
| Gate guard | 75 | 300 | Blocks the lane and stabs: 30 a second, 1.2 cells ahead |
| Net thrower | 125 | 60 | Sees 4.5 cells ahead; 8 of damage and the raider moves and bites at half speed for 4 s |
| Fire pot | 150 | 60 | Burns 3 lanes at once: 30 every 3 s within 1.2 cells, as `fire` |
| Rockfall | 25 | 1 | One use: the first raider to step on it takes 150. Ready 6 s after it is set; does not block |

| Raider | Life | Speed | Bite | What to know |
|---|---|---|---|---|
| Jackal | 60 | 0.32 | 12 | Comes first and all day |
| Horse raider | 90 | 0.52 | 20 | Fast; outruns a line that is not finished |
| Shield man | 220 | 0.20 | 25 | Arrows (`shot`) only do 40 %: it wants the guards' blades or fire |
| Wall climber | 110 | 0.40 | 20 | Leaps the first thing that would stop it, once, and bites what stands behind |
| War ram | 520 | 0.15 | 55 | Blades only do 50 %: it wants arrows and fire |
| Warlord | 900 | 0.14 | 70 | Blades and fire only do 50 %: it wants arrows, and nets to hold it still |

| When | What comes |
|---|---|
| 22–70 s, every 9 s | Jackals |
| 70–120 s, every 5 s | Jackals, horse raiders, one shield man in five |
| 118 s | A surge of 12: jackals and horse raiders |
| 120–180 s, every 3.5 s | Jackals, horse raiders, shield men, climbers |
| 176 s | A surge of 16: shield men, horse raiders, climbers, one or two rams |
| 180–235 s, every 2.6 s | All of them, one ram in eight |
| 240 s | The last charge, 24 in 13 s: shield men, climbers, rams and a few warlords |

**How it is meant to be played.** Two jade cutters, then close the gate: a guard in every lane before the
first shield man arrives. Archers behind them for the rams and the climbers that get past. Fire pots
behind the archers: they are the answer to a lane full of shield men. Nets hold the warlords still.

## Balance, and how it got there

The first draft gave 175 jade at the start, a guard cost 100 and a cutter worked every 11 s. The judge
called it `playable`, but the plain player won only half of its days:

| Days played | First draft | This version |
|---|---|---|
| 10 (`check.mjs` default) | 5 wins of 10 | 10 of 10 |
| 30 | 19 of 30 | not measured |
| 60 | 32 of 60 | 59 of 60 |
| Units lost by the plain player | 22 % | 18 % |

Changing only the economy (200 at the start, a guard at 75, a cutter every 10 s) fixed it. Making the
raiders weaker on top of that did not change the number of wins at all, so the raiders were left as
designed. The whole comparison is in `balance_sweep.mjs`:

    node levels/jade_gate/balance_sweep.mjs engine levels/jade_gate/drafts/jade_gate_draft1.json 60

A day of this level was then played twice in the engine's page with real input (number keys to pick a
card, mouse clicks on cells and coins), by a plain plan a person might follow. Both days were won, 108 of
108 raiders beaten, in 292 s and 285 s of play, without losing a unit.

What the judge cannot say is how hard it feels to a person. Its plain player follows one fixed order of
building, never buys blast units, and lays traps only shortly before the last charge, so these numbers
are a floor, not a review.

## Tested with

The engine as it is in `engine/` (`engine.js` MD5 `b270f4ad47157cc6c709343d098f78ea`, `judge.js`
`146c2b157ab1e0d1d3c7586db6189d1b`). What was found while testing the engine itself is in
`docs/TEST_REPORT.md`.
