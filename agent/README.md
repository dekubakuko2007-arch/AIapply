# AIapply local browser companion
Runs on Windows, opens employer application pages, inspects visible controls and fills recognisable, non-sensitive profile fields.

## Setup
~~~powershell
cd agent
npm install
npx playwright install chromium
$env:AIAPPLY_ORIGIN="https://aiapply-ss-9874.vercel.app"
npm start
~~~
Copy the bearer token printed at startup into AIapply → Profile & tools.

## Multi-step flow
1. Open an application from the application log. The companion opens it in a persistent Chromium profile.
2. Use Inspect current step to review detected controls.
3. Use Fill safe fields for recognisable profile fields, including name, email, phone, location, education, skills and public profile links.
4. Review the page. Fill + next step may click one clearly labelled Next/Continue control after you explicitly trigger it.
5. Repeat inspect/fill on subsequent steps.
6. Complete custom questions, declarations, uploads, CAPTCHA and sign-in yourself.
7. On supported ATS hosts, Submit reviewed application can click one unambiguous final Submit control after a separate confirmation dialog.
8. Verify the employer confirmation. The tracker changes to Applied only when a clear confirmation message is detected.

The companion never bypasses CAPTCHA, automates login, answers eligibility declarations or invents screening answers. Unsupported or ambiguous forms remain manual.

## Local AI
Run Ollama locally. The companion forwards requests to http://127.0.0.1:11434/v1/chat/completions.

## Security
- Binds only to 127.0.0.1 and requires a random bearer token.
- Allows only the configured dashboard origin.
- Browser profile, cookies and credentials stay on this PC.
- Rejects non-HTTPS application URLs.
- Never expose the token or commit it to Git.