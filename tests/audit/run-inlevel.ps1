# Dev-only (2026-11-30 bugfix, BUG-009). The 3D memory in the same level entered n times (tests/audit/page-audit.js
# inLevel), in a fresh headless Edge (tools/dev/edge-start.ps1, software WebGL). Prints one row per entry:
# [entry, geometries, textures, ms]. The local server (serve-lan.ps1, 8080) must be up.
#   powershell -File tests\audit\run-inlevel.ps1 [-Kind campaign|story] [-N 6]
param([string]$Kind = "campaign", [int]$N = 6, [string]$Probe = "inlevel")
# (-Probe owner: tests/audit/tex-owner.js instead -- the textures that stayed behind and who holds them)
$repo = "C:\Users\midorima\Documents\vocab-zombieProject"
Set-Location $repo
$cdp = "$repo\tools\dev\cdp.ps1"
$job = Start-Job -ScriptBlock { & powershell -NoProfile -ExecutionPolicy Bypass -File "C:\Users\midorima\Documents\vocab-zombieProject\tools\dev\edge-start.ps1" -Angle swiftshader }
Wait-Job $job -Timeout 120 | Out-Null
Receive-Job $job | Select-Object -Last 1
$ready = @'
const t0 = performance.now();
while (performance.now() - t0 < 170000) { if (window.G && G.save && G.Game && G.Game.renderer && G.Game.state === "MENU" && G.MainMenu && G.MainMenu.visible() && !(G.Modal.isOpen && G.Modal.isOpen("boot"))) break; await new Promise((r) => setTimeout(r, 300)); }
if (!(window.G && G.Game && G.Game.renderer)) return "not ready";
if (G.WhatsNew && G.WhatsNew.keys) G.WhatsNew.keys().forEach((k) => { G.save.tutorialSeen[k] = true; });
if (G.Dialog.isOpen()) G.Dialog.close();
if (G.Modal.isOpen && G.Modal.isOpen("brightness")) G.BrightnessCal.ok();
if (G.save.settings.graphicsQuality !== "low") { G.save.settings.graphicsQuality = "low"; G.Game.applyGraphicsQuality(); }
if (G.CONFIG.perfOffer) G.CONFIG.perfOffer.sec = 1e9;
for (const f of ["/tests/audit/page-audit.js", "/tests/audit/tex-owner.js"]) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = f + "?v=" + Date.now(); s.onload = ok; s.onerror = no; document.head.appendChild(s); });
return "ready " + (PROBE === "owner" ? G.TexOwner.run(NN, "KIND") : G.PageAudit.inLevel(NN, "KIND"));
'@
$tmp = Join-Path $env:TEMP "vz-inlevel.js"
$ready.Replace("NN", "$N").Replace("KIND", $Kind).Replace("PROBE", ('"' + $Probe + '"')) | Out-File -Encoding utf8 $tmp
& powershell -NoProfile -ExecutionPolicy Bypass -File $cdp -Url ("http://localhost:8080/index.html?r=" + (Get-Random -Minimum 1000 -Maximum 99999)) -File $tmp -Timeout 200
$t0 = Get-Date
do {
  Start-Sleep -Seconds 15
  $win = if ($Probe -eq "owner") { "window._texOwner" } else { "window._inLevel" }
  $o = & powershell -NoProfile -ExecutionPolicy Bypass -File $cdp -Expr ("return JSON.stringify(" + $win + " || null)") -Timeout 40
} while (-not ("$o" -match 'done\W{0,3}:true') -and ((Get-Date) - $t0).TotalMinutes -lt 25)
"$Kind rows: $o"
& powershell -NoProfile -ExecutionPolicy Bypass -File $cdp -Url "about:blank" -Expr "return 1" -Timeout 20 | Out-Null
Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like "*vocab-zombieProject-files\edge-vz*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
