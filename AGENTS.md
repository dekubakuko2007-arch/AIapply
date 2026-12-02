# AIapply contributor guidance
Read DESIGN.md before changing product UI.

## anti-ai-slop
Apply the open-source anti-ai-slop filter during implementation. Use its core purpose test and Delivery Gate, then relevant skills for UI, layout, dashboard, forms, accessibility, responsive layout, motion, navigation, authenticity and design-system consistency.
Upstream project: https://github.com/muris11/anti-ai-slop
Skills: https://github.com/muris11/anti-ai-slop/tree/main/skills
Core: https://github.com/muris11/anti-ai-slop/blob/main/skills/antislop/SKILL.md
Master taxonomy: https://github.com/muris11/anti-ai-slop/blob/main/skills/antislop-master/SKILL.md
Use DURING mode for future UI changes. Current design dials: ENERGY 4 / RHYTHM 4 / MOTION 3.

## Product constraints
- The product is an intelligent job discovery and Auto-Apply engine. Do not add interview coaching, interview practice or generic career-coaching surfaces.
- Never invent candidate facts or job information.
- Preserve source attribution and original application links.
- Provider terms, rate limits and automation policies are product requirements.
- Never store provider secrets in public environment variables or browser local storage. Browser-only API keys belong in session storage.
- Never bypass CAPTCHA, authentication, access controls, employer restrictions or anti-bot controls.
- Auto-Apply requires explicit user approval for each batch. A batch may process up to 100 roles sequentially; there is no app-imposed daily application cap.
- The local companion may fill only fields that map to verified candidate profile data, attach the user's own resume file, and advance only through a single unambiguous Next/Continue action.
- Final submission is permitted only on supported ATS hosts, after the batch-level user confirmation, when required fields are complete and exactly one final Submit control is detected.
- Pause for missing answers, legal or eligibility declarations, sensitive fields, unknown screening questions, CAPTCHA, unsupported controls, ambiguous actions or missing resume files. Never guess.
- Do not mark an application as Applied without an employer confirmation signal.
- Cloud workspace access is protected by Supabase row-level security. Never expose a service-role key.
