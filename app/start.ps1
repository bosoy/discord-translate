# Discord Web Translate - launch Discord with a DevTools port and start the bridge.
# ASCII only (Windows console / cmd compatibility).
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$cdpPort = if ($env:DT_CDP_PORT) { [int]$env:DT_CDP_PORT } else { 9222 }
$discord = Join-Path $env:LOCALAPPDATA 'Discord\Discord.exe'
if (-not (Test-Path $discord)) {
  Write-Host ('Discord.exe not found: ' + $discord)
  exit 1
}

function Test-Cdp {
  try {
    $null = Invoke-WebRequest -UseBasicParsing -Uri ('http://127.0.0.1:' + $cdpPort + '/json/version') -TimeoutSec 2
    return $true
  } catch {
    return $false
  }
}

if (-not (Test-Cdp)) {
  $procs = @(Get-Process -Name Discord -ErrorAction SilentlyContinue)
  if ($procs.Count -gt 0) {
    Write-Host 'Discord is running without the debug port, restarting it...'
    foreach ($p in $procs) { try { $null = $p.CloseMainWindow() } catch {} }
    Start-Sleep -Seconds 3
    Get-Process -Name Discord -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
  }
  Write-Host 'Starting Discord with --remote-debugging-port=' $cdpPort
  Start-Process -FilePath $discord -ArgumentList ('--remote-debugging-port=' + $cdpPort)
  $ok = $false
  for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-Cdp) { $ok = $true; break }
  }
  if (-not $ok) {
    Write-Host 'Discord debug port did not open (is Discord updated / antivirus blocking?)'
    exit 1
  }
}

& node (Join-Path $root 'bridge.js')
