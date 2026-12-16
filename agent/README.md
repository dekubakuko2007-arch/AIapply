# AIapply local runtime

The recommended deployment is local-first: run this companion on your Windows PC. It owns Playwright/Chromium, the persistent browser profile, local résumé file storage and the authenticated local Ollama gateway. The dashboard upload API extracts document text; the companion stores the original file for Playwright. No Railway or paid browser service is required.

## One-time Windows setup

From the repository root:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\\scripts\\setup-local.ps1
.\\scripts\\start-local.ps1
```

Requirements: Node.js 20+ and (for local inference) Ollama. Install Ollama from https://ollama.com/download/windows and pull a model, e.g. `ollama pull qwen2.5:3b`. For 6 GB VRAM / 16 GB RAM, begin with a 3B–4B quantized model. Larger models can run slower when they spill into system RAM.

Setup installs dependencies and Chromium and creates a random bearer token in the gitignored `agent/.aiapply-local.env.ps1`. Browser data is stored outside the repository under `%LOCALAPPDATA%\\AIapply\\browser`. Keep the start terminal open.

In AIapply → Profile & engine set Local worker URL to `http://127.0.0.1:8787`, paste the token printed by the launcher, choose Hybrid (local first) or Local (no remote worker), then select Local Ollama and a model discovered on this PC.

## Local API

All endpoints except `/healthz` require `Authorization: Bearer <token>`.

- `GET /health` — worker health and capabilities.
- `GET /models` — Ollama models for AIapply.
- `POST /ai` — internal local inference contract.
- `GET /v1/models` and `POST /v1/chat/completions` — authenticated OpenAI-compatible local API.
- `POST /resume/extract` — local résumé extraction.
- `/session/*` — persistent Chromium session and user-directed actions.
- `/apply/batch/*` — explicitly approved application batches.

Ollama is only contacted at `127.0.0.1:11434`; do not expose its port publicly. The local companion remains loopback-only unless explicitly configured for public worker mode.

## Safety

- Explicit approval is required for each application batch.
- No CAPTCHA or anti-bot bypass, fabricated candidate facts, automated sign-in, or unknown/legal/sensitive answers.
- Unsupported ATS and ambiguous required fields pause for human review.
- An application is marked submitted only after employer confirmation is detected.
- If the PC or companion is offline, local browser/model work pauses; the hosted dashboard remains available.

For the optional remote worker contract, see `../docs/REMOTE_BROWSER_WORKER.md`. Remote hosting is not needed for the local-first setup.
