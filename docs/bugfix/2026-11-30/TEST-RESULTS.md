# TEST-RESULTS — 2026-11-30 bugfix

Where the tests ran:

- **Headless Edge 158.0.4370.45** with software WebGL (SwiftShader), driven over CDP from PowerShell
  (`tools/dev/`, `tests/e2e/`).
- **The Claude app's browser pane** (real GPU, Intel HD 520) for the reproduction and suite 51's first runs.

There is no Node, Playwright or WebKit on this machine (see tests/README.md), so the iPad is emulated in Chromium:

- Safari's desktop-mode user agent
- touch with 5 points
- a coarse pointer and no hover
- 1080×778

## Summary

| What | Result |
|---|---|
| Suite 51 (the fixes, BUG-001..011 + "What's new") | **94/94** |
| E2E flows 1–10 × 3 profiles | **30/30 PASS** (77 checks) |
| Real tap on the phone's button over the black (iPad profile) | **PASS** — the phone opened, Beam's conversation read |
| Monkey test + soft-lock detector, 6 screens × 3 profiles × 2 min | **18/18 PASS**, 0 soft-locks, 0 errors (final code) |
| Syntax of every file in `public/` (165) | 0 errors |
| Config ranges (1888 numbers, 85 weapons, 12 zombie types) | 0 problems |
| Story data (9 scenes, 132 beats, 64 rules, 656 actions, 327 keys) | 0 problems |
| Word bank (`validate-words.ps1`) | OK (11 translations flagged "needs review" for the owner) |
| Strings in four languages (`check-strings.ps1`) | OK, 3103 keys each |
| Listeners: 20 menu rounds, 6 levels | 0 left behind |
| GPU textures after each level exit (level 1 ×4) | 30, 32, 30, 30 (before BUG-009: 30, 33, 34, 36) |
| Full regression: 50 suites, 4,222 checks (final code) | **47 suites pass in full**, 5 of them when run again alone. 3 keep failing one kind of machine-bound check each (18 C, 22 A, suite 23's audio timing), and those fail on main's code too. |

## E2E: `tests/e2e/flows.ps1` (results in `e2e/*.json`)

Profiles: `ipad-desktopUA` (the report's device), `desktop-1440` (1440×900, mouse) and `desktop-1920` (1920×1080,
mouse). Every flow passed on all three.

| Flow | What it checks | iPad | 1440 | 1920 |
|---|---|---|---|---|
| 1 | Boot without errors; the controls by what the device can do (the iPad boots in touch mode, handheld) | PASS | PASS | PASS |
| 2 | Every Main Menu page opened, each with a way back a tap reaches | PASS | PASS | PASS |
| 3 | Story's prologue from the alarm to scene 1-1 (stepped; the phone reachable on the black on touch) | PASS | PASS | PASS |
| 4 | Ten pauses in the prologue: its clock stops and goes on, the black kept | PASS | PASS | PASS |
| 5 | Pointer lock refused (rejected and thrown), audio suspended, the page hidden and back | PASS | PASS | PASS |
| 6 | WebGL context lost (said, paused) and restored (drawn again) | PASS | PASS | PASS |
| 7 | Save file out and in (SHA-256); the old saves `save-2026-11-30`, `save-v-expansion9`, `save-v-current` | PASS | PASS | PASS |
| 8 | Four languages, the menu changing with each, no raw key | PASS | PASS | PASS |
| 9 | A campaign run's first wave (zombies, HUD; touch controls reachable on the iPad) | PASS | PASS | PASS |
| 10 | A bug report with the new fields, and its summary | PASS | PASS | PASS |

On the iPad profile, a real CDP touch at the 📱 button's middle (110, 46), with the black screen up and 10 s of
notifications gone by, opened the phone at Beam's conversation.

### Monkey test (2 min each, fixed seed; actions / soft-locks / errors)

| From | iPad (touch) | 1440 | 1920 |
|---|---|---|---|
| Main Menu | 298 / 0 / 0 | 108 / 0 / 0 | 108 / 0 / 0 |
| Settings | 284 / 0 / 0 | 203 / 0 / 0 | 339 / 0 / 0 |
| Wave run | 298 / 0 / 0 | 306 / 0 / 0 | 347 / 0 / 0 |
| Story prologue | 261 / 0 / 0 | 316 / 0 / 0 | 272 / 0 / 0 |
| Pause menu | 348 / 0 / 0 | 225 / 0 / 0 | 258 / 0 / 0 |
| Windows | 278 / 0 / 0 | 331 / 0 / 0 | 84 / 0 / 0 |

Earlier runs found two bugs, both fixed and covered by suite 51:

- **BUG-010.** How to Play showed nothing to press for 10 s, on 1440.
- **BUG-011.** The Vocabulary Log from Story Mode's pause menu threw, 5 times in 2 min on 1440 and once on 1920.

They also showed three things in the tests, not the game. Each was handled in the tools:

- the debug overlay's "test error" button
- a backup restore, which ends in a reload
- the touch layout editor's native `confirm()`, which stops the page until it is answered; recorded as A-06 (P3)

## Suite 51 and the rest: the full regression

The final regression ran on the branch's last code, one Edge per suite, in chunks with pauses
(`..-files/logs/regbf2-run.ps1` → `logs/bugfix-reg2.txt`), 2026-12-01 20:03 → 2026-12-02 03:31. Every suite that
did not pass in full ran again on its own (`..-files/logs/bf/rerun.ps1` → `logs/bf/rerun1.txt`), with the page's
progress logged every 30 s.

There are 50 suites (1–36 and 38–51; there is no suite 37), with 4,222 checks:

- **42 suites** passed in full on the first run.
- **5 suites** passed in full when run again alone:
  - 47 and 48, after a fix in the test runner (AUDIT.md T-02)
  - 34, after another (T-03)
  - 16, a check known to be random
  - 39, which gave no result the first time (see below)
- **3 suites** kept failing, one kind of check each: 18 C, 22 A and suite 23's audio timing. Each one times or counts
  something that this machine or chance decides: a bake on a slow CPU, a random layout, audio timing. The same checks
  fail on main's code (387da41) on the same machine. See the next section.

| Suite | First run | Alone | Note |
|---|---|---|---|
| 1 | 90/90 | | |
| 2 | 69/69 | | |
| 3 | 81/81 | | |
| 4 | 56/56 | | |
| 5 | 50/50 | | |
| 6 | 105/105 | | |
| 7 | 156/156 | | |
| 8 | 87/87 | | |
| 9 | 105/105 | | |
| 10 | 79/79 | | |
| 11 | 61/61 | | |
| 12 | 121/121 | | |
| 13 | 92/92 | | |
| 14 | 125/125 | | |
| 15 | 43/43 | | |
| 16 | 72/73 | **73/73** | D "none touching, none off the screen": the Loading screen's words are placed at random |
| 17 | 69/69 | | |
| 18 | 49/50 | 49/50 | C: the vertex AO bake took 17.3 s, then 18.8 s; the check wants < 8 s (see below) |
| 19 | 50/50 | | |
| 20 | 48/48 | | |
| 21 | 62/62 | | |
| 22 | 40/41 | 40/41 | A: the school gate on Low, 156 then 157 draw calls; the check wants < 150 (see below) |
| 23 | 68/70 | 60/70, 67/70 | audio timing, different checks each time: C, H; then A, C, D, E, F; then A, E, H (see below) |
| 24 | 54/54 | | |
| 25 | 64/64 | | |
| 26 | 68/68 | | |
| 27 | 104/104 | | |
| 28 | 97/97 | | |
| 29 | 42/42 | | |
| 30 | 190/190 | | |
| 31 | 135/135 | | |
| 32 | 84/84 | | |
| 33 | 133/133 | | |
| 34 | 77/84 | **84/84** | G: the profile kept Chapter 1 "done" from a story suite, so its Exam Day skin unlocked with "nothing learnt" (T-03, `508f03b`) |
| 35 | 77/77 | | |
| 36 | 120/120 | | |
| 38 | 70/70 | | |
| 39 | no result | **80/80** | no result in the runner's 30 minutes; alone, 80/80 twice (see below) |
| 40 | 85/85 | | |
| 41 | 50/50 | | |
| 42 | 79/79 | | |
| 43 | 71/71 | | |
| 44 | 72/72 | | |
| 45 | 80/80 | | |
| 46 | 102/102 | | |
| 47 | 127/135 | **135/135** | settings a cut-off monkey run had left: Story Mode's difficulty, the HUD's sizes (T-02, `58694fa`) |
| 48 | 120/122 | **122/122** | the same (T-02) |
| 49 | 98/98 | | |
| 50 | 49/49 | | |
| 51 | 94/94 | | the fixes of this branch |

### The three checks that fail on this machine

Each was measured on main's code too: `git archive 387da41 public`, served on another port, run on the same machine
with the same Edge.

| Check | This branch | main 387da41 | Why |
|---|---|---|---|
| 22 A: the school gate on Low, pistol in hand, under 150 draw calls | 156 and 157 in the suite; measured alone (3 builds per Edge, 2 Edges): 158, 157, 134, 160, 158, 149 | measured alone the same way: 147, 144, 140, 159, 159, 143 | The school's dressing is random for each build: the same code gives 125–151 for the world alone. What is in view is the same on both sides: 1219–1223 meshes and groups, of the same kinds. |
| 18 C: the vertex AO bake at load under 8 s | 17.3 s, 18.8 s (49/50 both times) | 23.1 s (49/50) | The bake runs on the CPU, about 957,000 vertices; this machine took 17–20 s in every regression since Story Mode's round 1. |
| 23: audio ramps read on the audio clock (ducks, crossfades, muffling), shots counted in real time | 68/70 (C, H failed); alone 60/70 with the machine loaded (A, C, D, E, F); 67/70 just after a restart (A, E, H) | 66/70 (E, F, G, H) | The ramps run on the audio clock while the page is read between them, and a slow, loaded machine reads them early or late. Different checks fail on every run, on both sides. This branch changes no audio file; the pause only adds a reason to the event the mixer already listens to. |

### Suite 39

In the regression, suite 39 gave no result within the runner's 30-minute limit, and the run kept no record of where
the page was. Run alone with its progress logged, it passed twice:

- 80/80 at 05:03, in 5 minutes
- 80/80 at 18:22, after the machine restarted, in 6 minutes

A page that never starts makes the runner wait out its whole limit with no result line. That happened once in Story
Mode's round 4, and it is the likeliest cause here, but this time the page was not captured.

### After the regression

The machine went down once during these runs, on 2026-12-02 between 05:34 and 17:38, in the middle of suite 23 on
main. That run was started again from the beginning.

The logs of every run are in `..\vocab-zombieProject-files\logs\`:

- `bugfix-reg2.txt` (the regression)
- `bf\rerun1.txt` (the reruns)
- `bf\cmp-main.txt` (the draw calls)
- `bf\final-*.txt` (the last runs)
