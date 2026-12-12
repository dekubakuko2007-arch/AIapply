# AIapply Playwright browser worker

This persistent Node.js + Playwright worker powers extension-free Auto-Apply. Run it locally or deploy the agent directory as a separate container service.

## Local setup

~~~powershell
cd agent
npm install
npx playwright install chromium
$env:AIAPPLY_ORIGIN="http://localhost:3000,https://aiapply-nine.vercel.app"
npm start
~~~

Copy the generated bearer token into AIapply → Profile & engine → Local worker token. Keep the process running while a batch is active. The local worker binds only to 127.0.0.1 and opens a visible Chromium profile by default.

## Remote deployment

See [../docs/REMOTE_BROWSER_WORKER.md](../docs/REMOTE_BROWSER_WORKER.md). Deploy this directory as its own Railway service or persistent container. Set AIAPPLY_PUBLIC_WORKER=true, AIAPPLY_AGENT_TOKEN (32+ random characters), AIAPPLY_ORIGIN, AIAPPLY_BROWSER_DIR=/data/browser and BROWSER_HEADLESS=true. Mount a persistent volume at /data and use the HTTPS public service URL in AIapply.

The remote worker binds to 0.0.0.0 only when AIAPPLY_PUBLIC_WORKER=true. The unauthenticated /healthz endpoint is a minimal liveness check; all application and capability endpoints require the bearer token.

A remote worker has its own Chromium profile and cannot reuse desktop Chrome cookies. Sign in once through AIapply → Profile & engine → Remote browser session: open the employer login page, click the screenshot to focus fields, type credentials into the focused field and click the site's sign-in control. The dashboard clears typed credentials after sending; a persistent /data volume retains the authenticated browser profile. Do not copy browser cookies manually.

## Multi-agent stages

1. Job scout validates the HTTPS employer destination and supported ATS.
2. Candidate-evidence agent checks the verified profile facts required to proceed.
3. Compliance auditor blocks unsupported destinations and missing evidence.
4. Field-evidence mapper can choose a verified profile key for an ordinary, unambiguous field; it cannot invent or return field values.
5. Browser operator runs the Playwright workflow after preflight.
6. Outcome verifier requires employer confirmation before reporting an application as submitted.

Only the browser operator performs page writes. All other specialist stages are read-only or gate-only.

## Safety

- Explicit approval is required for every batch.
- A batch contains only the roles approved at its start.
- No CAPTCHA or anti-bot bypass.
- No automated sign-in or password handling.
- No fabricated profile facts or screening answers.
- Unknown required fields, legal declarations, sensitive questions, custom controls and unsupported ATS pages pause for review.
- A role is never marked submitted unless an employer confirmation signal is detected.
- Follow each employer and job board's automation terms.
