# 2026-11-30 bugfix, phase A: the player's report -- an iPad (Safari asking for the desktop site), Story Mode, Chapter 1
# from the start: "stuck at the alarm clock, a black screen, nothing can be pressed". Played by taps where a player taps:
# Main Menu -> PLAY -> the Story tab -> Chapter 1 -> Play; then nothing for a while (the notifications run out); then
# three taps in the middle 2 s apart. Each step: the game's state, what is under the middle of the screen (and its
# z-index), the console's errors, a picture.
#   powershell -File tests\e2e\ipad-freeze.ps1 [-Profile ipad-desktopUA|desktop-1440|desktop-1920] [-Out docs\bugfix\2026-11-30\shots]
param([string]$Profile = "ipad-desktopUA", [string]$Out = "", [string]$Query = "&debug=1", [int]$IdleSec = 30, [double]$Dpr = 1, [int]$AppPort = 8080, [string]$Tag = "")
$repo = "C:\Users\midorima\Documents\vocab-zombieProject"
Set-Location $repo
if (-not $Out) { $Out = "$repo\docs\bugfix\2026-11-30\shots" }
New-Item -ItemType Directory -Force $Out | Out-Null
. "$PSScriptRoot\cdp-session.ps1"
$log = New-Object System.Collections.ArrayList
function Note($k, $v) { $line = "$k " + ($(if ($v -is [string]) { $v } else { $v | ConvertTo-Json -Depth 6 -Compress })); [void]$log.Add($line); $line.Substring(0, [Math]::Min(900, $line.Length)) }
Open-Vz
Set-VzProfile $Profile $Dpr
$R = Get-Random -Minimum 1000 -Maximum 99999
Go-Vz ("http://localhost:" + $AppPort + "/index.html?r=$R" + $Query)
# ready, and a player who never played the chapter: no story progress, its cinematic parts never seen, the notes read
Note "ready" (Eval-Vz @'
const t0 = performance.now();
while (performance.now() - t0 < 150000) { if (window.G && G.save && G.Game && G.Game.renderer && G.Game.state === "MENU" && G.MainMenu && G.MainMenu.visible() && !(G.Modal.isOpen && G.Modal.isOpen("boot"))) break; await new Promise((r) => setTimeout(r, 400)); }
if (!(window.G && G.Game && G.Game.renderer)) return { ready: false };
G.save.story = { ch: {} };
Object.keys(G.save.tutorialSeen || {}).forEach((k) => { if (/^story_/.test(k)) delete G.save.tutorialSeen[k]; });
if (G.WhatsNew && G.WhatsNew.keys) G.WhatsNew.keys().forEach((k) => { G.save.tutorialSeen[k] = true; });
G.save.settings.controlMode = "auto";
if (G.save.settings.graphicsQuality !== "low") { G.save.settings.graphicsQuality = "low"; G.Game.applyGraphicsQuality(); }
G.persist(true);
// (this browser has no GPU: nothing 3D is drawn, the menus' scene neither -- ?debug=1's hook; the game runs on)
if (window.__vz) window.__vz.render(false);
if (G.Modal.isOpen && G.Modal.isOpen("brightness") && G.BrightnessCal) G.BrightnessCal.ok();
if (G.Dialog && G.Dialog.isOpen()) G.Dialog.close();
return { ready: true, ua: navigator.userAgent.slice(0, 60), touchPoints: navigator.maxTouchPoints, coarse: matchMedia("(pointer: coarse)").matches, handheld: G.isHandheld(), mode: G.Input.mode, size: innerWidth + "x" + innerHeight, dpr: devicePixelRatio, story: G.Story.on() };
'@ 175)
$touch = ($Profile -eq "ipad-desktopUA")
function Press($sel) {
  # (the selector goes in as a JSON string: it has quotes of its own)
  $r = Eval-Vz ("const e = document.querySelector(" + ($sel | ConvertTo-Json) + "); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height };")
  if (-not $r -or $r.__error) { return "missing $sel" }
  if ($touch) { Tap-Vz $r.x $r.y } else { Click-Vz $r.x $r.y }
  Start-Sleep -Milliseconds 700
  return "pressed $sel at " + [int]$r.x + "," + [int]$r.y
}
$state = @'
const g = G.Game, r = G.Story && G.Story.run, W = innerWidth, H = innerHeight;
const top = (x, y) => { const e = document.elementFromPoint(x, y); if (!e) return null; let z = "auto", p = e; while (p && p !== document.body) { const s = getComputedStyle(p); if (s.zIndex !== "auto") { z = s.zIndex + "@" + (p.id || p.className.toString().split(" ")[0]); break; } p = p.parentElement; } return (e.id || e.tagName.toLowerCase()) + "." + String(e.className).split(" ").slice(0, 2).join(".") + " z " + z; };
const vis = (id) => { const e = document.getElementById(id); if (!e) return "none"; const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.display + "/" + s.visibility + "/op" + s.opacity + " " + Math.round(b.left) + "," + Math.round(b.top) + " " + Math.round(b.width) + "x" + Math.round(b.height); };
const blk = document.getElementById("story-black"), ph = G.StoryPhone && G.StoryPhone.state;
return { state: g.state, mode: g.mode, input: G.Input.mode, locked: G.Input.pointerLocked, screen: G.UI._currentScreen, modal: G.Modal.top() ? G.Modal.top().id : null,
  scene: r && r.scene && r.scene.id, beat: r && r.beatI, beatT: r && Math.round(r.beatT * 10) / 10, blackOn: !!(blk && blk.classList.contains("on")), blackZ: blk && getComputedStyle(blk).zIndex,
  toast: ph && ph.toast ? ph.toast.app : null, toastsLeft: ph ? ph.toasts.length : -1, phoneOpen: !!(G.StoryPhone && G.StoryPhone.isOpen()), hint: G.StoryScreen && G.StoryScreen.state.hint,
  middle: top(W / 2, H / 2), atPhoneBtn: (() => { const b = document.getElementById("touch-phone"); if (!b) return null; const q = b.getBoundingClientRect(); return top(q.left + q.width / 2, q.top + q.height / 2); })(),
  touchControls: vis("touch-controls"), phoneBtn: vis("touch-phone"), pauseBtn: vis("touch-pause"), toastEl: vis("story-toast"), hintEl: vis("story-hint"),
  bodyCls: document.body.className.split(" ").filter((c) => /touch|story|cine|lens/.test(c)).join(" "), audio: G.Audio && G.Audio.ctx ? G.Audio.ctx.state : "none",
  errors: (G.Diag && G.Diag.errors ? G.Diag.errors().slice(-5).map((e) => String(e.msg || e.message || e).slice(0, 160)) : []) };
'@
Note "profile" $Profile
Note "menu" (Eval-Vz $state)
Note "step" (Press ".hm-item[data-item='play']")
Note "after play" (Eval-Vz "return { screen: G.UI._currentScreen, lobby: !!document.getElementById('lobby'), tabs: G.Lobby && G.Lobby.TABS };")
# (the Main Menu's own PLAY button may be named differently: go to the lobby the menu's way if the press missed)
Note "lobby" (Eval-Vz "if (G.UI._currentScreen !== 'screen-mainmenu' && G.MainMenu && G.MainMenu.toLobby) { G.MainMenu.toLobby(); await new Promise((r) => setTimeout(r, 1200)); } return { screen: G.UI._currentScreen };")
Note "step" (Press ".lobby-tab[data-tab='story']")
Note "step" (Press ".lcard[data-id='story1']")
# (a tap selects a card, a tap on the selected one opens it)
if (-not (Eval-Vz "return G.Dialog.isOpen();")) { Note "step" (Press ".lcard[data-id='story1']") }
Note "window" (Eval-Vz "return { dialog: G.Dialog.isOpen(), title: (document.getElementById('dialog-title') || {}).textContent, buttons: Array.from(document.querySelectorAll('#dialog-btns button')).map((b) => b.textContent.trim()) };")
# (this browser has no GPU: the 3D view is not drawn from here on -- ?debug=1, js/debughook.js; the game runs on)
Note "no 3D" (Eval-Vz "return window.__vz ? window.__vz.render(false) : 'no hook';")
Note "step" (Press "#dialog-btns .btn-primary")
# the level builds (a long block of the page's thread on this CPU-only browser); the prologue begins -- asked in short
# questions until it answers, up to 8 minutes
$t0 = Get-Date; $st0 = $null; $stacks = New-Object System.Collections.ArrayList
while (((Get-Date) - $t0).TotalSeconds -lt 480) {
  $st0 = Eval-Vz "const r = G.Story && G.Story.run; return { state: G.Game.state, run: !!r, scene: r && r.scene && r.scene.id, beat: r && r.beatI };" 20
  if ($st0 -and -not $st0.__error -and $st0.scene -eq "prologue" -and $st0.state -eq "GAMEPLAY") { break }
  if ($script:VzEvents | Where-Object { $_ -match '^TARGET' }) { break }
  # (no answer for a while: where is the page's thread? three samples)
  if ($st0 -and $st0.__error -and ((Get-Date) - $t0).TotalSeconds -gt 45 -and $stacks.Count -lt 3) { [void]$stacks.Add(((Get-Date) - $t0).TotalSeconds.ToString("0") + "s: " + ((Stack-Vz) -join " <- ")) }
  Start-Sleep -Seconds 5
}
Note "start" @{ secs = [int]((Get-Date) - $t0).TotalSeconds; last = $st0; target = @($script:VzEvents | Where-Object { $_ -match '^TARGET|^DIALOG' }) }
Note "stacks" @($stacks)
Note "begin" (Eval-Vz $state)
$o = Call-Vz "Page.captureScreenshot" @{ format = "jpeg"; quality = 70 } 60
if ($o.result.data) { [IO.File]::WriteAllBytes("$Out\$Tag$Profile-1-start.jpg", [Convert]::FromBase64String($o.result.data)) }
# nothing pressed while the notifications run (a player not knowing where to tap), $IdleSec s at least, until the last is gone
Note "idle" (Eval-Vz ("const t0 = performance.now(); let gone = 0; while (performance.now() - t0 < " + ($IdleSec * 1000 + 90000) + ") { const ph = G.StoryPhone && G.StoryPhone.state; if (performance.now() - t0 > " + ($IdleSec * 1000) + " && ph && !ph.toast && !ph.toasts.length) { gone = 1; break; } await new Promise((r) => setTimeout(r, 500)); } return { secs: Math.round((performance.now() - t0) / 1000), notificationsGone: !!gone };") ($IdleSec + 100))
Note "after idle" (Eval-Vz $state)
$o = Call-Vz "Page.captureScreenshot" @{ format = "jpeg"; quality = 70 } 60
if ($o.result.data) { [IO.File]::WriteAllBytes("$Out\$Tag$Profile-2-idle.jpg", [Convert]::FromBase64String($o.result.data)) }
# three taps (clicks) in the middle, 2 s apart
$sz = Eval-Vz "return { w: innerWidth, h: innerHeight };"
for ($i = 1; $i -le 3; $i++) { if ($touch) { Tap-Vz ($sz.w / 2) ($sz.h / 2) } else { Click-Vz ($sz.w / 2) ($sz.h / 2) }; Start-Sleep -Seconds 2 }
Note "after 3 taps" (Eval-Vz $state)
$o = Call-Vz "Page.captureScreenshot" @{ format = "jpeg"; quality = 70 } 60
if ($o.result.data) { [IO.File]::WriteAllBytes("$Out\$Tag$Profile-3-taps.jpg", [Convert]::FromBase64String($o.result.data)) }
# what a player might try next: the pause chip's corner
$pb = Eval-Vz "const b = document.getElementById('touch-pause'); if (!b) return null; const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 };"
if ($pb -and -not $pb.__error -and $touch) { Tap-Vz $pb.x $pb.y; Start-Sleep -Seconds 2 }
Note "after the pause corner" (Eval-Vz $state)
$o = Call-Vz "Page.captureScreenshot" @{ format = "jpeg"; quality = 70 } 60
if ($o.result.data) { [IO.File]::WriteAllBytes("$Out\$Tag$Profile-4-pause.jpg", [Convert]::FromBase64String($o.result.data)) }
Note "events" ($script:VzEvents | Select-Object -First 30)
$log | Out-File -Encoding utf8 "$Out\$Tag$Profile-log.txt"
Close-Vz
"--- ipad-freeze done"
