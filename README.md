# Lane defense engine

One engine, many levels. The engine knows the rules of a lane defense game and nothing about any one
level; a level is a data file that the engine loads, checks and plays. This repository keeps the two
apart.

![The level Hold the Jade Gate, played by the engine](levels/jade_gate/screenshots/2_battle.png)

| Folder | What it holds |
|---|---|
| `engine/` | The engine as its author left it on 20 December 2026: the rules, the judge, the page, the unit language, the drawing kits, the Android app, the tests, and the four levels that ship with it. **Not one file in it was changed for this repository.** |
| `levels/` | Levels, each in a folder of its own: the level file, a README, screenshots. Nothing in here needs a change to the engine. |
| `tools/` | Small scripts to check, serve, play and measure a level. |
| `docs/` | `TEST_REPORT.md`: what was found when the engine was tested, with its evidence. |

## The idea

A level, which the engine calls a *pack*, is one JSON file. It names the defenders and what each can do,
the attackers, the waves, the currency, the board, the story, and a few hints for the look and the tune.

The engine holds only what is true for every level:

- **The rules** (`engine/engine.js`). A defender is a list of at most four abilities, and there are five:
  `produce`, `shoot`, `melee`, `trap` and `blast`. The engine also checks a level when it is loaded: every
  number has a range, and anything it does not know refuses the whole file, naming what is wrong.
- **The judge** (`engine/judge.js`). A plain player plays ten days of a level and says whether it is
  playable, too hard, too easy, a level with no threat, or broken.
- **The unit language** (`engine/script.js`). A level may give a unit its own small program. It is a
  language of the engine's own, never JavaScript, and it can only call what the game hands it.
- **The page** (`engine/index.html`) and the drawing code.

What a level looks like is a separate file again, an *art pack*, drawn by a *kit*. Without one, the
default kit draws every unit from the hints in the level.

The level in `levels/jade_gate/` was written to put this to the test. It was loaded, judged, drawn and
played to a win by the engine, and the engine was not changed in any way to make that happen.

## Play

The page loads modules and fetches files, so it has to be opened over http.

1. Serve the engine from the root of this repository:

       node tools/serve.mjs engine 8842

   or, with nothing but Python, `cd engine` and `python3 -m http.server 8842 --bind 127.0.0.1`.

2. Open `http://127.0.0.1:8842/index.html`. The four levels that ship with the engine are offered.

3. To play a level from `levels/`, either click **Load a pack file** and choose its JSON, or name it when
   the server starts, so that the page offers it with the others:

       node tools/serve.mjs engine 8842 --pack levels/jade_gate/jade_gate.json

   `index.html?pack=jade_gate` then opens it directly.

There is also an Android app: `engine/android/` wraps the page in a WebView and `engine/dist/lane-defense.apk`
is a built copy. It holds only the levels that ship with the engine.

## Add a level

1. Write `levels/<name>/<name>.json`. Start from `levels/jade_gate/jade_gate.json` or
   `engine/packs/ford.json`; the keys are listed in `engine/README.md` under "What a pack holds".
2. Check it. This loads it and plays ten days of it:

       node engine/check.mjs levels/<name>/<name>.json

3. Look at it and play it. Serve the engine, load the file in the page, or let the script play a day with
   real key presses and mouse clicks and save screenshots into the level's folder:

       node tools/play.mjs "<msedge.exe>" http://127.0.0.1:8842/index.html levels/<name>/<name>.json levels/<name>/screenshots 4

4. Write a short README next to it, as `levels/jade_gate/README.md` does.

A level in `levels/` is loaded into the page each time you play. To make it one of the levels the page
starts with, its file has to be in `engine/packs/` and its name in `engine/packs/index.json`. That is the
one step that touches the engine folder; `tools/serve.mjs --pack` does the same for one running server
without touching it.

## Tools

All in `tools/`, all run with Node 22 or later from the root of this repository, and none of them changes
the engine folder.

| Script | What it does |
|---|---|
| `daylog.mjs` | The judge's result for one level, day by day: which days are lost and when |
| `serve.mjs` | A read-only static server for the engine; `--pack <file>` adds a level to the list the page starts with |
| `headless.mjs` | Opens the page in a headless Edge of its own and sends it real input |
| `play.mjs` | Plays one day of a level with real key presses and mouse clicks, and saves three screenshots |
| `probe.mjs` | Measures the page's height in a 1280 × 800 window and checks what a click does after a won day |

    node tools/daylog.mjs  engine levels/jade_gate/jade_gate.json 30
    node tools/serve.mjs   engine 8842 --pack levels/jade_gate/jade_gate.json
    node tools/play.mjs    "<msedge.exe>" http://127.0.0.1:8842/index.html levels/jade_gate/jade_gate.json <out folder> 4
    node tools/probe.mjs   "<msedge.exe>" http://127.0.0.1:8842/index.html <out folder>

`play.mjs` and `probe.mjs` were tried with Microsoft Edge 159 only. They use a temporary browser profile
that is removed afterwards, muted, and never touch the browser you use.

## Tests and the test report

The engine's own suite, without a browser:

    cd engine && node test.mjs        # 254 checks

What was found when the engine was tested, with eight findings and how to repeat each check, is in
`docs/TEST_REPORT.md`.

## Status

- The engine has no license yet.
- `engine/` is the folder `lane_defense_v2` of the machine it was made on, complete: 38 MB, of which 37 MB are the screenshots in `engine/shots/`. `engine.js` has MD5 `b270f4ad47157cc6c709343d098f78ea` and `judge.js` `146c2b157ab1e0d1d3c7586db6189d1b`.
- Four earlier attempts at the same game (`lane_defense` and three looks) stay on that machine; they are
  not part of this repository.
