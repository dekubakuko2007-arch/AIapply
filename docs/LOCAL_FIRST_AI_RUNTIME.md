# AIapply local-first runtime

AIapply can run its browser and model runtime on the user\x27s Windows PC without Railway or a paid browser service. The dashboard connects directly from the browser to the authenticated local companion. The companion owns Playwright, Chromium, résumé extraction and the local AI gateway. Ollama remains bound to loopback and is never exposed publicly.

## Architecture

- Hosted dashboard: existing Vercel app and authentication.
- Local companion: `http://127.0.0.1:8787` (Playwright, persistent Chromium, local API).
- Local model server: `http://127.0.0.1:11434` (Ollama, private loopback only).
- The browser dashboard calls the companion directly; local prompts do not pass through Vercel.

## Windows setup

From the repository root, open PowerShell and run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\setup-local.ps1
.\scripts\start-local.ps1
```

Install Node.js 20+ and Ollama first if needed. Pull a compact model appropriate for 6 GB VRAM / 16 GB RAM, for example `ollama pull qwen2.5:3b`. Larger models may spill into system RAM and respond more slowly. Use the exact name from `ollama list`.

The setup script installs worker dependencies and Playwright Chromium and generates a random local bearer token in `agent/.aiapply-local.env.ps1`. That file is gitignored. The browser profile is stored under `%LOCALAPPDATA%\AIapply\browser`, outside the repository.

In AIapply → Profile & engine set Local worker URL to `http://127.0.0.1:8787`, paste the token printed by the launcher, choose **Hybrid** (local-first) or **Local** (zero-cloud worker execution), then select **Local Ollama** and a discovered model. Keep the launcher terminal open while using the companion.

## Local authenticated API

Every route except `/healthz` requires `Authorization: Bearer <local-worker-token>`.

| Route | Purpose |
|---|---|
| `GET /health` | Worker status and capabilities |
| `GET /models` | Ollama model inventory for AIapply |
| `POST /ai` | AIapply internal local inference |
| `GET /v1/models` | OpenAI-compatible model list |
| `POST /v1/chat/completions` | OpenAI-compatible non-streaming inference |
| `POST /resume/extract` | Local résumé extraction |
| `/session/*` | Persistent Chromium session and user-directed actions |
| `/apply/batch/*` | Explicitly approved application batches |

Example PowerShell request:

```powershell
$token = "PASTE_LOCAL_WORKER_TOKEN"
$headers = @{ Authorization = "Bearer $token"; "Content-Type" = "application/json" }
$body = @{ model = "qwen2.5:3b"; messages = @(@{ role = "user"; content = "Reply READY." }) } | ConvertTo-Json -Depth 8
Invoke-RestMethod "http://127.0.0.1:8787/v1/chat/completions" -Method Post -Headers $headers -Body $body
```

The companion only forwards model requests to `127.0.0.1:11434`; it does not accept arbitrary model endpoint URLs. Do not bind Ollama to `0.0.0.0` or expose port 11434 through a tunnel.

## Availability and safety

When the PC is off or the companion is stopped, local AI and browser automation pause; the hosted dashboard remains available. Hybrid mode may use a separately configured remote browser worker as fallback, but Ollama remains local. Applications are not reported as submitted without employer confirmation. Batch approval and manual CAPTCHA, unsupported ATS and sensitive-field review gates remain active.

A remote Vercel server cannot directly reach a user\x27s `localhost`. If cross-device local-runtime access is needed later, use an authenticated outbound-polling design or a private tunnel with strict access controls—not a public Ollama port.
