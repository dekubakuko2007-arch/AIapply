$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Agent = Join-Path $Root "agent"
$EnvFile = Join-Path $Agent ".aiapply-local.env.ps1"
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Install Node.js 20+ first: https://nodejs.org/" }
$major = [int](node -p "process.versions.node.split('.')[0]")
if ($major -lt 20) { throw "Node.js 20+ required." }
Push-Location $Agent
try { npm install --no-audit --no-fund; if ($LASTEXITCODE -ne 0) { throw "npm install failed" }; npx playwright install chromium; if ($LASTEXITCODE -ne 0) { throw "Chromium install failed" } } finally { Pop-Location }
try { $tags = Invoke-RestMethod "http://127.0.0.1:11434/api/tags" -TimeoutSec 4; Write-Host ("Ollama models: " + (($tags.models | ForEach-Object name) -join ", ")) -ForegroundColor Green } catch { Write-Warning "Ollama is offline. Install/start Ollama and pull a model to enable local AI." }
if (-not (Test-Path $EnvFile)) { $bytes = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes); $token = [Convert]::ToBase64String($bytes).TrimEnd("=").Replace("+","-").Replace("/","_"); $lines = @('$env:AIAPPLY_AGENT_TOKEN = "' + $token + '"', '$env:AIAPPLY_ORIGIN = "http://localhost:3000,https://aiapply-nine.vercel.app"', '$env:AIAPPLY_BROWSER_DIR = (Join-Path $env:LOCALAPPDATA "AIapply\browser")', '$env:BROWSER_HEADLESS = "false"'); Set-Content -Path $EnvFile -Value $lines -Encoding ASCII }
Write-Host "Setup complete. Run .\scripts\start-local.ps1" -ForegroundColor Green
