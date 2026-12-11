# AIapply local application engine

A Windows-first Playwright companion that runs the user's approved Auto-Apply batches locally.

## Setup
~~~powershell
cd agent
npm install
npx playwright install chromium
$env:AIAPPLY_ORIGIN="https://aiapply-git-feature-experience-engine-v2-ss-9874.vercel.app"
npm start
~~~

Copy the one-time bearer token printed at startup into AIapply → Profile & engine. Keep the terminal open while a batch is running.

## Batch automation
1. Build a queue from Discover jobs.
2. Select roles and explicitly confirm the batch in AIapply.
3. The companion processes one role at a time, up to 100 per batch.
4. It opens the final employer URL, checks the destination ATS, inspects visible fields, and fills only fields mapped to verified candidate profile data.
5. It advances only when one clear Next/Continue control is present.
6. It submits only when required fields are complete and exactly one clear final Submit control is present.
7. It waits for an employer confirmation. Only a detected confirmation is reported as Applied.
8. Each result is polled by the dashboard. The user can pause after the current role.

## Supported ATS destinations
Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee and Workday.

The destination is checked after redirects. Other sites are skipped for manual submission. A batch is sequential, not parallel, to avoid duplicate sessions and reduce the chance of form state collisions.

## Safety boundaries
- Explicit batch approval is required.
- No CAPTCHA or anti-bot bypass.
- No automated sign-in or password handling.
- No fabricated profile facts or screening answers.
- Required unknown fields, non-resume file uploads, legal declarations and custom controls pause for review. A PDF/DOC/DOCX resume uploaded through Profile & engine is stored locally and attached to recognised resume fields.
- No application is marked as submitted without an employer confirmation signal.
- Follow each employer and job board's automation terms.

## Local AI
Install and start Ollama on the same Windows PC as this companion. Confirm `http://127.0.0.1:11434/api/tags` responds and that your model is listed by `ollama list`. AIapply → Profile & engine → Application preferences → choose **Local Ollama** → **Load models from this PC**. Select an installed model such as `qwen3:8b` or `qwen3:4b`; no API key is required. The companion discovers models from Ollama and sends AI requests to `127.0.0.1:11434`. Résumé extraction uses the selected local model and returns only facts found in the résumé; missing fields remain blank for you to complete. The companion must be restarted after updating this repository.

## Security
- Binds only to 127.0.0.1.
- Requires a random bearer token.
- Allows only the configured dashboard origin.
- Browser profile, cookies and credentials remain on this computer.
- Rejects non-HTTPS job application URLs, except trusted Adzuna tracking redirects.
- Never commit the bearer token or candidate profile to Git.
