const SUPPORTED_HOSTS = new Set([
  "boards.greenhouse.io", "job-boards.greenhouse.io", "jobs.lever.co",
  "jobs.eu.lever.co", "jobs.ashbyhq.com", "apply.workable.com",
  "jobs.smartrecruiters.com", "careers.smartrecruiters.com"
]);

export function isSupportedApplicationHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  return SUPPORTED_HOSTS.has(host) || host.endsWith(".recruitee.com") || host.endsWith(".myworkdayjobs.com");
}

/** Narrow, auditable specialists; only browser-operator may cause page side effects. */
export function runPreflightAgents(job, profile) {
  const events = [];
  let blocked = false;
  let status = "ready";
  const scout = (() => {
    let url;
    try { url = new URL(String(job?.applyUrl || job?.url || "")); }
    catch { return { state: "blocked", detail: "No valid employer application URL was supplied." }; }
    if (url.protocol !== "https:" || url.username || url.password) return { state: "blocked", detail: "The application URL must be HTTPS and cannot contain embedded credentials." };
    if (!isSupportedApplicationHost(url.hostname)) return { state: "manual_review", detail: "This employer platform is outside the supported ATS set." };
    return { state: "ready", detail: "Employer destination and supported ATS host validated." };
  })();
  events.push({ agent: "job-scout", ...scout });
  const evidence = (() => {
    const missing = ["fullName", "email", "resumeText"].filter(key => !String(profile?.[key] || "").trim());
    if (missing.length) return { state: "blocked", detail: "Verified candidate evidence is missing: " + missing.join(", ") + "." };
    const facts = ["fullName", "email", "phone", "location", "headline", "skills", "experience", "education", "links"].filter(key => String(profile?.[key] || "").trim());
    return { state: "ready", detail: facts.length + " verified profile fact groups available; no facts will be inferred." };
  })();
  events.push({ agent: "candidate-evidence", ...evidence });
  const policy = (() => {
    if (scout.state === "blocked" || evidence.state === "blocked") return { state: "blocked", detail: "Preflight requirements failed; browser execution is not permitted." };
    if (scout.state === "manual_review") return { state: "manual_review", detail: "Unsupported destination; keep the application in manual review." };
    return { state: "ready", detail: "Safety policy active: no CAPTCHA bypass, no invented answers, and no unknown/legal/sensitive declarations." };
  })();
  events.push({ agent: "compliance-auditor", ...policy });
  if (events.some(event => event.state === "blocked")) { blocked = true; status = "needs_review"; }
  else if (events.some(event => event.state === "manual_review")) { blocked = true; status = "skipped"; }
  return { status, blocked, events };
}

export const AGENT_ROLES = Object.freeze([
  { id: "job-scout", label: "Job scout", access: "read-only", purpose: "Validate employer URL and ATS support." },
  { id: "candidate-evidence", label: "Candidate evidence", access: "read-only", purpose: "Expose only verified candidate profile facts." },
  { id: "compliance-auditor", label: "Compliance auditor", access: "gate-only", purpose: "Block unsupported or unsafe application paths." },
  { id: "browser-operator", label: "Browser operator", access: "browser-write", purpose: "Operate the isolated Playwright session after preflight." },
  { id: "outcome-verifier", label: "Outcome verifier", access: "read-only", purpose: "Require employer confirmation before marking an application submitted." }
]);

/** Independent read-only verifier; a click alone is never proof of submission. */
export function verifyEmployerConfirmation({ beforeUrl, afterUrl, confirmationText }) {
  const changed = String(afterUrl || "") !== String(beforeUrl || "");
  const urlConfirmed = changed && /(thank|success|confirmation|application[-_/ ]received|submitted)/i.test(String(afterUrl || ""));
  const pageConfirmed = /(thank you for applying|your application (?:has been|was) submitted|application (?:has been |was )?(?:successfully )?submitted|we(?:'|’)ve received your application|we have received your application|application received|successfully applied)/i.test(String(confirmationText || ""));
  return { confirmed: urlConfirmed || pageConfirmed, evidence: urlConfirmed ? "confirmation-url" : pageConfirmed ? "confirmation-page" : "none" };
}
