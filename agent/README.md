# AIapply Local Agent (Windows)

The local agent opens application pages in a persistent Playwright browser, fills basic identity/contact fields from your profile, and proxies private AI inference to Ollama on your PC. It does not auto-submit forms, bypass CAPTCHA, evade login, or circumvent platform restrictions.

## Requirements
- Windows 10/11
- Node.js 20+

## Setup (PowerShell)
```powershell
cd agent
npm install
npx playwright install chromium
$env:AIAPPLY_ORIGIN="https://YOUR-VERCEL-DOMAIN.vercel.app"
npm start
```
For local web development, use `http://localhost:3000` as the origin.

Copy the access token printed in the terminal into AIapply → Profile & AI → Windows local agent. Keep the terminal running while using browser assistance.

## Local AI with Ollama
1. Install and start [Ollama](https://ollama.com/).
2. Pull a model that fits your hardware, for example one you already use locally.
3. Run `ollama list` and copy the exact model name.
4. In AIapply → Profile & AI, select **Ollama (local)** and enter that model name.
5. Keep both Ollama and this local agent running. AI requests are sent to `127.0.0.1:11434` by the local agent and do not pass through Vercel or a hosted AI provider.

The local browser helper only fills recognizable basic fields (name, email, phone, location and public profile links). It deliberately skips sensitive demographic, eligibility, salary and free-response screening questions. Review all fields and submit manually.

## Security
- Listens only on 127.0.0.1.
- Requires a random bearer token on every request.
- Restricts cross-origin requests to AIAPPLY_ORIGIN.
- Persists browser cookies/profile locally in agent/.aiapply-browser.
- Never sends your browser profile or credentials to AIapply servers.
- The token is local-only; do not share it or commit it.
