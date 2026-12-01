# Tests (dev-only, never deployed: Cloudflare serves `public/` alone)

There is no Node on this machine (the owner's rule), so there is no Playwright, `node --test` or ESLint. The tests
run in the game's own page, in a headless Edge driven over the DevTools protocol from PowerShell
(`tools/dev/edge-start.ps1`, `tools/dev/cdp.ps1`). WebKit does not run on Windows, so the iPad is emulated in
Chromium: Safari's desktop-mode user agent, touch, a coarse pointer and no hover.

The local server must be up first: `powershell -File serve-lan.ps1` serves `public/` on port 8080, with `/tools/`
and `/tests/` mapped for the tests. Each command below runs from the repo root.

## Suites (tools/roundN-test.js)

Each suite is loaded into the running game, `await G.RoundNTest.run()`, and returns `{ pass, total, fail }`.

```powershell
powershell -File tools\dev\run-suites.ps1 -Groups "51" -Out <dir>
```

That runs one group of suites in the Edge that is already open. The next command starts a fresh Edge for each group:

```powershell
powershell -File ..\vocab-zombieProject-files\logs\reg.ps1 -Groups "51;50;43" -Tag t
```

- Suite 51 covers the 2026-11-30 fixes: the iPad freeze (BUG-001..009).
- Suites 1–50 cover the rest of the game. AUDIT.md (docs/bugfix/2026-11-30) maps the systems to their suites.

## End-to-end flows, three device profiles

```powershell
powershell -File tests\e2e\run-e2e.ps1 -Script flows.ps1 -Profiles "ipad-desktopUA,desktop-1440,desktop-1920"
```

For each profile this runs:

- the ten flows of `tests/e2e/flows.js`:
  1. boot
  2. menus
  3. Story prologue to scene 1-1
  4. ten pauses
  5. pointer lock refused, audio blocked, the page hidden
  6. WebGL context lost and back
  7. save file and old fixtures
  8. the four languages
  9. a wave run
  10. bug report
- the monkey test (`tests/audit/monkey.js`), with its soft-lock detector, for 2 minutes from each main screen
- on the iPad profile, a real tap on the phone's button over the black screen

The results go to `docs/bugfix/2026-11-30/e2e/<profile>.json`.

The player's report replayed tap by tap:

```powershell
powershell -File tests\e2e\run-e2e.ps1 -Script ipad-freeze.ps1 -Profiles ipad-desktopUA
```

## Audits (tests/audit)

```powershell
powershell -File tests\audit\scan-risks.ps1 -Out docs\bugfix\2026-11-30\scan.txt
```

That scan lists the risky patterns in `public/`. Each hit is for a person to read.

- `story-data-check.js` checks the chapter data against the scene runner: `await G.StoryDataCheck.run()`.
- `page-audit.js` covers syntax, config ranges, listeners and 3D memory: `G.PageAudit.syntax(files)`, `config()`,
  `leaks()`, `inLevel(n, kind)`.

```powershell
powershell -File tests\audit\run-inlevel.ps1 -Kind campaign
```

That runs `inLevel` in a fresh headless Edge.

## Data (tools)

```powershell
powershell -File tools\validate-words.ps1
```

```powershell
powershell -File tools\check-strings.ps1
```

```powershell
powershell -File tools\thai-scan.ps1
```

```powershell
powershell -File tools\check-paths.ps1
```

## Fixtures (tests/fixtures)

| File | What it is |
|---|---|
| `save-2026-11-30.json` | The game as it was on 2026-11-30, before these fixes: a player mid Story Chapter 1 (checkpoint scene 3, beat 6). |
| `save-v-expansion9.json`, `save-v-current.json` | Older saves for the migration tests (suite 30). |

## `?debug=1`

`public/js/debughook.js` defines `window.__vz`, which exists only with `?debug=1` in the address:

- `state()`
- `timeScale(n)`
- `skipBeat()`
- `forceInput(m)`
- `render(on)`
