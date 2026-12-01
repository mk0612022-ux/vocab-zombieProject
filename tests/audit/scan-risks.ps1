# Dev-only (2026-11-30 bugfix, phase C1). Lists the risky patterns of the prompt in public/ -- each hit for a person to
# read (a pattern is not a bug): where the device is guessed from its name, pointer lock, z-index numbers, 100vh,
# APIs Safari may lack, audio started outside a gesture, waits on events that may never come, innerHTML, JSON.parse /
# storage without a guard, listeners, promises without a catch. (No ESLint here: no Node on this machine by the
# owner's rule; every file's syntax is checked in the page instead -- tests/audit/syntax-all.js.)
#   powershell -File tests\audit\scan-risks.ps1 [-Out docs\bugfix\2026-11-30\scan.txt]
param([string]$Out = "")
$repo = "C:\Users\midorima\Documents\vocab-zombieProject"
Set-Location $repo
$js = Get-ChildItem -Recurse -File public\js -Filter *.js | Where-Object { $_.Name -notmatch '^strings' -and $_.FullName -notmatch '\\data\\' }
$css = Get-ChildItem -File public\css -Filter *.css
$checks = [ordered]@{
  "UA: device guessed from its name"           = 'navigator\.userAgent|/(iPad|iPhone|Macintosh|Android)/'
  "pointer lock"                               = 'requestPointerLock|pointerlockchange|pointerlockerror|exitPointerLock'
  "APIs Safari may lack (need a check)"        = 'requestIdleCallback|navigator\.vibrate|orientation\.lock|navigator\.share\(|Notification\.|structuredClone|showSaveFilePicker|showOpenFilePicker|OffscreenCanvas|ImageBitmap'
  "audio context made or resumed"              = 'new (window\.)?(webkit)?AudioContext|webkitAudioContext|\.resume\('
  "waits on an event that may not come"        = 'addEventListener\("(ended|animationend|transitionend)"|onended\s*=|\.finished\b'
  "innerHTML (escaped?)"                       = '\.innerHTML\s*[+]?='
  "JSON.parse"                                 = 'JSON\.parse\('
  "localStorage / sessionStorage"              = '(local|session)Storage\.(get|set|remove)Item'
  "indexedDB"                                  = 'indexedDB\.open|\.transaction\('
  "promise without a catch (then only)"        = '\.then\([^)]*\)\s*;'
  "setInterval"                                = 'setInterval\('
}
$lines = New-Object System.Collections.ArrayList
foreach ($k in $checks.Keys) {
  $hits = $js | Select-String -Pattern $checks[$k] -AllMatches
  [void]$lines.Add("## $k -- " + @($hits).Count + " lines")
  $hits | Select-Object -First 400 | ForEach-Object { [void]$lines.Add(("  " + ($_.Path -replace '^.*\\public\\', '') + ":" + $_.LineNumber + "  " + $_.Line.Trim()).Substring(0, [Math]::Min(220, ("  " + ($_.Path -replace '^.*\\public\\', '') + ":" + $_.LineNumber + "  " + $_.Line.Trim()).Length))) }
}
$z = $css | Select-String -Pattern 'z-index:\s*-?\d+' -AllMatches
[void]$lines.Add("## CSS z-index as a number (not var(--z-...)) -- " + @($z).Count + " lines")
$vh = $css | Select-String -Pattern '\b100vh\b' -AllMatches
[void]$lines.Add("## CSS 100vh -- " + @($vh).Count + " lines")
$vh | ForEach-Object { [void]$lines.Add("  css:" + $_.LineNumber + "  " + $_.Line.Trim().Substring(0, [Math]::Min(180, $_.Line.Trim().Length))) }
if ($Out) { $lines | Out-File -Encoding utf8 $Out; "written $Out (" + $lines.Count + " lines)" } else { $lines }
