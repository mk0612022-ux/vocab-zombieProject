# Dev-only (never deployed: tests/ is outside public/). One DevTools session to the headless Edge of
# tools/dev/edge-start.ps1 that stays open across many steps, so a device emulation (user agent, screen,
# touch) holds for a whole test -- tools/dev/cdp.ps1 opens a session per call and its overrides end with it.
# (2026-11-30 bugfix: Playwright is not installed here -- no Node on this machine by the owner's rule -- so the
# end-to-end tests drive Edge over CDP; WebKit is not available on Windows: the iPad is emulated in Chromium.)
#
#   . .\tests\e2e\cdp-session.ps1
#   Open-Vz [-Port 9335]                     connect to the first page; Runtime/Page/Log on, events collected
#   Set-VzProfile "ipad-desktopUA" | "desktop-1440" | "desktop-1920"
#   Go-Vz "http://localhost:8080/index.html?debug=1"
#   Eval-Vz "return G.Game.state"            an async JS body; its value (JSON-decoded when it is JSON)
#   Tap-Vz x y / Click-Vz x y / Key-Vz "KeyT"
#   Shot-Vz "C:\...\x.png"
#   $script:VzEvents                         exceptions, console errors and warnings, log entries seen so far
#   Close-Vz
$script:VzWs = $null; $script:VzNext = 0; $script:VzEvents = New-Object System.Collections.ArrayList; $script:VzPort = 9335
$script:VzUA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15"

# (-Events: the page's console and exceptions come over the protocol too -- off by default: while a level is built
# the console can run to thousands of lines, and a page that sent each one here stood still for minutes on this
# machine; errors are read from the game's own collector instead, G.Diag.errors())
function Open-Vz([int]$Port = 9335, [switch]$Events) {
  $script:VzPort = $Port
  $list = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/json" -TimeoutSec 15
  $tab = ($list | Where-Object { $_.type -eq "page" } | Select-Object -First 1).id
  if (-not $tab) { throw "no page in Edge" }
  $script:VzWs = New-Object System.Net.WebSockets.ClientWebSocket
  $script:VzWs.Options.KeepAliveInterval = [TimeSpan]::FromSeconds(20)
  if (-not $script:VzWs.ConnectAsync([Uri]("ws://127.0.0.1:$Port/devtools/page/$tab"), [Threading.CancellationToken]::None).Wait(15000)) { throw "connect timeout" }
  if ($Events) { $null = Call-Vz "Runtime.enable" @{}; $null = Call-Vz "Log.enable" @{} }
  $null = Call-Vz "Page.enable" @{}
  $null = Call-Vz "Inspector.enable" @{}
}
function Send-Vz($method, $params) {
  $script:VzNext++
  $msg = @{ id = $script:VzNext; method = $method; params = $params } | ConvertTo-Json -Depth 20 -Compress
  $bytes = [Text.Encoding]::UTF8.GetBytes($msg)
  if (-not $script:VzWs.SendAsync([ArraySegment[byte]]::new($bytes), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, [Threading.CancellationToken]::None).Wait(15000)) { throw "send timeout" }
  return $script:VzNext
}
# the reply to one call; the page's events met on the way are kept (exceptions, console errors/warnings, log entries)
function Recv-Vz([int]$wantId, [int]$secs) {
  $deadline = (Get-Date).AddSeconds($secs)
  $buf = New-Object byte[] 4194304
  while ((Get-Date) -lt $deadline) {
    $ms = New-Object IO.MemoryStream
    do {
      if ((Get-Date) -ge $deadline -or $script:VzWs.State -ne [System.Net.WebSockets.WebSocketState]::Open) { return $null }
      $cts = New-Object Threading.CancellationTokenSource
      $cts.CancelAfter([Math]::Max(1000, [int](($deadline - (Get-Date)).TotalMilliseconds)))
      try { $r = $script:VzWs.ReceiveAsync([ArraySegment[byte]]::new($buf), $cts.Token).Result } catch { return $null }
      if ($r.MessageType -eq [System.Net.WebSockets.WebSocketMessageType]::Close) { return $null }
      $ms.Write($buf, 0, $r.Count)
    } while (-not $r.EndOfMessage)
    $txt = [Text.Encoding]::UTF8.GetString($ms.ToArray())
    try { $o = $txt | ConvertFrom-Json } catch { continue }
    if ($o.id -eq $wantId) { return $o }
    if ($o.method -eq "Runtime.exceptionThrown") {
      $d = $o.params.exceptionDetails
      $t = if ($d.exception -and $d.exception.description) { $d.exception.description } else { $d.text }
      [void]$script:VzEvents.Add("exception: " + ("$t" -split "`n")[0..2] -join " | ")
    } elseif ($o.method -eq "Runtime.consoleAPICalled" -and ($o.params.type -eq "error" -or $o.params.type -eq "warning")) {
      $a = ($o.params.args | ForEach-Object { if ($_.value) { "$($_.value)" } elseif ($_.description) { "$($_.description)" } else { "" } }) -join " "
      [void]$script:VzEvents.Add("console." + $o.params.type + ": " + $a.Substring(0, [Math]::Min(300, $a.Length)))
    } elseif ($o.method -eq "Log.entryAdded" -and ($o.params.entry.level -eq "error")) {
      [void]$script:VzEvents.Add("log.error: " + $o.params.entry.text + " " + $o.params.entry.url)
    } elseif ($o.method -eq "Inspector.targetCrashed" -or $o.method -eq "Inspector.detached") {
      [void]$script:VzEvents.Add("TARGET " + $o.method + " " + ($o.params | ConvertTo-Json -Compress))
    } elseif ($o.method -eq "Debugger.paused") {
      $script:VzPaused = $o.params
      if ($wantId -eq -1) { return $null }
    } elseif ($o.method -eq "Page.javascriptDialogOpening") {
      [void]$script:VzEvents.Add("DIALOG " + $o.params.type + ": " + $o.params.message)
    }
  }
  return $null
}
function Call-Vz($method, $params, [int]$secs = 30) { $i = Send-Vz $method $params; return Recv-Vz $i $secs }

# the devices of the bug report and two desktops: an iPad asking for the desktop site (Safari's default: a Mac's
# user agent, a touch screen, 1080x778 at 2x), a 1440x900 and a 1920x1080 desktop with a mouse
function Set-VzProfile([string]$Name, [double]$Dpr = 2) {
  if ($Name -eq "ipad-desktopUA") {
    $null = Call-Vz "Emulation.setUserAgentOverride" @{ userAgent = $script:VzUA; platform = "MacIntel" }
    $null = Call-Vz "Emulation.setDeviceMetricsOverride" @{ width = 1080; height = 778; deviceScaleFactor = $Dpr; mobile = $false }
    $null = Call-Vz "Emulation.setTouchEmulationEnabled" @{ enabled = $true; maxTouchPoints = 5 }
    # (what an iPad says of itself, whatever the emulation gives: five touch points, a coarse pointer, no hover)
    # (a stand-in answer for the queries an iPad answers otherwise: a plain object -- a real MediaQueryList's
    # `matches` is a getter that cannot be set)
    $init = "Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5, configurable: true });" +
      "(function () { const mm = window.matchMedia.bind(window); const fake = (q, m) => ({ matches: m, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });" +
      " window.matchMedia = function (q) { if (/\(pointer:\s*coarse\)|\(hover:\s*none\)|\(any-pointer:\s*coarse\)/.test(q)) return fake(q, true); if (/\(pointer:\s*fine\)|\(hover:\s*hover\)/.test(q)) return fake(q, false); return mm(q); }; })();"
    $null = Call-Vz "Page.addScriptToEvaluateOnNewDocument" @{ source = $init }
  } elseif ($Name -eq "native") {
    # (no emulation at all: the window as Edge opened it -- what tools/dev/run-suites.ps1 runs in)
    $null = Call-Vz "Emulation.setTouchEmulationEnabled" @{ enabled = $false }
  } elseif ($Name -eq "desktop-1440") {
    $null = Call-Vz "Emulation.setTouchEmulationEnabled" @{ enabled = $false }
    $null = Call-Vz "Emulation.setDeviceMetricsOverride" @{ width = 1440; height = 900; deviceScaleFactor = 1; mobile = $false }
  } else {
    $null = Call-Vz "Emulation.setTouchEmulationEnabled" @{ enabled = $false }
    $null = Call-Vz "Emulation.setDeviceMetricsOverride" @{ width = 1920; height = 1080; deviceScaleFactor = 1; mobile = $false }
  }
}
function Go-Vz([string]$Url) { $null = Call-Vz "Page.navigate" @{ url = $Url } 30; Start-Sleep -Milliseconds 800 }
# an async JS body (`return x`); the value comes back as JSON and is decoded
function Eval-Vz([string]$Body, [int]$Timeout = 120) {
  $wrapped = "(async () => { " + $Body + "`n })().then((v) => JSON.stringify(v === undefined ? null : v), (e) => JSON.stringify({ __error: String(e && e.stack || e) }))"
  $o = Call-Vz "Runtime.evaluate" @{ expression = $wrapped; awaitPromise = $true; returnByValue = $true; timeout = ($Timeout * 1000) } ($Timeout + 5)
  if ($null -eq $o) { return @{ __error = "timeout" } }
  if ($o.result.exceptionDetails) { return @{ __error = ($o.result.exceptionDetails | ConvertTo-Json -Depth 4 -Compress) } }
  $v = $o.result.result.value
  try { return ($v | ConvertFrom-Json) } catch { return $v }
}
function Tap-Vz([double]$X, [double]$Y) {
  $p = @(@{ x = $X; y = $Y; radiusX = 6; radiusY = 6; force = 1; id = 1 })
  $null = Call-Vz "Input.dispatchTouchEvent" @{ type = "touchStart"; touchPoints = $p } 10
  Start-Sleep -Milliseconds 90
  $null = Call-Vz "Input.dispatchTouchEvent" @{ type = "touchEnd"; touchPoints = @() } 10
}
function Click-Vz([double]$X, [double]$Y) {
  $null = Call-Vz "Input.dispatchMouseEvent" @{ type = "mouseMoved"; x = $X; y = $Y } 10
  $null = Call-Vz "Input.dispatchMouseEvent" @{ type = "mousePressed"; x = $X; y = $Y; button = "left"; clickCount = 1 } 10
  Start-Sleep -Milliseconds 60
  $null = Call-Vz "Input.dispatchMouseEvent" @{ type = "mouseReleased"; x = $X; y = $Y; button = "left"; clickCount = 1 } 10
}
function Key-Vz([string]$Code, [string]$Key = "") {
  if (-not $Key) { $Key = if ($Code -match '^Key(.)$') { $Matches[1].ToLower() } else { $Code } }
  $null = Call-Vz "Input.dispatchKeyEvent" @{ type = "keyDown"; code = $Code; key = $Key } 10
  Start-Sleep -Milliseconds 60
  $null = Call-Vz "Input.dispatchKeyEvent" @{ type = "keyUp"; code = $Code; key = $Key } 10
}
function Shot-Vz([string]$Path) {
  $o = Call-Vz "Page.captureScreenshot" @{ format = "png" } 90
  if ($o -and $o.result -and $o.result.data) { [IO.File]::WriteAllBytes($Path, [Convert]::FromBase64String($o.result.data)); return "saved $Path" }
  return "no screenshot"
}
# where the page's thread is right now (a page that answers nothing): the script paused, its top frames, resumed
function Stack-Vz([int]$Frames = 14) {
  $script:VzPaused = $null
  $null = Call-Vz "Debugger.enable" @{} 30
  $null = Send-Vz "Debugger.pause" @{}
  $null = Recv-Vz -1 40
  $out = @()
  if ($script:VzPaused) {
    $out = @($script:VzPaused.callFrames | Select-Object -First $Frames | ForEach-Object { ($_.functionName + " @ " + ($_.url -replace '^.*/', '') + ":" + ($_.location.lineNumber + 1) + ":" + ($_.location.columnNumber + 1)) })
    $null = Call-Vz "Debugger.resume" @{} 20
  } else { $out = @("not paused within 40 s") }
  $null = Call-Vz "Debugger.disable" @{} 20
  return $out
}
function Close-Vz() {
  try { $null = Call-Vz "Emulation.clearDeviceMetricsOverride" @{} 5; $null = Call-Vz "Emulation.setTouchEmulationEnabled" @{ enabled = $false } 5 } catch {}
  try { $script:VzWs.CloseAsync([System.Net.WebSockets.WebSocketCloseStatus]::NormalClosure, "", [Threading.CancellationToken]::None).Wait(2000) | Out-Null } catch {}
}
