# FIXES — branch `fix/2026-11-30-ipad-freeze-audit`

One commit per bug, and each commit message starts with its ID. The cause and the evidence are in REPRO.md and the
audit in AUDIT.md. The tests that hold each fix in place are named per bug and listed in TEST-RESULTS.md.

## BUG-001: stuck at the alarm clock on touch screens (P0) — `9443708`

**Symptom.** Story Chapter 1 opens on a black screen with the alarm. On an iPad, once the four notifications had gone
by, there was nothing to tap, and the chapter waited forever for Beam's conversation to be read.

**Fix.**

- **The notification stays.** `js/story/phone.js` keeps each conversation's latest notification. When the queue is
  empty, the phone is closed, and the beat under way waits for a conversation that is still unread, that
  notification comes back marked *sticky* and stays until the conversation is opened. Tapping it opens the phone at
  that conversation.
- **A watchdog.** `js/story/scenes.js` watches every beat that waits for the player (a conversation read, a question
  answered) while the screen is black:
  - After `CONFIG.story.watchdog.hintSec` (6 s) of game time with nothing done, it shows a button over the black:
    "📱 Open the phone" or "💬 Answer" (`story.wd.*`, in four languages).
  - After `actSec` (10 s) it does it for the player: the phone opens, or the question is asked again.
  - It does not count while the game is paused or a window is open.
  - It writes a `story:watchdog` event to the Bus, so the next bug report shows it.

The prologue itself is unchanged. It is not skipped or shortened.

**Tests.** Suite 51 sections A and B; e2e flow 3.

## BUG-002: the black screen above the touch controls (P0) — `cecd968`

**Symptom.** `.story-black` (z 15, later in the DOM) painted over `#touch-controls` (z 15). The phone button and the
pause chip were invisible, though taps still reached the pause chip.

**Fix.**

- **One z-index scale**, as CSS custom properties on `:root` in `css/style.css`, in this order:
  `--z-hud` 10 < `--z-cutscene` 14 < `--z-touch` 15 < `--z-cutscene-controls` 19 < `--z-screen` 20 < `--z-phone` 30 <
  `--z-modal` 70 < `--z-story-window` 72 < `--z-toast` 75 < `--z-rotate` 80 < `--z-report` 90 < `--z-loading` 100.
- **The black screen sits under the touch controls.** On a black screen only the phone button and the pause chip are
  shown (`body.story-black-on`); the joystick and fire buttons stay hidden.
- **The pause chip shows during cinematics.** While paused, the black eases to 0.55 so the pause menu reads.
- The bug report window is now always on top.

**Tests.** Suite 51 sections A and I.

## BUG-003: pause with a reason, and no automatic pause loops (P1) — `9a4421e`

**Symptom.** A pause and a resume could chase each other: a lost pointer lock, or the focus going, at the moment of a
resume. The lock-lost handler could also pause a touch screen, which never holds the lock.

**Fix.**

- `G.Game.pause(reason)` takes a reason: `user`, `pointerlock`, `gl`, … It is kept in `pauseReason`, on the Bus event,
  and on `body.vz-paused`.
- A pause that is not the player's own is refused for `CONFIG.pause.resumeGuardMs` (500 ms) after a resume.
- `G.onPointerLockLost` pauses only with desktop controls.

**Tests.** Suite 51 section C; e2e flows 4 and 5.

## BUG-004: bug reports say what the player saw (P1, tooling) — `b67a8f4`

**Fix.** The report gains:

- `input`: mode, setting, handheld, the lock, the page shown and focused, why paused.
- `middle`: what a tap at the middle of the screen reaches, its z-index, and the overlays covering it.
- `story`: `G.Story.debugState()`, which gives the scene, the beat, what it waits for, the black screen, the phone,
  and the watchdog.
- `graphics.pixelRatio` and the audio clock.

The summary prints Input, Middle and Story lines, and each recent event with how long before the report it came.
Older reports still summarise.

**Tests.** Suite 51 section F; e2e flow 10.

## BUG-005: Story Mode's pause menu (P1) — `f775798`

**Symptom.** In Story Mode the pause menu offered the campaign's tutorial and journal, which started a campaign
tutorial mid chapter. Main Menu left the chapter with no question asked.

**Fix.**

- In Story Mode the tutorial and journal buttons are hidden.
- "Back to the last checkpoint" appears when the chapter has a checkpoint. It asks first, then retries from that
  checkpoint.
- Main Menu asks first: what was done since the last checkpoint is lost.
- Strings `pause.story*` in four languages.

**Tests.** Suite 51 section D.

## BUG-006: graphics — a black screen still drawn, a lost context unsaid, a slow game (P1) — `7960a85`

**Fix.**

- **Under the black screen.** Once the black screen fully covers the view (`G.StoryScreen.opaque()`), the 3D world is
  not drawn. It is drawn again as soon as the game is paused (the black eases off over the menu) or the black lifts.
  The report's iPad drew the scene under the black every frame.
- **A lost WebGL context.** `webglcontextlost` now:
  - calls `preventDefault` so the browser can give the context back
  - pauses the game (reason `gl`)
  - shows a notice with a Reload button
  - writes the error to the bug report's list and a `game:glLost` event to the Bus
  - stops drawing

  `webglcontextrestored` hides the notice again.
- **A slow game** (`js/perfoffer.js`). At Medium or above, under `CONFIG.perfOffer.minFps` (40) for `sec` (10 s) of
  play, a small card offers the next level down, once per session. Nothing changes unless the player taps "Lower",
  and quality is not lowered for every device.

**Tests.** Suite 51 sections E and J; e2e flow 6.

## BUG-007: an iPad asking for the desktop site is a touch device at any width (P1) — `ba075e2`

**Symptom.** The input mode and the default quality come from `G.isHandheld()`. An iPad in Safari's default desktop
mode reports a Mac user agent. With a trackpad attached (fine pointer, hover) on a screen 1400 px or wider, it was
taken for a computer: desktop controls, High quality by default.

**Fix.** `G.handheldFrom(env)` is a pure function that `G.isHandheld` feeds. The new rule is a `Macintosh` user agent
with more than one touch point (Macs have none), and it applies at any width. A device is still judged by what it can
do: coarse pointer and no hover, or touch points on a smaller screen.

**Tests.** Suite 51 section G, which runs 8 devices plus a live check with an iPad's user agent and touch points;
e2e flow 1 on the iPad profile.

## BUG-008: tall boxes cut off under Safari's toolbar (P2) — `d2734d3`

**Symptom.** Ten boxes used `max-height: calc(100vh − N)`, one of them 92vh: the question box, Learning Style, the boot
panel, the home menu, the Boss Codex, and Story Mode's PA, pick, summary and notebook windows. Safari's `vh` is the
height with the toolbars hidden, and a page that cannot scroll never hides them. On an iPad such a box ran under the
toolbar with its last buttons out of reach.

**Fix.** Each such line is followed by the same value in `dvh`, the height on screen now. A browser without `dvh`
ignores that line and keeps `vh`.

**Tests.** Suite 51 section I.

## BUG-009: two textures left on the GPU per level (P2) — `1a3c6f5`

**Symptom.** Each level started and left kept two textures on the GPU: 17 → 25 over five levels, against the prompt's
5 % limit. The causes:

- `G.LightFX.anchorTexture()` made a new 101×1 DataTexture each level and never disposed the last.
- `G.Sky.patchMaterial()` drew a new 64×64 canvas texture for the moonlit window patch each level.

Both textures live in ShaderMaterial uniforms, and `G.disposeObject3D` disposes only `material.map`.

**Fix.**

- The anchor texture of the last level is disposed before the new one is made. The materials that read it went with
  that level.
- The window patch texture is drawn once and kept.

**Tests.** `tests/audit/tex-owner.js` via `tests/audit/run-inlevel.ps1 -Probe owner` counts the textures alive after each exit, with level 1 entered 4 times in headless Edge:

- Before: 30, 33, 34, 36, with 5 orphans that nothing holds.
- After: 30, 32, 30, 30, with none orphaned. What stays is the last level's, and the next one replaces it.

## BUG-010: How to Play opened with nothing to press in sight (P2) — `2aa8f56`

**Symptom.** How to Play has four parts, with Story Mode's, and its text is longer than a tablet's screen or a
1440×900 one. Its buttons (the Training Yard, the tutorial, a report, Back) came after the text, so the page opened
with no control on screen until it was scrolled. Two tests found it on the 1440 profile:

- The phase C soft-lock detector: nothing reachable for 10 s.
- e2e flow 2: no Back in reach.

**Fix.** The button row stays at the bottom of the screen while the text scrolls. This is the Inventory screen's own
rule for its way out, now shared.

**Tests.** Suite 51 section I: Back is reachable as the page opens and again after scrolling to the end. e2e flow 2
on the three profiles.

## BUG-011: Story Mode's pause menu — the Vocabulary Log threw and never opened (P2) — `66ef74c`

**Symptom.** A Story Mode run has a level of its own (`story_ch1`), not one of the campaign's. The pause menu's
Vocabulary Log passed that id on: `G.getLevel` found nothing, and `level.wordsKey` threw a TypeError, which went into
the bug report's errors. The button did nothing. The Weapon Log opened empty the same way. The phase C monkey test
found it on the story run: five times in two minutes on the 1440 profile, once on the 1920 one.

**Fix.** Both logs fall back to the first level, the school, which is where Chapter 1 takes place.

**Tests.** Suite 51 section D: both logs open from Story Mode's pause menu, with words and guns listed, and Back
returns to the pause menu. The monkey test's story runs.

## The update's notes in the game — `4a62d58`

A player who has played before sees one "What's new" window on the next Main Menu, in their language (English,
Thai, Chinese, French): "Fixed in this update", five lines.

- 📱 Story Mode on a touch screen
- 👆 iPads
- ⏸️ Story Mode's pause menu
- 🖥️ Graphics
- 🔧 And more

It is the set after Story Mode's own notes: whoever has not read those sees them first, and this one on the next
visit. A new player sees neither: their first Main Menu marks every set read. The set is `G.CONFIG.whatsNew.fixes`
(`js/config.js`), its text the `news.fix*` keys in the four `strings*.js`. Suite 51 section L covers the order, that it
shows once, and that a new player sees none; section K covers the keys in four languages.

## The test runner — `58694fa`, `508f03b`

Two failures in the final regression came from the test profile, not the game (AUDIT.md T-02, T-03).
`tools/dev/suites.js` now puts back before every suite:

- every setting, at its default
- Story Mode's progress, with the learning data

Suites 47, 48 and 34 then passed in full.
