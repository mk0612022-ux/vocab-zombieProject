# AUDIT — hunting bugs through the whole game (phase C)

Severity levels:

- **P0**: the game can't go on, crashes, or a save is lost.
- **P1**: a main system works wrongly.
- **P2**: a small fault.
- **P3**: looks only.

Policy:

- P0 and P1: all fixed.
- P2: fixed when the change is small and safe.
- P3: recorded here.

## Findings

| ID | System | Level | How to reproduce | Cause | Fix | Covered by | Status |
|---|---|---|---|---|---|---|---|
| BUG-001 | Story prologue | P0 | iPad / touch: Story → Chapter 1 → Play, let the notifications go by | The only visible way to the phone was a 4.5 s notification; beat 4 waits for `read: beam` forever | Sticky notification + black-screen watchdog (6 s button, 10 s auto) | suite 51 A/B, e2e flow 3, real tap on the iPad profile | fixed `9443708` |
| BUG-002 | Layers (CSS) | P0 | Same: the 📱 and ⏸ buttons are invisible on the black screen | `.story-black` z 15 painted after `#touch-controls` z 15 | z-index scale `--z-*`; the black under the touch controls; only phone + pause shown on it | suite 51 A/I | fixed `cecd968` |
| BUG-003 | Pause | P1 | Lose the pointer lock just as the game resumes (desktop); a lock lost on touch | No reason or guard; the lock-lost pause ran on any input mode | `pause(reason)`, 500 ms guard after a resume, lock-lost pause on desktop only | suite 51 C, e2e flows 4/5 | fixed `9a4421e` |
| BUG-004 | Bug report | P1 | A report from the frozen iPad said nothing about input, layers or the story's place | Fields missing | input / middle / story / pixelRatio / audio clock; events with their ms | suite 51 F, e2e flow 10 | fixed `b67a8f4` |
| BUG-005 | Story pause menu | P1 | Pause in Story Mode → "Tutorial" starts the campaign tutorial; Main Menu leaves at once | Campaign buttons shown in Story; no question asked | Hide tutorial/journal; "Back to the last checkpoint" (asks); Main Menu asks | suite 51 D | fixed `f775798` |
| BUG-006 | Graphics | P1 | iPad at High: the scene drawn under the full black every frame; a lost WebGL context left a silent black | No skip under an opaque cover; no context-loss handling; no help for a slow device | No draw under an opaque black; context-loss notice + pause + Reload; one-off "lower quality" offer at < 40 FPS | suite 51 E/J, e2e flow 6 | fixed `7960a85` |
| BUG-007 | Input detection | P1 | iPad in desktop mode with a trackpad, ≥ 1400 px: desktop controls, High by default | `G.isHandheld` saw a fine pointer + hover on a wide screen | `G.handheldFrom`: a Mac user agent with touch points is handheld at any width | suite 51 G, e2e flow 1 (iPad) | fixed `ba075e2` |
| BUG-008 | Layout (Safari) | P2 | iPad Safari, a tall box (Story summary, Learning Style …): its bottom buttons run under the toolbar | `max-height: calc(100vh − N)`; Safari's vh ignores the toolbar | The same in `dvh` after each line (vh kept where dvh is unknown) | suite 51 I | fixed `d2734d3` |
| BUG-009 | Memory (3D) | P2 | Enter and leave a level 5 times: GPU textures 17 → 25 | A 101×1 anchor DataTexture (lightfx) and a 64×64 window-patch texture (sky) made per level, held in ShaderMaterial uniforms that `disposeObject3D` does not dispose | Dispose the last anchor texture; draw the patch texture once | `tests/audit/tex-owner.js` (alive after each exit: 30/33/34/36 before, 30/32/30/30 after) | fixed `1a3c6f5` |
| BUG-010 | How to Play | P2 | Open How to Play on a tablet or a 1440x900 screen | Its buttons came after a text longer than the screen: nothing to press in sight | The button row kept at the bottom of the screen (the Inventory's rule) | suite 51 I, e2e flow 2, monkey | fixed `2aa8f56` |
| BUG-011 | Story pause menu | P2 | Story Mode: pause, Vocabulary Log | The run's level is `story_ch1`; `G.getLevel` found nothing, `level.wordsKey` threw; the Weapon Log opened empty | Both logs fall back to the first level (where Chapter 1 is) | suite 51 D, monkey (story) | fixed `66ef74c` |
| A-01 | Game (hatch) | P3 | Open a floor hatch and die within 350 ms, then retry | `openHatch` spawns its crate 350 ms later by `setTimeout` | — (a crate appears in the new run; no error, no lock) | — | recorded |
| A-02 | Layers (CSS) | P3 | — | 54 numeric z-index values left (see C1) | — (none crosses the black/touch layers) | suite 51 I (the scale) | recorded |
| A-03 | Screens | P3 | Tap within 150 ms of leaving a screen | The outgoing screen fades over 150 ms and takes taps meanwhile | — (by design; suite 51 waits it out) | — | recorded |
| A-04 | Word bank | P3 | `tools/validate-words.ps1` | 11 translations (zh/fr) marked "needs review" in the data | — (the owner's rule: no automatic vocabulary edits) | validate-words | recorded for the owner |
| A-05 | Pointer lock | P3 | Refused lock (Chrome refuses a request just after Escape) | `G.Input.requestPointerLock` swallows the refusal (pre-existing, commented) | — (a refusal is normal there; routing it to the error list would flood reports) | e2e flow 5 | recorded |
| A-06 | Touch layout editor | P3 | Touch controls: Settings → edit the layout → Reset | The one native `confirm()` in the game (touchcfg.js); it stops the page until answered, and a controller cannot answer it | — (works on an iPad, text in four languages; G.Dialog would match the rest) | monkey (answered there) | recorded |
| T-01 | Test machine | — | Headless Edge (SwiftShader) with Story Mode's real loop running | The page stops in native GPU code; not reproducible on a real GPU | Tests step the game by hand (as the suites do) | — | test environment, not the game |
| T-02 | Test runner | — | A monkey run cut off mid-way (a native dialog held the page), then suites 47 and 48 | The test profile kept settings a random tap had changed: Story Mode's difficulty, the HUD's sizes | `tools/dev/suites.js` puts every setting back to its default before a suite | suites 47 (135/135) and 48 (122/122) on rerun | fixed `58694fa` |
| T-03 | Test runner | — | A story suite finishes Chapter 1, then suite 34 runs | The test profile kept Chapter 1 "done", so its reward (the Exam Day skin) unlocked in "nothing learnt: only what is free" | `suites.js` clears Story Mode's progress with the learning data | suite 34 (84/84) on rerun | fixed `508f03b` |

## C1: the automatic scan (`tests/audit/scan-risks.ps1` → `scan.txt`)

There is no Node on this machine (the owner's rule), so there is no `node --check` and no ESLint. Two in-page checks
stand in:

- `tests/audit/page-audit.js` `syntax()` parsed all 165 files in `public/` (sw.js included) with the browser's own
  parser: 0 errors.
- The suites load every file and fail on any error at load or run time.

| Pattern | Hits | Review |
|---|---|---|
| `navigator.userAgent`, `/iPad\|iPhone\|Mac/` | 7 | The bug report's device line. `G.handheldFrom` (BUG-007: by ability, plus the Mac user agent with touch points). The Data page's Safari notice (Safari's own storage rule). The save file's device label. None picks the controls by name alone. |
| pointer lock | 18 | Requested only with desktop controls (game.js 178/475, modal.js 54, study.js 291). A refusal is caught. The lock-lost pause is desktop only (BUG-003). |
| z-index as a number | 54 | Main layers moved to `--z-*` (BUG-002). What is left: stacking inside components (1–9); Story lines, hints and titles at 15–19, above the black (14) and among the touch controls (15) by design; screens 22/23; editors 30–41; tour 60; net badge 70; diag toast 72; story notebook 74; LEXA Assist 78 (above windows on purpose); boot 120; tooltip 9999 (no taps). |
| `100vh` | 10 | BUG-008. |
| `requestIdleCallback`, `vibrate`, `orientation.lock` … | 3 | `vibrate` checked and in `try`. `navigator.share` behind `canShare` and in `try`. The others are not used. |
| `AudioContext`, `.resume(` | 9 | One context, made with `window.AudioContext \|\| webkitAudioContext` after a gesture, resumed on `visibilitychange` with a catch. The rest are `G.Game.resume`. |
| awaiting `ended` / `animationend` / `transitionend` | 4 | None awaits a DOM event. `bugreport.finished()` is its own capture; `trainingyard` `finished` is a flag. |
| timers in pause-aware systems | 60+ setTimeout, 7 setInterval | Focus helpers (0 ms), fades and sounds. One gameplay delay (A-01). Every setInterval is cleared before it is set again or on leave (lobby clock, menu music tick, boot tips, debug). The PWA and updater ticks (1 s, cheap) run for the page's life on purpose. |
| `innerHTML` with player or file text | 180 | Read path by path. A custom word itself is letters only (`EN_RE` and the other languages' patterns are anchored), on entry and on CSV import. Its meaning and extras (definition, examples, synonyms, collocations) are free text up to a length, so they *can* hold `<`. Every place that shows them escapes: `G.Lang.html` for words and meanings (cards, questions, choices, the vocab log, the custom list), `esc` for definitions and synonyms, `G.Clues.markHtml` for examples and collocations (escapes around the marked word), and the import summary escapes the words before putting them in a string. Leaderboard entries need a finite score; their other fields are escaped. The profile name is not shown anywhere. No XSS path found. |
| `JSON.parse`, `localStorage`, IndexedDB | 19 / 14 / 2 | Every read in `try`. IndexedDB has `onerror` and `onblocked`, and a dropped Safari connection is retried. A broken copy is kept aside. The save file's errors say what is wrong. `G.loadSave` (dev pages) falls back to a fresh save. |
| listeners never removed | — | Measured (`page-audit.js leaks()`): 20 rounds of Main Menu ↔ lobby, Settings and How to Play left 0 listeners on window, document or connected elements. 6 levels added a single element listener once (it does not grow). |
| not disposed on level change | — | Measured: geometries stable; textures +2 per level → BUG-009. The textures still alive after each exit were then traced to their holder (`tests/audit/tex-owner.js`). Before the fix, 5 orphans with no holder. After it, only the last level's (forest, minimap, level materials, anchors), which the next level replaces. |
| promises without a catch | 3 | A callback named `then` (lobby). `readFile` (its caller catches). The IndexedDB retry (its callers catch). Unhandled rejections reach `G.Diag` anyway. |

The branch adds no empty `catch` to the game's code. Every new error path goes to `G.Diag.addError` (WebGL) or onto
the Bus (watchdog, pause reasons).

## C2: system by system

Each system is tested by its own suite, all run in the final regression (TEST-RESULTS.md):

| System | Suites |
|---|---|
| Boot, loading, update, service worker | 5, 16, 25, 38 |
| Main Menu, lobby | 4, 25 |
| Settings, four languages | 16, 17 |
| Sound | 23, 29 |
| Input (keys/mouse, touch, controller) | 4, 8, 21, 26 |
| Weapons, state machine, attachments, skins, melee | 1, 21, 22, 29, 32, 33, 34 |
| Zombies | 2, 15, 24 |
| Words: realtime, boss quiz, end-of-wave quiz, gates, explanations, SRS, Master Word Bank | 6, 8, 9, 11, 12, 13, 14, 27 |
| Word Forge, Training Yard | 35, 36 |
| Story Chapter 1, every scene, checkpoints, escort, puzzles, mini-boss, boss, collectibles, summary, Skip Prologue | 39–50, and 51 for the fixes |
| Save: migration, export/import + SHA-256, broken files, old fixtures | 30, plus 51 H with the 2026-11-30 fixture |
| Bug and word reports | 31, plus 51 F |
| Performance, quality levels | 18, 19, 20, 28 |
| Screens and layout (rotation, small screens, Safari toolbar) | 8, 16, 26, plus 51 I |
| WebGL context lost/restored | 51 J, e2e flow 6 |

There are no accounts or cloud saves in this build: expansion round 8 is on hold by the owner.

## C3: the data

| Check | Tool | Result |
|---|---|---|
| Word bank: duplicates, empty fields (meaning, POS, examples, explanations), languages, AWL coverage | `tools/validate-words.ps1` | OK. 886 entries; 570/570 AWL families; 4 languages in every entry; explanations 100 % in th/zh/fr. 11 marked "needs review" (A-04). |
| Strings: the same keys in 4 languages, same placeholders and markup | `tools/check-strings.ps1` | OK. 3091 keys × 4. |
| Story data: scene ids, actions and conditions the runner knows, conversations / asks / NPCs that exist, every scene moves on or ends, flags set somewhere, text keys in 4 languages | `tests/audit/story-data-check.js` | OK. 9 scenes, 132 beats, 64 rules, 656 actions, 327 keys, 0 problems. |
| Config: no NaN / Infinity, nothing negative where it means nothing; weapons and zombies in range | `tests/audit/page-audit.js` `config()` | OK. 1888 numbers; 85 weapons; 12 zombie types. |

## C4: soft-lock detector and monkey test

The bug of the report was a screen with nothing to press. Two tools look for that state everywhere:

- **The soft-lock detector** (`tests/audit/monkey.js`) checks every 2 s that the player has something to do: a
  visible control a tap at its middle reaches, or a running level taking input. Nothing for 10 s counts as a
  soft-lock. It records the state (screen, windows, Story's place, what the middle of the screen hits) and recovers.
- **The monkey test** gives 2 minutes from each of the menu, Settings, a wave run, Story's prologue, the pause menu and
  the windows. It uses random taps and keys with a fixed seed, on the three profiles (iPad touch, 1440, 1920). The
  driver is `tests/e2e/flows.ps1`.

What the monkey found, about 15,000 actions in all:

- **BUG-010.** How to Play showed nothing to press, a real soft-lock by the prompt's definition (1440).
- **BUG-011.** The Vocabulary Log from Story Mode's pause menu threw (1440, 1920).

It also hit three things in the tools that are not game faults:

- the debug overlay's test-error button, which throws on purpose
- a backup restore, which ends in a reload by design
- the touch layout editor's native `confirm()`, which stops the page until answered (A-06)

The final runs, on the code with BUG-010 and BUG-011 fixed, came out the same on all three profiles: 18 of 18 passed,
with no soft-lock and no error (TEST-RESULTS.md).
