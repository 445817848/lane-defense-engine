# Lane defense engine — test report

**Project:** `lane_defense_v2`, "Lane defense engine with story packs"
**Where it was taken from:** `/local/pan/gamer/game/ideas/lane_defense_v2` on `sh.linux`, copied on 21 December 2026. It is in `engine/` of this repository, unchanged. The folder is untracked in that other repository, so there is no commit id; the checksums of the files tested are in section 6.
**Tested:** 21 December 2026, on Windows 11, by an AI assistant (ZCode) working for the project owner.

Severity: **Medium** = the result of a check can be read the wrong way; **Low** = portability, documentation, or wording; **Info** = a note, nothing to fix.

## 1. Summary

The engine was tested in three ways: by running its own test suite and pack checker, by giving it a stage it had never seen (written for this test as one data file, `jade_gate.json`) and playing that stage in the page with real key presses and mouse clicks, and by installing its Android APK in an emulator and playing there.

**No defect was found in the rules, the pack loader or the unit language.** The promise of the project held: a stage is one data file. The new stage was loaded, judged, drawn by the default kit and played to a win, with no change to any code.

The findings are about what the judge's verdict means, and about portability and documentation:

| # | Severity | Finding |
|---|---|---|
| 1 | Medium | `playable` is given to any stage the plain player wins 40 % of its days with, so the word says less than it seems |
| 2 | Medium | The verdict follows the plain player's fixed order of building more than the strength of the raiders |
| 3 | Low | Three check scripts that need a browser run only on the machine they were written on |
| 4 | Low | The Android app is shipped but not documented, and its build script is pinned to two exact SDK versions |
| 5 | Low | The status line calls the day's seed a day number ("Day 75708") |
| 6 | Low | In the Android emulator one tap on a stage tab did not register. Seen once, not reproduced |
| 7 | Info | In a 1280 × 800 window the page is 49 px taller than the window |
| 8 | Info | Every start of the page plays 10 days of every stage before the first one can be shown |

## 2. What was tested

| Area | How | Result |
|---|---|---|
| Test suite | `node test.mjs` on Windows, Node 22 | 254 checks, all passed, exit code 0 |
| Pack checker | `node check.mjs` on the four shipped stages and on the new one | All `playable` (numbers below) |
| Loader | A copy of the new stage with one unknown key added | Refused, the key named, exit code 1 |
| A stage the engine has never seen | `jade_gate.json`: 6 defenders, 6 attackers, 108 raiders in a day, no unit code, no art pack | Loaded. Judged `playable` in the page and on the command line. All 12 units drawn by the default kit from their `look` words, no art errors |
| Real input | Number keys pick a card, mouse clicks place units and pick up coins, in a headless Edge driven over its debugging port | Two full days played and won, 108 of 108 raiders, no script errors |
| Rules the new stage uses | Produce, shoot (with range, splash and slow), melee, trap, leap, resist, phases, surges, last charge | Nothing contrary to the README was seen. The rules themselves are covered by the project's own suite |
| Winning and losing | A day won and a day lost, in the page and in the emulator | Banners and hints correct (section 4) |
| Android app | `dist/lane-defense.apk` in an Android 16 (API 36) x86_64 emulator | Installed, started in landscape, touch placed units, a whole day played. Three of the four shipped stages were opened |

`check.mjs` on the shipped stages, 10 days each:

| Stage | Plain player's wins | Units lost |
|---|---|---|
| `field` | 10 of 10 | 31 % |
| `ford` | 10 of 10 | 12 % |
| `odd` | 7 of 10 | 24 % |
| `lights` | 8 of 10 | 40 % |
| `jade_gate` (new) | 10 of 10 | 18 % |

## 3. Findings

### 1. `playable` says less than it seems — Medium

The judge plays 10 days with its plain player and calls a stage `playable` when it wins at least 4 of them (`judge.js`: fewer than `Math.ceil(days * 0.4)` wins means `too hard`). A stage the plain player loses half the time gets the same word as one it never loses. Two of the shipped stages, `odd` and `lights`, are in that band themselves.

Evidence: the first draft of the new stage (175 jade at the start, a guard at 100, a jade cutter every 11 s).

| Days played | Plain player's wins | Verdict |
|---|---|---|
| 10 (`check.mjs` default) | 5 of 10 | playable |
| 30 | 19 of 30 | playable |
| 60 | 32 of 60 | playable |

Six of those 60 days were lost 83 s into the day, early in the game.

To repeat: `node engine/check.mjs levels/jade_gate/drafts/jade_gate_draft1.json`, then the same with `--days 60`.

The page does print the reason ("the plain player wins 5 of 10 days"), so the number is there. The problem is the word and the small sample: with 10 days, anything from 40 % to 100 % reads the same.

Suggestion: judge more days by default in `check.mjs` (it already takes `--days`), and let the verdict name the difference, for example `playable` from 8 of 10 up and `hard` below that.

### 2. The verdict follows the order of building, not the raiders — Medium

Six changes were tried on the first draft, each on top of the ones before, 60 days each (`levels/jade_gate/balance_sweep.mjs`):

| Change | Wins of 60 | Units lost |
|---|---|---|
| None (first draft) | 32 | 22 % |
| Economy only: 200 jade at the start, a guard at 75, a cutter every 10 s | 59 | 18 % |
| And a softer middle: climbers 90 life, shield men take half of arrows, phase 3 every 4 s | 59 | 17 % |
| And a softer last charge: fewer rams and warlords | 59 | 12 % |
| And the second surge later and smaller | 59 | 11 % |
| And warlord 800 life, ram 480 | 59 | 10 % |

One change to the economy moved the result from half the days to all but one. Four changes that a player would feel, weaker raiders and fewer of them, did not move it at all; they only lowered the units lost. So the verdict mostly measures whether a stage's economy fits the order in which the plain player builds: producers in column 0, then the blocker with the most life for its cost in the middle, then shooters behind.

The README says the judge "cannot tell a dull pack from a good one". This shows it also cannot tell a hard stage from an economy that is one step too slow for its order.

Related, and already written in the README: the plain player never buys blast units and lays traps only shortly before the last charge. A stage whose answer to a raid is a powder keg is judged without it.

Suggestion: judge each stage with a second player that builds in another order (archers first, or one shooter in every lane before any blocker) and report both results, or say in the verdict which player was used.

### 3. Three check scripts run on one machine only — Low

`shot.mjs`, `phone_check.mjs` and `app_check.mjs` load Playwright from a folder on one machine:

    const { chromium } = require('/home/startcloud/sh-work/newui/e2e/node_modules/playwright-core')

On any other machine all three stop at once:

    Error: Cannot find module '/home/startcloud/sh-work/newui/e2e/node_modules/playwright-core'
    code: 'MODULE_NOT_FOUND'

The README gives the commands for all three without naming the dependency. So the screenshots, the phone layouts and the check that the game is installable and starts offline cannot be repeated by anyone else, and were not repeated in this test.

To repeat: run `node shot.mjs <out folder>` on any machine other than the one in the path.

Suggestion: take the path from an environment variable or from a `package.json` in the game folder, and name the dependency in the README.

### 4. The Android app is not documented, and its build is pinned — Low

`android/` and `dist/lane-defense.apk` are in the folder. The README does not mention either: the words "android" and "apk" do not appear in it. A reader does not learn that the game already runs as an app: one WebView activity that serves the game's files from inside the APK under a made-up https address, never goes online, asks for no permission, and needs Android 7.0 or later.

`android/build_apk.sh` uses exactly `build-tools/34.0.0` and `platforms/android-34` (line 7). On a machine with other versions it stops at the first missing tool. The machine used for this test has build-tools 35.0.0 and 36.0.0 and no android-34, so the APK was not rebuilt here; the built one was tested.

Suggestion: a short README section on the app, and a version the script takes from two variables, with the present ones as defaults.

### 5. "Day 75708" is a seed — Low

`index.html` line 119: `let seed = Number(q.get('seed')) || (Date.now() % 100000)`. The number in the status line after a day, "Day 75708: 108 of 108 beaten in 285 s", is that seed: the clock, modulo 100000. It is not a count of days, and it is different at every start unless `?seed=` is given. A player may take it for a day counter that is broken. The line can be seen in `levels/jade_gate/screenshots/3_end.png`.

Suggestion: call it what it is ("Seed 75708"), or count the days of one visit and keep the seed for `?seed=`.

### 6. One tap on a stage tab did not register in the emulator — Low, seen once

In the Android emulator, right after a day was lost, a tap on the stage tab "The odd company" did nothing: the screen still showed the end of the day. A tap on "The Long Night of Lights" 14 s later changed the stage, and a tap on "The odd company" after that worked as well. The other two taps on stage tabs in that session worked at once.

It did not happen again and was not seen in the desktop browser. I could not tell whether the page received the first tap. The tabs are the topmost things on the screen, the app is full screen, and Android may have taken that touch for itself.

To repeat: play a day to a loss in the emulator and tap another stage tab at once.

### 7. In a 1280 × 800 window the page is taller than the window — Info

The page is 849 px tall in a 1280 × 800 window (`tools/probe.mjs`). The board fits, but the help line under it ("Pick a unit (or press its number)…") is below the window, and the page scrolls. It fits in 1000 px. The page is made for landscape screens and is right for them; this is a note for desktop windows only. Screenshot: `evidence/layout_1280x800.png`.

### 8. Every start plays 10 days of every stage first — Info

Before the first stage can be shown, the page loads every stage in `packs/index.json` and plays 10 days of each in a worker. That is the price of never trusting a file, and it is the right default.

Measured: 2.6 to 3.9 s for four and five stages on a desktop. In the emulator the first drawing came 7.3 s after launch (`logcat`: "Displayed game.lanedefense/.MainActivity … +7s338ms"), but that was the emulator's first start, while its own system processes were failing to answer, so it is not a clean number.

Suggestion, if starts on phones turn out to feel slow: keep the verdict of a stage with a hash of its file, and play the days only when the file changes.

## 4. Checked and found working as designed

- **The loader refuses what it does not know, and says what.** One unknown key added to a good stage gave: `defenders.archer.abilities[0].typo_key: is not a known key (known: type, dmg, reload, range, splash, slow, slowFor, damage, shot)`.
- **A stage is one file.** The new stage reached the page by `GAME.admit` (the call behind "Load a pack file"), as an entry of `packs/index.json`, and through `check.mjs`. All three gave the same verdict.
- **The default kit draws what it has never seen.** All 12 units of the new stage were drawn from their `look` words alone; `window.STATS.artErrors` stayed empty.
- **Real input works as the page describes.** Number keys pick a card. A click on a cell places the unit, and the first one starts the day. A click on a coin picks it up before anything is placed under it.
- **The end of a day says what to do.** After a win the banner reads 'Click to go on to "Hold the ford"', and a click on the board does that (`evidence/won_before_click.png`, `evidence/won_after_click.png`). After the last stage it reads 'Press "New day" to play again'. After a loss it reads 'Press "New day" to play again' under a red banner (`evidence/android_emulator_day_lost.png`).
- **The Android app is the same game.** It needs no network and asks for no permission, and it ran a whole day in the emulator (`evidence/android_emulator_start.png`, `evidence/android_emulator_lights_stage.png`).

## 5. Not tested

- Sound and music: every run was muted.
- Unit code in play. The unit language (`script.js`) is covered only as far as the project's own suite covers it. No stage with unit code was written for this test.
- Art packs and kits other than the default kit, again only through the project's own suite.
- `shot.mjs`, `phone_check.mjs` and `app_check.mjs`: they cannot run here (finding 3). So the phone layouts and installing as an app were not checked.
- The fourth shipped stage, "Hold the ford", in the emulator.
- A real phone.
- How hard any of this feels to a person.

## 6. Environment and versions

Files tested, by MD5:

| File | MD5 |
|---|---|
| `engine.js` | `b270f4ad47157cc6c709343d098f78ea` |
| `judge.js` | `146c2b157ab1e0d1d3c7586db6189d1b` |
| `script.js` | `173224c4a355f1a31a90c3592bba7990` |
| `index.html` | `46fbb089f76e750ad5c7981faa36d692` |
| `test.mjs` | `aa947836ae5370aa85ac3e7961935a1e` |
| `check.mjs` | `65dc860606a1aca059c2596d49265cf7` |
| `README.md` | `9538fc082d23d4a20d3f2625a375b418` |
| `dist/lane-defense.apk` | `1c26b3c54867d8b0f054723f1672f819` |

- Windows 11, build 26300. Node v22.19.0. Microsoft Edge 159.0.4402.55, run headless.
- Android emulator 36.1.9.0 with the system image `android-36`, Google APIs, x86_64, revision 7 (Android 16, API 36). WebView 133.0.6943.137. 1080 × 2400 at 420 dpi.

## 7. How to repeat the checks

From the root of this repository:

    cd engine
    node test.mjs                                                          # the project's suite: 254 checks
    node check.mjs packs/field.json packs/ford.json packs/odd.json packs/lights.json
    node check.mjs ../levels/jade_gate/jade_gate.json --days 60
    node ../levels/jade_gate/balance_sweep.mjs . ../levels/jade_gate/drafts/jade_gate_draft1.json 60
    cd ..

The last two need the page served over http and Edge. Serve the engine and load the level into the
list the page starts with:

    node tools/serve.mjs engine 8842 --pack levels/jade_gate/jade_gate.json
    node tools/probe.mjs "<msedge.exe>" http://127.0.0.1:8842/index.html <out folder>
    node tools/play.mjs   "<msedge.exe>" http://127.0.0.1:8842/index.html levels/jade_gate/jade_gate.json <out folder> 4
