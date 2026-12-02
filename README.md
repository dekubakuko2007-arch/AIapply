# AIapply — intelligent job application engine

AIapply is a local-first job discovery and application automation workspace. It searches public feeds, ranks roles against a candidate's verified profile, queues relevant openings, and processes supported employer application forms in batches through a local browser companion.

## Product workflow
1. **Discover** — search global public job feeds and optional employer ATS boards without pasting sources.
2. **Rank** — score roles against the candidate's target roles, skills and profile context.
3. **Queue** — add high-match roles to a shortlist and choose which ones to process.
4. **Auto-Apply** — run a user-authorised batch of up to 100 roles at a time. The local browser engine visits supported ATS forms, fills recognised profile fields, navigates clear multi-step forms, and submits only when required fields are safely completed.
5. **Track** — show per-role results, confirmed submissions, skipped roles and applications paused for review.

There is no application-credit or daily cap in the app. Batch size is limited to 100 to keep a browser run observable and recoverable; run additional batches whenever needed. Actual throughput depends on employer form compatibility, network, browser stability and provider restrictions.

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
The local browser companion currently supports final-form automation for:
- Greenhouse
- Lever
- Ashby
- Workable
- SmartRecruiters
- Recruitee
- Workday

A batch requires a clear, explicit user confirmation. The engine runs one role at a time, detects duplicate applications, fills only recognisable profile fields, advances only through a single unambiguous Next/Continue action, and clicks a single unambiguous final Submit control only after required fields are complete.

It pauses or skips when:
- the destination is not a supported ATS;
- a CAPTCHA or anti-bot challenge is present;
- a required answer is missing or cannot be mapped to the candidate's verified profile;
- an employer asks for legal, demographic, work-authorisation, sponsorship, salary or other sensitive declarations;
- an upload or custom interactive control needs manual handling;
- the form's next or final action is ambiguous.

The engine never bypasses CAPTCHA, automates sign-in, invents qualifications, fabricates screening answers, or marks a role as submitted without a detected employer confirmation. Unsupported pages remain manual. Do not use automation where an employer or job board prohibits it.

## Candidate profile and AI
Candidate facts are stored locally by default. Hosted AI providers (OpenRouter, Groq, Gemini) are optional for role matching and application-content tailoring. Keys are stored in browser session storage. Local Ollama can be reached through the companion. AI must use only candidate-supplied facts.

## Local browser companion
Requirements: Windows 10/11 and Node.js 20+.

~~~powershell
git clone https://github.com/dekubakuko2007-arch/AIapply.git
cd AIapply\agent
npm install
npx playwright install chromium
$env:AIAPPLY_ORIGIN="https://aiapply-ss-9874.vercel.app"
npm start
~~~

Copy the bearer token printed at startup into Profile & engine. Keep the process open while a batch is running. The persistent Chromium profile, cookies and credentials stay on the user's PC.

## Deploy on Railway

AIapply is configured to run as a standard Node.js container on Railway. This avoids Vercel's per-day deployment ceiling and supports long-running Node processes.

1. Open https://railway.com/new and choose **Deploy from GitHub repo**.
2. Select `dekubakuko2007-arch/AIapply` and deploy the `main` branch.
3. Railway detects the root `Dockerfile` and builds the Next.js production app.
4. In the service's Settings → Networking, generate a public domain.
5. Confirm the service health check passes at `/api/health`.
6. Add optional `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` variables only if cloud sync has been configured in Supabase. Do not add a service-role key.
7. Set the generated public domain as `AIAPPLY_ORIGIN` when starting the local Windows browser companion.

The Railway service hosts the web application and API routes. The Playwright browser companion remains on the user's Windows PC: it must not be moved into the public web container because it handles the user's local browser profile, resume files and application sessions.

Railway uses usage-based billing. Set a monthly spend limit and usage alerts in the Railway workspace before scaling. The Hobby plan's $5 monthly minimum includes $5 of usage credit; compute and bandwidth beyond included credits are billed according to usage.

## Supabase cloud workspace
The repository includes \`supabase/schema.sql\` for a per-user workspace table with row-level security.
1. Create or select a Supabase project.
2. Run \`supabase/schema.sql\` in its SQL Editor.
3. Configure the project URL and public publishable/anon key in Profile & engine, or set \`NEXT_PUBLIC_SUPABASE_URL\` and \`NEXT_PUBLIC_SUPABASE_ANON_KEY\` in the deployment.
4. Configure the deployed URL in Supabase Auth redirect URLs.
5. Sign in with the email magic link.

Only the public key belongs in the browser. Never expose a service-role or secret key. RLS limits each account to its own workspace row. Local use does not require Supabase.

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
~~~

## Honest limits
This is not a universal bot for every employer website. Public feeds are not a complete index of every opening. Employer application flows vary, and custom widgets, legal declarations and open-ended screening questions may require manual work. The user's own PDF/DOC/DOCX resume can be stored on the local companion and attached to a recognised resume field. No third-party platform's automation terms are overridden. Batch size is 100 per run, with no daily application cap imposed by AIapply itself.

License: MIT.
