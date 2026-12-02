# AIapply contributor guidance
Read DESIGN.md before changing product UI.

## anti-ai-slop
Apply the open-source anti-ai-slop filter during implementation. Use its core purpose test and Delivery Gate, then relevant skills for UI, layout, dashboard, forms, accessibility, responsive layout, motion, navigation, authenticity and design-system consistency.
Upstream project: https://github.com/muris11/anti-ai-slop
Skills: https://github.com/muris11/anti-ai-slop/tree/main/skills
Core: https://github.com/muris11/anti-ai-slop/blob/main/skills/antislop/SKILL.md
Master taxonomy: https://github.com/muris11/anti-ai-slop/blob/main/skills/antislop-master/SKILL.md
Use DURING mode for future UI changes. Current design dials: ENERGY 2 / RHYTHM 3 / MOTION 2.

## Product constraints
- Never invent candidate facts or job information.
- Preserve source attribution and original application links.
- Provider terms and rate limits are product requirements.
- Never store provider secrets in public environment variables or browser local storage.
- Never bypass CAPTCHA, authentication, access controls or employer restrictions.
- The browser companion may inspect forms and fill safe fields; it must never click final submission.
- Cloud workspace access is protected by Supabase row-level security.