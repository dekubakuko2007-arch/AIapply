# AIapply — intelligent job application engine

AIapply is a local-first job discovery and application automation workspace. It searches public feeds, ranks roles against a candidate's verified profile, queues relevant openings, and processes supported employer application forms through an extension-free hybrid Playwright browser worker.

## Product workflow
1. **Discover** — search global public job feeds and optional employer ATS boards without pasting sources.
2. **Rank** — extract PDF/DOCX resume text locally and score roles against the candidate's verified skills, experience, education and target roles.
3. **Queue** — add high-match roles to a shortlist and choose which ones to process.
4. **Auto-Apply** — explicitly approve each batch of up to 1,000 selected roles. The Playwright worker visits supported ATS forms, fills recognised profile fields, navigates clear multi-step forms and clicks the final Submit control only for roles covered by that batch approval. Newly discovered roles require a separate batch approval.
5. **Track** — show per-role results, confirmed submissions, skipped roles and applications paused for review.
6. **Refresh** — while Discover is open, refresh the connected feeds every 60 seconds; when the workspace is opened, perform a daily feed check if the previous check is more than 24 hours old.

There is no application-credit or daily cap in the app. Batch size is limited to 1,000 to keep a browser run observable and recoverable; run additional batches whenever needed. Actual throughput depends on employer form compatibility, network, browser stability and provider restrictions.

## Job sources
Global public feeds:
- Himalayas — https://himalayas.app/api
- Remotive — https://remotive.com/remote-jobs/api
- Jobicy — https://jobicy.com/api
- Arbeitnow — https://www.arbeitnow.com/blog/job-board-api
- Remote OK — https://remoteok.com/faq (credit Remote OK and preserve original listing links)

Optional employer boards: Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee and Workday.

Optional Adzuna regional feed:
1. Register a developer app at https://developer.adzuna.com/
2. Add App ID and App Key in Profile & engine.
3. Keys are held in browser session storage and sent only with the search request; they are not synced to the cloud workspace.
4. Free-tier quotas and API terms apply.

Provider terms, source attribution, rate limits and location restrictions take precedence. AIapply does not re-syndicate provider listings to other job boards.

## Auto-Apply compatibility and safety
The Playwright worker currently supports application-form preparation and batch-approved submission for:
- Greenhouse
- Lever
- Ashby
- Workable
- SmartRecruiters
- Recruitee
- Workday

A batch requires a clear, explicit confirmation immediately before it starts. That approval covers only the roles listed in the batch; newly discovered roles are never appended to an approved run and must be approved in a separate batch. The engine runs one role at a time, detects duplicate applications, fills only recognisable profile fields and advances only through a single unambiguous Next/Continue action. It clicks one uniquely identified final Submit control only after all required fields are safely complete, then marks the role submitted only when an employer confirmation page or message is detected. If confirmation is ambiguous, the page is left open and the role is marked needs-review, not submitted.

It pauses or skips when:
- the destination is not a supported ATS;
- a CAPTCHA or anti-bot challenge is present;
- a required answer is missing or cannot be mapped to the candidate's verified profile;
- an employer asks for legal, demographic, work-authorisation, sponsorship, salary or other sensitive declarations;
- an upload or custom interactive control needs manual handling;
- the form's next or final action is ambiguous.

The engine never bypasses CAPTCHA, automates sign-in, invents qualifications, fabricates screening answers, or marks a role as submitted without a detected employer confirmation. It does not answer legal attestations, demographic questions, work-authorisation or sponsorship declarations, salary questions, or unknown required fields. Unsupported pages remain manual. Do not use automation where an employer or job board prohibits it.

## Optional legacy Chrome extension queue mode

This integration is retained for compatibility only. The primary Auto-Apply path is extension-free and uses the local/remote Playwright worker configured in Profile & engine.

The Manifest V3 extension uses the candidate's existing Chrome profile at no browser-service cost. From the selected application queue, **Use Chrome** opens each supported ATS page in a dedicated employer tab while preserving the dashboard. The extension reports visible field labels and required flags without reading existing field values. The configured AI provider can propose values from the verified candidate profile; the candidate can edit each proposal and must explicitly approve filling. Passwords, file inputs, checkboxes, radios, sensitive declarations and final submission are excluded. The candidate completes résumé uploads, legal declarations, CAPTCHA and final submission manually.

Install the unpacked `browser-extension` directory from Chrome's extensions page with Developer mode enabled. Reload the extension after updating the repository, then use Profile & engine → Test extension. The dashboard origin allowlist includes localhost, the current production hostname (`https://aiapply-nine.vercel.app`) and legacy preview/production aliases.

## Candidate profile and AI
Candidate facts are stored locally by default. Hosted AI providers (OpenRouter, Groq, Gemini, OpenAI and custom OpenAI-compatible endpoints) are optional for role matching and application-content tailoring. Keys are stored in browser session storage. Local Ollama can be reached through the companion. AI must use only candidate-supplied facts.

## Local and remote Playwright browser workers

The worker supports Hybrid (local first, remote fallback), Local-only and Remote-only execution. The remote worker is a separate persistent Playwright container; it does not inherit desktop Chrome cookies. See [docs/REMOTE_BROWSER_WORKER.md](docs/REMOTE_BROWSER_WORKER.md) for deployment, CORS, bearer-token and persistent-volume configuration.
Requirements: Windows 10/11 and Node.js 20+.

~~~powershell
git clone https://github.com/dekubakuko2007-arch/AIapply.git
cd AIapply\agent
npm install
npx playwright install chromium
$env:AIAPPLY_ORIGIN="http://localhost:3000,https://aiapply-nine.vercel.app,https://aiapply-git-feature-experience-engine-v2-ss-9874.vercel.app,https://aiapply-ss-9874.vercel.app"
npm start
~~~

Copy the bearer token printed at startup into Profile & engine. Keep the process open while a batch is running. The persistent Chromium profile, cookies and credentials stay on the user's PC. Auto-Apply streams live employer-page frames directly from this local companion to the dashboard; screenshots are not uploaded to Supabase.

## Deploy on Vercel Hobby

The web application is deployed through the repository's Vercel Git integration.

1. Connect this GitHub repository to the existing Vercel project named `aiapply`.
2. Keep the production branch set to `main`; pushes to feature branches and pull requests should create preview deployments when Vercel's deployment quota allows.
3. Use the existing project settings and environment variables; do not create duplicate projects or change the production domain.
4. Keep the project on the Free/Hobby tier. Do not upgrade, enable paid add-ons, or allow paid overages.
5. Keep the Playwright browser worker outside Vercel serverless functions. Use the local companion or deploy the separate persistent worker described in [docs/REMOTE_BROWSER_WORKER.md](docs/REMOTE_BROWSER_WORKER.md).

Vercel's free-tier quotas and eligibility rules apply. If a deployment is blocked by a platform quota, wait for the quota window to reset rather than upgrading or attempting to bypass the limit.

The minute refresh runs only while the workspace is open in a visible browser tab. The daily check runs when the workspace is opened after the 24-hour interval. This is not a background crawler that scans every job website while the browser is closed. Provider rate limits and terms apply.

## Authentication and cloud workspace
AIapply includes a cinematic sign-in page at `/auth` with email magic links and Google OAuth. The feature preview branch is configured with a dedicated Supabase project and a public publishable key; no service-role key is exposed to the browser.

The Supabase project contains `public.user_workspace` with row-level security. Each account can read and update only its own workspace row.

Before enabling sign-in on a new deployment:
1. In Supabase Dashboard → Authentication → URL Configuration, set the Site URL to the deployed AIapply URL and add the exact `/auth` redirect URL to the Redirect URLs allowlist.
2. In Authentication → Providers, enable Email. Configure Google OAuth with your own Google Cloud OAuth client ID and secret before using the Google button.
3. Configure a production-grade SMTP provider for regular email magic-link sign-ins; the default email service has testing and usage restrictions.
4. Gmail verification-message reading needs a separate explicit Gmail OAuth consent flow, minimum Gmail read scope, any required Google verification, secure server-side token storage and revocation. Signing into AIapply with Google does not itself grant Gmail mailbox access.
5. Keep Supabase service-role and Google client secrets server-side only. Never place them in `NEXT_PUBLIC_*` variables.

The feature preview has its Supabase URL and public publishable key in Vercel Preview environment variables. Production remains untouched until the branch is reviewed and merged. Local use can continue without cloud sign-in.

## Run locally
~~~bash
npm install
npm run dev
~~~

Open http://localhost:3000.

## Verify
~~~bash
npm audit --audit-level=high
npm run typecheck
npm run build
npm --prefix agent install
npm --prefix agent audit --audit-level=high
node --check agent/server.mjs
node --check agent/orchestrator.mjs
node scripts/verify-agent-architecture.mjs
~~~

## Honest limits
This is not a universal bot for every employer website. Public feeds are not a complete index of every opening. Employer application flows vary, and custom widgets, legal declarations and open-ended screening questions may require manual work. The user's own PDF/DOC/DOCX resume can be stored on the local companion and attached to a recognised resume field. No third-party platform's automation terms are overridden. Batch size is 1,000 per run, with no daily application cap imposed by AIapply itself.

License: MIT.
