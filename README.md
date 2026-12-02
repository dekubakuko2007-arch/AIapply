# AIapply
A career workspace for global job discovery, evidence-based application preparation and step-by-step tracking.

## Included
- Global discovery without pasted URLs from public feeds: Himalayas, Remotive, Jobicy and Arbeitnow.
- Optional company career boards: Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee and Workday.
- Keyword, location, level, employment type and remote filters.
- Saved roles and application pipeline.
- AI fit reviews, ATS resume scans, cover-letter drafts, resume-edit suggestions, question-by-question interview practice and resume translation into English, Tamil, Telugu or Hindi through OpenRouter, Groq, Gemini or local Ollama.
- Windows browser companion that inspects forms and fills safe profile fields across successive steps.
- Email magic-link sign-in and multi-device workspace sync through Supabase with row-level security.
- Local-first storage remains available without a cloud account.

## Source attribution
Listings retain their provider and source/application links. Feed terms, rate limits and location restrictions take precedence. The app does not re-syndicate provider listings to other job boards.
- Himalayas API: https://himalayas.app/api
- Remotive API: https://remotive.com/remote-jobs/api
- Jobicy API: https://jobicy.com/api
- Arbeitnow API: https://www.arbeitnow.com/blog/job-board-api
- Remote OK JSON API: https://remoteok.com/faq (credit Remote OK and link each original listing).
- Optional Adzuna API for country-specific roles, including India: https://developer.adzuna.com/

## Optional Adzuna regional feed
The five public feeds work without credentials. For additional India and country-specific listings, register a free developer app at https://developer.adzuna.com/ and enter the App ID and App Key in Profile & tools → Regional job data. AIapply stores these keys in browser session storage and sends them only with the search request. They are not copied to cloud workspace sync. The app caches Adzuna queries for 15 minutes; the provider's free-tier quotas and terms apply.

## Application workflow
Search and save a role, review its source, generate a fit review or tailored draft, then open the employer form in the local companion. Inspect and fill safe profile fields on each step. Fill + next step can advance only through one clearly recognised Next/Continue control. On supported ATS hosts, Submit reviewed application is available after a separate confirmation dialog. CAPTCHA, sign-in, eligibility declarations and screening answers remain manual. The tracker changes to Applied only when a clear employer confirmation is detected. Unsupported or ambiguous forms must be submitted manually.

## Cloud account
1. Create a Supabase project.
2. Run supabase/schema.sql in the Supabase SQL Editor.
3. Copy the project URL and anon/publishable key from API settings.
4. Enter both in AIapply → Profile & tools.
5. Enter your email and request a magic link.
6. Add your deployed site URL to Supabase Auth → URL Configuration → Redirect URLs, then open the magic link. Profile, shortlist and application log sync across devices.

Only the public anon/publishable key is used in the browser. Row-level security limits each user to their own workspace row. Never use a service-role key in the browser. Alternatively set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel.

## AI providers
Hosted providers: OpenRouter, Groq and Gemini. Provider keys are kept in browser session storage, not persisted by the app server. Free quotas and model availability are provider-controlled. Local inference uses Ollama through the Windows companion.

## Windows companion
Requirements: Windows 10/11 and Node.js 20+.
~~~powershell
git clone https://github.com/dekubakuko2007-arch/AIapply.git
cd AIapply\agent
npm install
npx playwright install chromium
$env:AIAPPLY_ORIGIN="https://aiapply-ss-9874.vercel.app"
npm start
~~~
Paste the printed access token into Profile & tools. Keep the process running. Browser profile and cookies stay on this PC.

## Run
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
node --check agent/server.mjs
~~~

## Honest limits
Public feeds do not represent every employer, role or country. Provider quotas and availability can change. Employer forms vary, and custom widgets or screening questions need manual input. Final submission assistance is limited to supported ATS hosts, requires an explicit confirmation, and is not universal. When unsupported or ambiguous, submit manually. Cloud sync requires a Supabase project and the included SQL schema. Free AI inference is quota-limited.
License: MIT.