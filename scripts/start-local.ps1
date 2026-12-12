$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Agent = Join-Path $Root "agent"
$EnvFile = Join-Path $Agent ".aiapply-local.env.ps1"
if (-not (Test-Path $EnvFile)) { throw "Run .\scripts\setup-local.ps1 first." }

# Detect and explain legacy malformed files before dot-sourcing them.
try {
  $envText = Get-Content -Path $EnvFile -Raw
  $null = [scriptblock]::Create($envText)
} catch {
  throw "The local environment file is malformed. Run .\scripts\setup-local.ps1 to repair it; your existing token will be preserved."
}
. $EnvFile
if (-not $env:AIAPPLY_AGENT_TOKEN -or $env:AIAPPLY_AGENT_TOKEN.Length -lt 32) { throw "Invalid local token. Run .\scripts\setup-local.ps1." }

try {
  $null = Invoke-RestMethod "http://127.0.0.1:11434/api/tags" -TimeoutSec 3
  Write-Host "Ollama online" -ForegroundColor Green
} catch {
  Write-Warning "Ollama offline; browser automation still works, local AI does not."
}
Write-Host "Worker: http://127.0.0.1:8787" -ForegroundColor Cyan
Write-Host "Local worker token (paste into AIapply > Profile & engine):" -ForegroundColor Yellow
Write-Host $env:AIAPPLY_AGENT_TOKEN
Write-Host "Keep this terminal open." -ForegroundColor DarkGray
Push-Location $Agent
try { npm start } finally { Pop-Location }
