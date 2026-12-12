# AIapply local application engine

AIapply is a local-first job discovery and application automation workspace. It searches public feeds, ranks roles against a candidate's verified profile, queues relevant openings, and processes supported employer application forms through an extension-free Playwright browser worker.

## Browser execution

The dashboard supports **Hybrid**, **Local**, and **Remote** execution. Hybrid tries the local Playwright companion first and falls back to a configured remote worker. The Chrome extension is optional legacy compatibility; it is not required for Auto-Apply.

The worker contract, Railway container, environment variables, persistent-volume setup, multi-agent stages and known limitations are documented in [docs/REMOTE_BROWSER_WORKER.md](docs/REMOTE_BROWSER_WORKER.md).

A remote worker is a separate persistent Chromium profile. It does not inherit Chrome cookies from the desktop. A persistent volume is required to retain its browser profile. Configure an HTTPS worker URL and bearer token in Profile & engine. Ollama remains local-only; cloud model providers can be used with either worker.

## Multi-agent application workflow

Each approved role passes a job-scout destination check, candidate-evidence check and compliance gate before the Playwright browser operator can act. The outcome verifier requires an employer confirmation signal before an application is marked submitted. Only the browser operator has page-write capability.

Every batch still requires explicit approval. Newly discovered roles require a separate approval. CAPTCHA, unknown required fields, sensitive/legal declarations, unsupported ATS and ambiguous form controls pause for human review. No sign-in or anti-bot bypass is performed.

## Existing product capabilities

- Public job feeds and optional ATS board discovery.
- Candidate profile, PDF/DOCX résumé extraction and private Supabase workspace sync.
- Email magic-link and Google OAuth authentication.
- Job ranking using verified profile facts.
- Per-batch approval and application outcome tracking.
- OpenRouter, Groq, Gemini, OpenAI, custom OpenAI-compatible endpoints and local Ollama for supported AI tasks.

Authentication and résumé storage paths are unchanged by the browser-worker architecture. Provider keys and worker tokens are held in browser session storage and are never committed to the repository.

## Verification

Run the repository CI checks:

~~~bash
npm install
npm run typecheck
npm run build
node --check agent/server.mjs
node --check agent/orchestrator.mjs
node scripts/verify-browser-safety.mjs
node scripts/verify-agent-architecture.mjs
~~~

License: MIT.
