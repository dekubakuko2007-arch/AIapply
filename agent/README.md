# AIapply Local Agent (Windows)

The local agent opens application pages in a persistent Playwright browser on your own PC. It does not auto-submit forms, bypass CAPTCHA, evade login, or circumvent platform restrictions.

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

## Security
- Listens only on 127.0.0.1.
- Requires a random bearer token on every request.
- Restricts cross-origin requests to AIAPPLY_ORIGIN.
- Persists browser cookies/profile locally in agent/.aiapply-browser.
- Never sends your browser profile or credentials to AIapply servers.
- The token is local-only; do not share it or commit it.
