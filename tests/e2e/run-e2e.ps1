# Dev-only. Runs one of the end-to-end scripts in tests/e2e (CDP, tests/e2e/cdp-session.ps1) in a fresh headless Edge,
# for each device profile asked for, then closes Edge. The local server (serve-lan.ps1, port 8080) is started if down.
#   powershell -File tests\e2e\run-e2e.ps1 -Script ipad-freeze.ps1 -Profiles "ipad-desktopUA,desktop-1440,desktop-1920" [-Args "-Query &debug=1"]
param([string]$Script = "ipad-freeze.ps1", [string]$Profiles = "ipad-desktopUA", [string]$Extra = "")
$repo = "C:\Users\midorima\Documents\vocab-zombieProject"
Set-Location $repo
$up = $false
try { Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:8080/version.json" -TimeoutSec 5 | Out-Null; $up = $true } catch { $up = $false }
if (-not $up) {
  Start-Process powershell -ArgumentList '-ExecutionPolicy','Bypass','-File','.\serve-lan.ps1' -WorkingDirectory $repo -WindowStyle Hidden
  $t0 = Get-Date
  do { Start-Sleep -Seconds 1; try { Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:8080/version.json" -TimeoutSec 3 | Out-Null; $up = $true } catch { $up = $false } } while (-not $up -and ((Get-Date) - $t0).TotalSeconds -lt 90)
}
"server: $up"
$pat = "edge" + "-vz"
foreach ($p in ($Profiles -split ",")) {
  Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like "*$pat*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Seconds 2
  for ($try = 1; $try -le 4; $try++) {
    $job = Start-Job -ScriptBlock { & powershell -NoProfile -ExecutionPolicy Bypass -File "C:\Users\midorima\Documents\vocab-zombieProject\tools\dev\edge-start.ps1" -Angle swiftshader }
    Wait-Job $job -Timeout 120 | Out-Null
    $line = Receive-Job $job | Select-Object -Last 1
    "$line"
    if ("$line" -match 'edge up') { break }
    Start-Sleep -Seconds 15
  }
  "=== $Script $p " + (Get-Date).ToString("HH:mm:ss")
  $cmd = "& '$PSScriptRoot\$Script' -Profile '$p' $Extra"
  & powershell -NoProfile -ExecutionPolicy Bypass -Command $cmd 2>&1
}
Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like "*$pat*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
"--- run-e2e done " + (Get-Date).ToString("HH:mm:ss")
