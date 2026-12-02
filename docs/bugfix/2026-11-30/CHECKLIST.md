# CHECKLIST — 2026-11-30 bugfix and whole-game audit

Branch `fix/2026-11-30-ipad-freeze-audit`, made from 387da41 (Story Mode open to everyone).

## Phase A — reproduce

- [x] The save as it was before the fixes, exported mid chapter: `tests/fixtures/save-2026-11-30.json` (49713f5)
- [x] Three profiles: `ipad-desktopUA`, `desktop-1440`, `desktop-1920`. Headless Edge over CDP (`tests/e2e/`); no Playwright or WebKit on this machine.
- [x] Reproduced on a real GPU (browser pane, touch mode): black screen, alarm, nothing to tap after the notifications (REPRO.md, `shots/before-touch-41s.jpg`)
- [x] Cause proven: `.story-black` z 15 painted over `#touch-controls` z 15; the notifications (4.5 s each) were the only visible way to the phone; beat 4 waits for `read: beam`
- [x] The prompt's hypotheses checked one by one (REPRO.md)

## Phase B — fix in layers

- [x] B1 the device by what it can do: `G.handheldFrom`, an iPad asking for the desktop site (BUG-007)
- [x] B2 pointer lock and automatic pause: reasons, 500 ms guard, lock-lost pause on desktop only (BUG-003)
- [x] B3 cutscene/timeline: a watchdog for black-screen waits, a sticky notification (BUG-001)
- [x] B4 one z-index scale `--z-*` (BUG-002)
- [x] B5 audio in the cutscene: checked; the unlock was already robust, and the alarm stops when the phone is opened (suite 51 A)
- [x] B6 Story apart from the waves: no zombies, wave, shop or pointer lock in the prologue (suite 51 A)
- [x] B7 black screen, performance, WebGL: no draw under an opaque black, context lost/restored, a slow-game offer (BUG-006)
- [x] B8 Story Mode's pause menu (BUG-005)
- [x] B9 a richer bug report (BUG-004)
- [x] Pass on all three phase A profiles: the phone reachable by a tap on touch, T on desktop (suite 51 A/B; e2e flow 3 + real tap)

## Phase C — the whole game

- [x] C1 risky-pattern scan and review (`tests/audit/scan-risks.ps1`, AUDIT.md). In-page syntax check of 165 files instead of `node --check` / ESLint (no Node).
- [x] C1 listeners and memory measured; 2 textures left per level → BUG-009 (1a3c6f5)
- [x] C1 `100vh` → BUG-008
- [x] C2 system by system: the existing suites (1–50) plus 51
- [x] C3 data: word bank, strings ×4, Story data (`tests/audit/story-data-check.js`), config ranges (`tests/audit/page-audit.js`)
- [x] C4 soft-lock detector + monkey test on the three profiles (`tests/audit/monkey.js`, `tests/e2e/flows.ps1`): found BUG-010 (How to Play, nothing in sight) and BUG-011 (Story pause menu logs); final runs clean
- [x] C5 every finding classified P0–P3 in AUDIT.md

## Phase D — regression tests

- [x] Suite 51 (83 checks): every fix of this branch
- [x] E2E flows 1–10 on the three profiles (`tests/e2e/flows.js` / `flows.ps1`) + a real tap on the phone on the iPad profile: 10/10 each, tap PASS
- [x] Unit-style checks in the page (no `node --test`, no Node): SRS (suites 12, 14), save migration (30), checksum (30, 51 H), input mode by device incl. the iPad desktop user agent (51 G)
- [x] Test commands written in `tests/README.md` (no `package.json`: no Node on this machine, and a `package.json` beside `public/` could make the Cloudflare build try `npm install`)
- [x] The full regression: every suite (50, 4,222 checks), results in TEST-RESULTS.md. 47 pass in full (5 of them
  when run again alone, two after fixes in the test runner: `58694fa`, `508f03b`). 3 fail on checks this machine or
  chance decides (18 C, 22 A, suite 23's audio timing), and those fail on main's code too.

## Phase E — version, docs, deploy

- [x] In-game changelog: "What's new" gets a set on the fixes (`G.CONFIG.whatsNew.fixes`, four languages) — 4a62d58
- [x] `public/version.json` by `tools/make-version.ps1`: 2026.12.02-1832
- [x] Docs: REPRO.md, AUDIT.md, FIXES.md, TEST-RESULTS.md, CHECKLIST.md
- [x] thai-scan (0 lines), check-strings (3103 keys × 4), check-paths, no secret in `public/`
- [ ] Deploy: the owner merges and pushes; Cloudflare deploys from `main` (the commands are in the report)

## Phase F — the report (Thai, 7 headings)

- [ ] Sent
