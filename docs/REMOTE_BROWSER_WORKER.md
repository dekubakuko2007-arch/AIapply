# AIapply extension-free browser worker

AIapply's dashboard talks to a browser-worker HTTP contract. The worker owns the Playwright browser and persistent browser profile; the dashboard does not need a Chrome extension.

## Hybrid routing

- Local worker first: the dashboard tries the local companion (http://127.0.0.1:8787) and falls back to the configured remote worker if the local process is unavailable.
- Remote worker: the dashboard sends requests directly to the HTTPS worker URL.
- Local-only services: Ollama model discovery and local résumé extraction remain on the local companion. Cloud model providers use the dashboard's existing model API route.

The active worker is sticky for the current page session so a batch start, status poll, live frame and stop request stay on the same worker. After a reload, AIapply probes local first and falls back to remote. If a model is configured, the selected provider key is sent over the worker connection for that batch and held in worker memory only; it is not written to disk or returned in status responses. The field-evidence agent may choose a verified profile key, never invent a field value. Local Ollama is available only when the local worker is selected.

## Deploy a remote worker

Deploy the agent/ directory as its own Railway service (or any persistent container host that supports Playwright). Configure:

| Variable | Required | Value |
|---|---:|---|
| AIAPPLY_PUBLIC_WORKER | Yes | true |
| AIAPPLY_AGENT_TOKEN | Yes | A long random secret (32+ characters) |
| AIAPPLY_ORIGIN | Yes | https://aiapply-nine.vercel.app and any exact preview origins you use |
| AIAPPLY_BROWSER_DIR | Yes | /data/browser |
| BROWSER_HEADLESS | Yes | true |
| PORT | Host-provided | Usually 8787 |

Attach a persistent volume at /data; without it, browser cookies and authenticated employer sessions may be lost on restart. Use HTTPS at the host's public URL. Copy the worker token into AIapply's Remote worker token field. Never put it in GitHub or a NEXT_PUBLIC_* variable.

The container installs Chromium with the same Playwright package version resolved during its build. Do not run Chromium inside the Vercel serverless app: the worker is a separate persistent process.

## Worker contract

The dashboard uses the same authenticated routes for local and remote workers:

- GET /health (bearer-authenticated capabilities)
- GET /healthz (minimal unauthenticated platform liveness probe)
- GET /models (local Ollama only)
- POST /profile/resume
- POST /session/open (open an employer login page in the persistent worker browser)
- GET /session/frame (capture the current browser view)
- POST /session/action (user-directed click, type, safe key or scroll)
- POST /apply/batch/start
- GET /apply/batch/status?id=...
- GET /apply/batch/frame?id=...
- POST /apply/batch/stop

Every worker operation requires Authorization: Bearer <AIAPPLY_AGENT_TOKEN>; only the minimal platform liveness endpoint /healthz is unauthenticated. Browser requests require the dashboard origin to be in AIAPPLY_ORIGIN. The worker binds to 0.0.0.0 only when AIAPPLY_PUBLIC_WORKER=true; local mode remains bound to 127.0.0.1.

## Multi-agent execution

Each application passes narrow specialist gates:

1. Job scout validates the HTTPS destination and supported ATS.
2. Candidate-evidence agent exposes only supplied profile facts.
3. Compliance auditor blocks missing evidence and unsafe paths.
4. Field-evidence mapper may map ordinary, unambiguous controls to a verified profile key; it cannot generate field values.
5. Browser operator runs the Playwright workflow only after preflight.
6. Outcome verifier checks the employer confirmation signal before reporting applied.

The browser operator remains sequential per employer host. A review gate pauses the batch. The workflow never bypasses CAPTCHA, invents candidate facts, answers unknown/legal/sensitive questions, automates sign-in, or submits a role outside the explicitly approved batch.

## Limitations

A remote worker is not a free browser service by itself: it needs a persistent host, a persistent disk for browser profiles, and the user's employer login session. The remote worker uses its own Chromium profile; it does not inherit Chrome cookies from the user's desktop. The dashboard includes a remote browser sign-in panel: open the employer login URL, click the screenshot to focus fields, type credentials into the focused field, and click the site's own sign-in control. This session persists when /data is mounted. Text typed into the panel is cleared after sending and is not saved by AIapply. CAPTCHA and anti-bot challenges remain manual.
