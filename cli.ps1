$ErrorActionPreference = 'Stop'
if (-not $env:OPENCLAW_HOME) { $env:OPENCLAW_HOME = $PSScriptRoot }
if (-not $env:OPENCLAW_STATE_DIR) { $env:OPENCLAW_STATE_DIR = Join-Path $PSScriptRoot '.state' }
if (-not $env:OPENCLAW_CONFIG_PATH) { $env:OPENCLAW_CONFIG_PATH = Join-Path $PSScriptRoot 'openclaw.json' }
if (-not (Test-Path $env:OPENCLAW_CONFIG_PATH)) {
    Write-Error "Missing OpenClaw config at $env:OPENCLAW_CONFIG_PATH. Copy openclaw.example.json to openclaw.json first."
    exit 1
}
$openclawCmd = Join-Path $PSScriptRoot 'node_modules\.bin\openclaw.cmd'
if (-not (Test-Path $openclawCmd)) {
    Write-Error "OpenClaw CLI not found at $openclawCmd. Run npm install first."
    exit 1
}
& $openclawCmd @args
