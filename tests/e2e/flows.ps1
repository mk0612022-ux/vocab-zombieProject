# Dev-only (2026-11-30 bugfix, phase D). The end-to-end flows (tests/e2e/flows.js, ten of them) and the monkey test with
# its soft-lock detector (tests/audit/monkey.js) on one device profile, in the headless Edge of tools/dev/edge-start.ps1
# (run-e2e.ps1 starts it fresh for each profile). Then, on the iPad profile, the bug itself by real taps over CDP: the
# chapter from the lobby, the phone's button tapped where a finger would tap it.
#   powershell -File tests\e2e\run-e2e.ps1 -Script flows.ps1 -Profiles "ipad-desktopUA,desktop-1440,desktop-1920" [-Extra "-MonkeySec 120"]
# Results: docs\bugfix\2026-11-30\e2e\<profile>.json, and one line per flow / monkey run here.
param([string]$Profile = "desktop-1440", [switch]$NoFlows, [int]$MonkeySec = 120, [string]$Monkeys = "menu,settings,wave,story,pause,modals", [int]$AppPort = 8080, [int]$Seed = 20261130)
$repo = "C:\Users\midorima\Documents\vocab-zombieProject"
Set-Location $repo
$outDir = "$repo\docs\bugfix\2026-11-30\e2e"
New-Item -ItemType Directory -Force $outDir | Out-Null
. "$PSScriptRoot\cdp-session.ps1"
$res = [ordered]@{ profile = $Profile; at = (Get-Date).ToString("s"); flows = @(); monkeys = @(); taps = $null }
function Line($s) { $s.Substring(0, [Math]::Min(700, $s.Length)) }
Open-Vz
Set-VzProfile $Profile 1
Go-Vz ("http://localhost:" + $AppPort + "/index.html?debug=1&r=" + (Get-Random -Minimum 1000 -Maximum 99999))
$ready = Eval-Vz @'
const t0 = performance.now();
while (performance.now() - t0 < 180000) { if (window.G && G.save && G.Game && G.Game.renderer && G.Game.state === "MENU" && G.MainMenu && G.MainMenu.visible() && !(G.Modal.isOpen && G.Modal.isOpen("boot"))) break; await new Promise((r) => setTimeout(r, 250)); }
if (!(window.G && G.Game && G.Game.renderer)) return { ready: false };
if (G.WhatsNew && G.WhatsNew.keys) G.WhatsNew.keys().forEach((k) => { G.save.tutorialSeen[k] = true; });
if (G.Dialog.isOpen()) G.Dialog.close();
if (G.Modal.isOpen && G.Modal.isOpen("brightness")) G.BrightnessCal.ok();
G.save.settings.controlMode = "auto";
// (as the game decides at its start with "auto": a run cut off earlier can leave the profile on keyboard controls)
G.Input.mode = G.isHandheld() ? "touch" : "desktop"; G.UI.applyControlMode();
if (G.save.settings.graphicsQuality !== "low") { G.save.settings.graphicsQuality = "low"; G.Game.applyGraphicsQuality(); }
if (G.CONFIG.perfOffer) G.CONFIG.perfOffer.sec = 1e9;
if (G.lang !== "en") await new Promise((r) => G.setUILang("en", { done: r }));
G.persist(true);
if (window.__vz) window.__vz.render(false);       // (software WebGL: the game runs on, nothing 3D drawn)
for (const f of ["/tests/e2e/flows.js", "/tests/audit/monkey.js"]) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = f + "?v=" + Date.now(); s.onload = ok; s.onerror = no; document.head.appendChild(s); });
return { ready: true, input: G.Input.mode, handheld: G.isHandheld(), ua: navigator.userAgent.slice(0, 60), w: innerWidth, h: innerHeight, q: G.save.settings.graphicsQuality };
'@ 240
"ready " + ($ready | ConvertTo-Json -Compress)
$res.ready = $ready
if (-not $ready.ready) { $res | ConvertTo-Json -Depth 8 | Out-File -Encoding utf8 "$outDir\$Profile.json"; return }
foreach ($n in $(if ($NoFlows) { @() } else { 1..10 })) {
  $r = Eval-Vz ("return await G.E2EFlows.one($n);") 420
  $res.flows += $r
  $fails = @($r.checks | Where-Object { -not $_[1] } | ForEach-Object { $_[0] + " :: " + $_[2] })
  Line ("flow $n " + $(if ($r.pass) { "PASS" } else { "FAIL" }) + " " + $r.name + " (" + @($r.checks).Count + " checks)" + $(if ($fails.Count) { " | " + ($fails -join " | ") } else { "" }) + $(if ($r.__error) { " ERROR " + $r.__error } else { "" }))
}
# the bug itself, by real taps: the iPad profile only
if ($Profile -eq "ipad-desktopUA") {
  $p = Eval-Vz @'
const g = G.Game, S = G.Story;
G.save.story = { ch: {} }; Object.keys(G.save.tutorialSeen || {}).forEach((k) => { if (/^story_/.test(k)) delete G.save.tutorialSeen[k]; });
G.CONFIG.story.watchdog = { hintSec: 1e9, actSec: 1e9 };         // (the phone's own button: no help from the watchdog)
g.update = g._update0; S.start("ch1", null); g.update = () => {}; G.Modal.reset(); g.paused = false; g.state = "GAMEPLAY"; G.UI.applyControlMode();
for (let i = 0; i < 300; i++) g._update0.call(g, 1 / 30);       // 10 s: the notifications going by
await new Promise((r) => setTimeout(r, 300));
const b = document.getElementById("touch-phone"), r = b.getBoundingClientRect();
return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, input: G.Input.mode, black: G.StoryScreen.state.black, open: G.StoryPhone.isOpen() };
'@ 120
  Tap-Vz $p.x $p.y
  Start-Sleep -Milliseconds 400
  $after = Eval-Vz @'
const g = G.Game; for (let i = 0; i < 4; i++) g._update0.call(g, 1 / 30);
const r = { open: G.StoryPhone.isOpen(), read: !!(G.Story.run && G.Story.run.flags.has("read:beam")), input: G.Input.mode };
G.CONFIG.story.watchdog = { hintSec: 6, actSec: 10 };
G.StoryPhone.close(); g.update = g._update0; g.quitToMainMenu(); G.Modal.reset(); G.UI.goToMainMenu();
return r;
'@ 60
  $res.taps = @{ before = $p; after = $after }
  Line ("real tap on the phone's button over the black (" + [int]$p.x + "," + [int]$p.y + "): " + $(if ($after.open -and $after.read) { "PASS the phone opened, Beam's conversation read" } else { "FAIL " + ($after | ConvertTo-Json -Compress) }))
}
# the monkey: two minutes from each main screen, the seed fixed
$touch = if ($Profile -eq "ipad-desktopUA") { "true" } else { "false" }
$i = 0
foreach ($m in ($Monkeys -split ",")) {
  $i++
  # (the connection lost before -- the page gone, reloaded, or the socket closed: say which, then connect again and
  # put the test scripts back, so the next screens are still tried)
  if ($script:VzWs.State -ne [System.Net.WebSockets.WebSocketState]::Open) {
    Line ("connection lost (socket " + $script:VzWs.State + ", close " + $script:VzWs.CloseStatus + " " + $script:VzWs.CloseStatusDescription + "); events: " + (($script:VzEvents | Select-Object -Last 4) -join " | "))
    try { $script:VzWs.Dispose() } catch { }
    Open-Vz
    Set-VzProfile $Profile 1                       # (a profile's emulation ends with the session that set it)
    $chk = Eval-Vz "return { g: !!window.G, monkey: !!(window.G && G.Monkey), state: window.G && G.Game && G.Game.state, sinceLoad: Math.round(performance.now() / 1000), url: location.pathname + location.search };" 60
    Line ("reconnected: " + ($chk | ConvertTo-Json -Compress))
    if ($chk -and -not $chk.monkey) { $null = Eval-Vz "for (const f of ['/tests/e2e/flows.js', '/tests/audit/monkey.js']) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = f + '?v=' + Date.now(); s.onload = ok; s.onerror = no; document.head.appendChild(s); }); if (window.__vz) window.__vz.render(false); return true;" 60 }
  }
  $r = Eval-Vz ("return await G.Monkey.run({ start: '$m', sec: $MonkeySec, seed: " + ($Seed + $i) + ", touch: $touch });") ($MonkeySec + 240)
  $res.monkeys += $r
  $top = ($r.screens.PSObject.Properties | Sort-Object Value -Descending | Select-Object -First 4 | ForEach-Object { $_.Name }) -join ","
  Line ("monkey $m " + $(if (@($r.softlocks).Count -eq 0 -and @($r.errors).Count -eq 0 -and @($r.diagErrors).Count -eq 0) { "PASS" } else { "FAIL" }) + " actions " + $r.actions + " (taps " + $r.taps + ", keys " + $r.keys + "), soft-locks " + @($r.softlocks).Count + ", errors " + @($r.errors).Count + "/" + @($r.diagErrors).Count + ", native dialogs " + @($r.nativeDialogs | Where-Object { $_ }).Count + $1 + $(if ($r.__error) { " ERROR " + $r.__error } else { "" }) + $(if (@($r.softlocks).Count) { " | " + ($r.softlocks[0] | ConvertTo-Json -Compress -Depth 4) } else { "" }) + $(if (@($r.errors).Count) { " | " + $r.errors[0] } elseif (@($r.diagErrors).Count) { " | " + $r.diagErrors[0] } else { "" }))
}
$res | ConvertTo-Json -Depth 8 | Out-File -Encoding utf8 "$outDir\$Profile.json"
Close-Vz
"--- flows.ps1 $Profile done " + (Get-Date).ToString("HH:mm:ss")
