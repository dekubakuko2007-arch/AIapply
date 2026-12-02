# AIapply local browser companion
Runs on Windows, opens employer application pages, inspects visible controls and fills recognisable, non-sensitive profile fields.

## Setup
~~~powershell
cd agent
npm install
npx playwright install chromium
$env:AIAPPLY_ORIGIN="https://aiapply-nine.vercel.app"
npm start
~~~
Copy the bearer token printed at startup into AIapply → Profile & tools.

## Multi-step flow
1. Open an application in the companion.
2. Use Inspect current step to review detected controls.
3. Use Fill safe fields for name, email, phone, location and public profile links.
4. Review the page and click the employer's Next/Continue control yourself.
5. Repeat inspect/fill on subsequent steps.
6. Complete custom questions, declarations, uploads, CAPTCHA and sign-in yourself.
7. Review and click final Submit on the employer's site.

The companion never clicks Next or Submit, bypasses CAPTCHA, automates login, answers eligibility declarations or invents screening answers.

## Local AI
Run Ollama locally. The companion forwards requests to http://127.0.0.1:11434/v1/chat/completions.

## Security
- Binds only to 127.0.0.1 and requires a random bearer token.
- Allows only the configured dashboard origin.
- Browser profile, cookies and credentials stay on this PC.
- Rejects non-HTTPS application URLs.
- Never expose the token or commit it to Git.