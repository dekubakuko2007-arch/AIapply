# AIapply

**AI-powered, local-first job discovery and application workspace.**

AIapply helps candidates find vacancies from public company career boards, evaluate fit, prepare truthful tailored application materials, and track their search. A companion Windows agent can open application pages in a persistent local browser.

## Product principles
- No artificial daily application quota in the software.
- Public job feeds are accessed with low request volume; respect each source's rate limits and terms.
- Candidate profile and application tracker are stored in browser local storage by default.
- AI provider keys are entered by the user and passed per request; the server does not persist them.
- No fabricated experience, qualifications, dates, metrics or screening answers.
- Human review remains required before final application submission.
- No CAPTCHA bypass, access-control circumvention, or unauthorized platform automation.

## Features
- Responsive dashboard and application pipeline.
- Public ATS discovery: Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee and Workday.
- Keyword and location filtering across connected career boards.
- Candidate profile and resume-text workspace.
- AI match analysis, cover-letter drafting and resume-tailoring suggestions.
- Local Ollama inference through the Windows companion agent, plus OpenRouter, Groq and Google Gemini APIs.
- Windows Playwright companion agent for opening application pages in your local browser.
- Local browser session persistence and application tracker.

## Run the web app
Requirements: Node.js 20+.

```bash
npm install
npm run dev
```
Open http://localhost:3000.

## AI setup
Open **Profile & AI** and choose a provider:
- OpenRouter: https://openrouter.ai/keys. The `openrouter/free` model router can select an available free model; availability and rate limits vary.
- Groq: https://console.groq.com/keys. Free-tier quotas and model availability can change.
- Gemini: https://aistudio.google.com/apikey. Free-tier quotas and model availability can change.

Enter a model ID supported by your provider. Free inference is not unlimited and cannot honestly be promised to match frontier models. For private local inference, run Ollama on your PC, pull a model, choose **Ollama (local)** in Profile & AI, and enter the exact model name shown by `ollama list`. AI requests are proxied by the local agent to `127.0.0.1:11434`; prompts stay on your machine.

## Connect job sources
In **Discover jobs**, paste public company board URLs, one per line. Supported patterns:
- Greenhouse: https://boards.greenhouse.io/{board}
- Lever: https://jobs.lever.co/{company}
- Ashby: https://jobs.ashbyhq.com/{board}
- Workable: https://apply.workable.com/{account}
- SmartRecruiters: https://jobs.smartrecruiters.com/{company}
- Recruitee: https://{company}.recruitee.com
- Workday: https://{tenant}.wdN.myworkdayjobs.com/{career-site}

The app queries public job-board endpoints. It does not index every employer automatically; add the career boards you want to monitor. Some ATS APIs expose job listings only, not candidate submission APIs.

## Windows local browser agent
See [agent/README.md](agent/README.md). It opens the application page in your local persistent browser. You complete authentication, CAPTCHA and any required review yourself, then click the employer's submit button.

## Deploy to Vercel
1. Import `dekubakuko2007-arch/AIapply` from GitHub into Vercel.
2. Framework: Next.js; root directory: `./`; build command: `npm run build`.
3. No mandatory server environment variables are required for the dashboard.
4. Deploy. Enter AI provider keys only inside the app's local settings, never as a public `NEXT_PUBLIC_*` variable.
5. For the local agent, set `AIAPPLY_ORIGIN` to the deployed dashboard URL.

## Verification
```bash
npm run typecheck
npm run build
```

## Current scope and limitations
- Discovery is per company career-board URL, not a global job index.
- Results are bounded by each ATS public feed and rate limits.
- Some sources do not expose full job descriptions in list results.
- AI features require a provider key; free provider availability is not guaranteed.
- Browser assistance is local and user-controlled. Universal automatic submission is not technically or contractually available across all job boards.
- Application tracking is local to the browser/device. Multi-device cloud sync is not configured in this release.

## License
MIT.
