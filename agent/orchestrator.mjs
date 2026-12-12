import { isIP } from "node:net";
import { lookup } from "node:dns/promises";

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


const SAFE_PROFILE_KEYS = new Set(["firstName","lastName","fullName","email","phone","location","linkedin","github","portfolio","headline","skills","education","experience"]);
const SENSITIVE_LABEL = /gender|race|ethnicity|disabilit|veteran|sponsor|visa|work authori|citizenship|date of birth|birth date|criminal|consent|salary|compensation|why|describe|tell me|explain|motivation|cover letter|additional information|years|age|pronoun|referral|password|security code|ssn|national id/i;
function privateAddress(address) {
  const family = isIP(address);
  if (family === 4) {
    const [a,b] = address.split(".").map(Number);
    return a===0||a===10||a===127||a>=224||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===100&&b>=64&&b<=127)||(a===198&&(b===18||b===19));
  }
  if (family === 6) {
    const value = address.toLowerCase();
    if (value.startsWith("::ffff:")) { const mapped=value.slice(7); if(isIP(mapped)===4)return privateAddress(mapped); }
    return value==="::"||value==="::1"||value.startsWith("fc")||value.startsWith("fd")||value.startsWith("fe80")||value.startsWith("ff");
  }
  return false;
}
async function customChatUrl(value) {
  const url = new URL(String(value || ""));
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) throw new Error("Custom model endpoint must be a clean HTTPS URL.");
  const host=url.hostname.toLowerCase();
  if(host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||host.endsWith(".internal"))throw new Error("Private custom model endpoints are blocked.");
  if(isIP(host)){if(privateAddress(host))throw new Error("Private custom model endpoints are blocked.");}
  else {const addresses=await lookup(host,{all:true,verbatim:true}).catch(()=>[]);if(!addresses.length||addresses.some(item=>privateAddress(item.address)))throw new Error("Custom model endpoint must resolve only to public addresses.");}
  const prefix="/"+url.pathname.split("/").filter(Boolean).join("/");
  url.pathname=prefix.endsWith("/chat/completions")?prefix:(prefix.endsWith("/v1")?prefix+"/chat/completions":prefix+"/v1/chat/completions");
  return url.toString();
}

/**
 * AI field-evidence mapper: the model may select only a profile key. It never
 * supplies a value. The browser operator fills the corresponding verified
 * profile value, and the compliance gate still controls unknown/sensitive data.
 */
export async function runFieldEvidenceAgent(fields, profile, config) {
  const provider=String(config?.provider||"");
  const model=String(config?.model||"");
  if(!config||!model||provider==="ollama"&&process.env.AIAPPLY_PUBLIC_WORKER==="true")return{mappings:{},used:false};
  if(provider!=="ollama"&&(!config.apiKey||String(config.apiKey).length>500))return{mappings:{},used:false};
  const candidates=(Array.isArray(fields)?fields:[]).filter(field=>{const label=String(field.label||"");const type=String(field.type||"").toLowerCase();return !SENSITIVE_LABEL.test(label)&&!/[?]/.test(label)&&["text","email","tel","url","search","select","combobox"].includes(type);});
  if(!candidates.length)return{mappings:{},used:false};
  const facts=Object.fromEntries(["fullName","email","phone","location","headline","skills","education","experience","links"].map(key=>[key,String(profile?.[key]||"").slice(0,3000)]).filter(([,value])=>value));
  const availableKeys=new Set(["fullName","email","phone","location","headline","skills","education","experience"].filter(key=>String(profile?.[key]||"").trim()));
  if(String(profile?.fullName||"").trim()){availableKeys.add("firstName");availableKeys.add("lastName");}
  const links=String(profile?.links||"");if(/linkedin/i.test(links))availableKeys.add("linkedin");if(/github/i.test(links))availableKeys.add("github");if(/https?:\/\//i.test(links))availableKeys.add("portfolio");
  let endpoint="",headers={"Content-Type":"application/json"};
  if(provider==="ollama"){
    endpoint="http://127.0.0.1:11434/v1/chat/completions";
    headers.Authorization="Bearer ollama";
  } else {
    const endpoints={openrouter:"https://openrouter.ai/api/v1/chat/completions",groq:"https://api.groq.com/openai/v1/chat/completions",gemini:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",openai:"https://api.openai.com/v1/chat/completions"};
    try{endpoint=provider==="custom"?await customChatUrl(config.baseUrl):endpoints[provider]||"";}catch(error){return{mappings:{},used:true,error:error instanceof Error?error.message:"Custom model endpoint rejected"};}
    if(!endpoint)return{mappings:{},used:false};
    headers.Authorization="Bearer "+config.apiKey;
  }
  const system="You are the field-evidence mapping specialist. Return JSON only: {\"mappings\":[{\"fieldId\":string,\"profileKey\":string}]}. Map only fields whose label clearly corresponds to one of the supplied candidate facts. profileKey must be one of the available keys: "+[...availableKeys].join(", ")+". Never return values, infer facts, answer screening questions, or map legal, demographic, eligibility, salary, sponsorship, consent, password, file, checkbox or open-ended fields. Omit uncertain fields.";
  const prompt="Candidate facts (source of truth):\n"+JSON.stringify(facts)+"\nEmployer fields:\n"+JSON.stringify(candidates.map(field=>({fieldId:String(field.id),label:String(field.label||""),type:String(field.type||""),options:Array.isArray(field.options)?field.options.slice(0,30):[]})));
  try{
    const response=await fetch(endpoint,{method:"POST",headers,body:JSON.stringify({model,messages:[{role:"system",content:system},{role:"user",content:prompt}],temperature:0}),signal:AbortSignal.timeout(18000)});
    if(!response.ok)return{mappings:{},used:true,error:"Field-evidence model returned HTTP "+response.status};
    const result=await response.json().catch(()=>({}));
    const content=String(result?.choices?.[0]?.message?.content||"");
    const parsed=JSON.parse(content.match(/\{[\s\S]*\}/)?.[0]||"{}");
    const allowedIds=new Set(candidates.map(field=>String(field.id)));
    const mappings={};
    for(const item of Array.isArray(parsed.mappings)?parsed.mappings:[]){
      const id=String(item.fieldId||""),key=String(item.profileKey||"");
      if(allowedIds.has(id)&&availableKeys.has(key))mappings[id]=key;
    }
    return{mappings,used:true};
  }catch(error){return{mappings:{},used:true,error:error instanceof Error?error.message:"Field-evidence model unavailable"};}
}

export const AGENT_ROLES = Object.freeze([
  { id: "job-scout", label: "Job scout", access: "read-only", purpose: "Validate employer URL and ATS support." },
  { id: "candidate-evidence", label: "Candidate evidence", access: "read-only", purpose: "Expose only verified candidate profile facts." },
  { id: "compliance-auditor", label: "Compliance auditor", access: "gate-only", purpose: "Block unsupported or unsafe application paths." },
  { id: "field-evidence-mapper", label: "Field evidence mapper", access: "read-only", purpose: "Map safe fields to verified profile keys; it cannot generate values." },
  { id: "browser-operator", label: "Browser operator", access: "browser-write", purpose: "Operate the isolated Playwright session after preflight." },
  { id: "outcome-verifier", label: "Outcome verifier", access: "read-only", purpose: "Require employer confirmation before marking an application submitted." }
]);

/** Independent read-only verifier; a click alone is never proof of submission. */
export function verifyEmployerConfirmation({ beforeUrl, afterUrl, confirmationText }) {
  const changed = String(afterUrl || "") !== String(beforeUrl || "");
  const urlConfirmed = changed && /(thank[-_/ ]?you|confirmation|application[-_/ ]received|application[-_/ ]submitted)/i.test(String(afterUrl || ""));
  const pageConfirmed = /(thank you for applying|your application (?:has been|was) submitted|application (?:has been |was )?(?:successfully )?submitted|we(?:'|’)ve received your application|we have received your application|application received|successfully applied)/i.test(String(confirmationText || ""));
  return { confirmed: urlConfirmed || pageConfirmed, evidence: urlConfirmed ? "confirmation-url" : pageConfirmed ? "confirmation-page" : "none" };
}
