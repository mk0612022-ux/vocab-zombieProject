# Dev-only. Takes ONE POST on http://localhost:<Port>/ and writes its body (UTF-8) to -Out, then stops -- for a page
# (the browser pane) to hand a file to the disk: a save fixture, a long result. Bound to localhost only.
#   powershell -File tests\e2e\recv.ps1 -Port 8092 -Out tests\fixtures\x.json      then, in the page:
#   fetch("http://localhost:8092/", { method: "POST", body: text })
param([int]$Port = 8092, [Parameter(Mandatory = $true)][string]$Out, [int]$TimeoutSec = 300)
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Port/")
$l.Start()
"listening on $Port"
$task = $l.GetContextAsync()
if (-not $task.Wait($TimeoutSec * 1000)) { $l.Stop(); "timeout"; exit 1 }
$ctx = $task.Result
$ctx.Response.AddHeader("Access-Control-Allow-Origin", "*")
if ($ctx.Request.HttpMethod -eq "OPTIONS") { $ctx.Response.AddHeader("Access-Control-Allow-Methods", "POST"); $ctx.Response.StatusCode = 204; $ctx.Response.Close(); $task = $l.GetContextAsync(); if (-not $task.Wait($TimeoutSec * 1000)) { $l.Stop(); "timeout"; exit 1 }; $ctx = $task.Result; $ctx.Response.AddHeader("Access-Control-Allow-Origin", "*") }
$r = New-Object IO.StreamReader($ctx.Request.InputStream, [Text.Encoding]::UTF8)
$body = $r.ReadToEnd()
[IO.File]::WriteAllText($Out, $body, (New-Object Text.UTF8Encoding $false))
$ctx.Response.StatusCode = 200
$ctx.Response.Close()
$l.Stop()
"wrote " + $body.Length + " chars to $Out"
