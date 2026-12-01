# REPRO — stuck at the alarm clock (Story Chapter 1, iPad)

From the player's report of 2026-11-30T12:18:04Z: an iPad in Safari asking for the desktop site (user agent
`Macintosh`), Story Mode, Chapter 1 from the start. The prologue opened on its black screen with the alarm ringing,
and nothing on the screen could be pressed. The report's last events were `game:pause` and `game:resume` pairs.

## Profiles (phase A)

No Playwright or WebKit on this machine. Node is not installed, by the owner's rule, and WebKit does not run on
Windows. Each profile was emulated in Chromium instead:

| Profile | How | Viewport |
|---|---|---|
| `ipad-desktopUA` | Headless Edge over CDP (`tests/e2e/cdp-session.ps1` `Set-VzProfile`). Safari's desktop-mode user agent and platform `MacIntel`. Touch emulation with 5 points. `maxTouchPoints` = 5, and coarse pointer with no hover answered by `matchMedia`. | 1080×778, DPR 1 (2 was too slow on software WebGL) |
| `desktop-1440` | Headless Edge, mouse, no touch | 1440×900 |
| `desktop-1920` | Headless Edge, mouse, no touch | 1920×1080 |
| real GPU | The Claude app's browser pane (Intel HD 520, D3D11). Touch mode forced with `controlMode: "touch"`, which is the input mode an iPad gets. | 1280×720 |

The script for the player's steps is `tests/e2e/ipad-freeze.ps1 -Profile <name>`. It goes Main Menu → PLAY → the
Story tab → Chapter 1 → Play, waits with no input, then taps the middle of the screen three times, 2 s apart. After
each step it records:

- the game state
- the element a tap at the middle reaches, and its z-index
- the console errors
- a screenshot

## What happened

**Headless Edge.** The game booted on all three profiles. Once the chapter's real game loop was running, the page
stopped answering after a few seconds. The page thread was stuck in native GPU code and `Debugger.pause` never
returned. This happened with no emulation, without `Runtime.enable`, and with the 3D view off (`?debug=1`
`__vz.render(false)`). It is this machine's software WebGL (SwiftShader), not the game.

The suites and the end-to-end flows avoid it. They step the game by hand: the real update is called with a fixed
step while `G.Game.update` is stubbed. Run that way, all of Story Mode's suites pass headless.

**Browser pane, touch mode, the chapter started from the lobby.** This reproduced the report:

- 0 s: black screen, alarm, objective line.
- 0–18 s: four notifications in turn, 4.5 s each (calendar, LEXA ad, Beam ×2). Each could be tapped to open the
  phone.
- After the notifications: the screen was black, the alarm kept ringing, and there was nothing to tap.
  `before-touch-41s.jpg` was taken 41 s in.
- The beat under way waited for `{ read: "beam" }`, Beam's conversation opened on the phone, and nothing else would
  move the chapter on.
- Taps at random reached `#touch-pause`, which lay invisible under the black, and paused the game. The next tap on
  the pause screen resumed it. These are the report's `game:pause` / `game:resume` pairs.

Desktop and keyboard on the same build: the hint names the key (T), and T opens the phone at once. That is why
nobody on a computer met the bug.

## Root cause (evidence)

- `.story-black` was `z-index: 15`, appended to `<body>` after `#touch-controls`, which is also `z-index: 15`. At equal
  z-index the later element paints on top, so the black screen covered every touch control: the 📱 phone button and
  the pause chip.
  - The stylesheet at 387da41 (before the fixes) has
    `.story-black { z-index: 15; pointer-events: none; opacity: 0 }`, `.story-black.on { opacity: 1 }` and
    `.touch-controls { z-index: 15 }`.
  - So the black hid the buttons but let taps through to them. The phone button could be tapped but not seen, and
    random taps found the pause chip.
- The notifications were the only visible way to the phone, and each lasted `toastSec` = 4.5 s. A player who did
  not tap one in about 18 s had no visible way left.
- Beat 4 of the prologue waits for `read: "beam"`, with no timeout and no other way on.

Hypotheses from the prompt that were checked and ruled out:

- **The device detected by its name.** `G.isHandheld` was already capability-based (coarse pointer, no hover, touch
  points). An iPad asking for the desktop site with a trackpad attached (fine pointer, hover) at ≥ 1400 px wide was
  not seen as handheld. That gap is fixed as BUG-007, but it was not this freeze.
- **Pointer lock on touch.** `requestPointerLock` was only called in desktop mode. The lock-lost pause, however, could
  run on touch; BUG-003 stops that.
- **Blur or visibility pausing the game.** There was no such handler.
- **Audio.** The unlock on first gesture was already robust, and the alarm played.
- **Shader compile stalls.** `renderer.compile` already ran in `beginRun`.
- **Graphics quality on iPad.** The default for a handheld is Medium. The report's iPad ran High (34 FPS average)
  because the player chose it. BUG-006 adds a one-off offer to lower it.

## After the fix (same steps)

- `after-touch-sticky.jpg`: when the notifications have gone by and the conversation is still unread, Beam's comes
  back and stays.
- `after-touch-watchdog.jpg`: after 6 s with nothing done, a "📱 Open the phone" button sits over the black. At 10 s
  the phone opens on its own.
- The phone and pause buttons now sit above the black (`--z-cutscene` 14 < `--z-touch` 15), and a tap at their middle
  reaches them. Suite 51 section A checks this, and so does e2e flow 3 on the iPad profile.

## Files

- `shots/before-touch-41s.jpg`, `shots/after-touch-sticky.jpg`, `shots/after-touch-watchdog.jpg`
- The save as it was before the fixes, mid chapter: `tests/fixtures/save-2026-11-30.json`
- Tools: `tests/e2e/cdp-session.ps1`, `ipad-freeze.ps1`, `run-e2e.ps1`, `recv.ps1`. The `?debug=1` hook is
  `public/js/debughook.js`.
