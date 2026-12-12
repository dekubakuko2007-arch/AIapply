import fs from "node:fs";
import assert from "node:assert/strict";
import { AGENT_ROLES, runPreflightAgents, runFieldEvidenceAgent, verifyEmployerConfirmation } from "../agent/orchestrator.mjs";

const profile = { fullName: "Example Candidate", email: "candidate@example.com", resumeText: "Verified resume facts." };
const greenhouse = { id: "job-1", title: "Software Engineer", company: "Example", applyUrl: "https://boards.greenhouse.io/example/jobs/1" };
const good = runPreflightAgents(greenhouse, profile);
assert.equal(good.status, "ready");
assert.equal(good.blocked, false);
assert.deepEqual(good.events.map(item => item.agent), ["job-scout", "candidate-evidence", "compliance-auditor"]);

const unsupported = runPreflightAgents({ ...greenhouse, applyUrl: "https://example.com/apply" }, profile);
assert.equal(unsupported.status, "skipped");
assert.equal(unsupported.blocked, true);

const missingEvidence = runPreflightAgents(greenhouse, { fullName: "Example", email: "", resumeText: "" });
assert.equal(missingEvidence.status, "needs_review");
assert.equal(missingEvidence.blocked, true);

const unsafeProtocol = runPreflightAgents({ ...greenhouse, applyUrl: "http://boards.greenhouse.io/example/jobs/1" }, profile);
assert.equal(unsafeProtocol.status, "needs_review");
assert.equal(unsafeProtocol.blocked, true);

assert.equal(verifyEmployerConfirmation({ beforeUrl: "https://boards.greenhouse.io/apply", afterUrl: "https://boards.greenhouse.io/confirmation", confirmationText: "" }).confirmed, true);
assert.equal(verifyEmployerConfirmation({ beforeUrl: "https://boards.greenhouse.io/apply", afterUrl: "https://boards.greenhouse.io/apply", confirmationText: "Page still shows the application form." }).confirmed, false);
assert.equal(verifyEmployerConfirmation({ beforeUrl: "https://boards.greenhouse.io/apply", afterUrl: "https://boards.greenhouse.io/success", confirmationText: "A generic success message unrelated to the application." }).confirmed, false);
const originalFetch = globalThis.fetch;
let mapperRequest;
globalThis.fetch = async (url, init) => {
  mapperRequest = { url: String(url), body: JSON.parse(String(init.body)) };
  return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ mappings: [{ fieldId: "company", profileKey: "fullName" }, { fieldId: "salary", profileKey: "skills" }, { fieldId: "unknown", profileKey: "resumeText" }] }) } }] }), { status: 200, headers: { "Content-Type": "application/json" } });
};
try {
  const mapped = await runFieldEvidenceAgent([{id:"company",label:"Current company",type:"text"},{id:"salary",label:"Salary expectations",type:"text"},{id:"unknown",label:"Why do you want this role?",type:"text"}],profile,{provider:"openai",model:"test-model",apiKey:"test-key"});
  assert.deepEqual(mapped.mappings,{company:"fullName"});
  assert.equal(mapped.used,true);
  assert.equal(mapperRequest.url,"https://api.openai.com/v1/chat/completions");
  assert.match(mapperRequest.body.messages[1].content,/candidate@example.com/);
} finally { globalThis.fetch = originalFetch; }


assert.deepEqual(await runFieldEvidenceAgent([], profile, null), { mappings: {}, used: false });
assert.equal(AGENT_ROLES.length, 6);
assert.equal(new Set(AGENT_ROLES.map(role => role.id)).size, 6);
assert.equal(AGENT_ROLES.find(role => role.id === "browser-operator").access, "browser-write");
assert.equal(AGENT_ROLES.find(role => role.id === "field-evidence-mapper").access, "read-only");
assert.ok(AGENT_ROLES.filter(role => role.id !== "browser-operator").every(role => role.access !== "browser-write"));

const server = fs.readFileSync(new URL("../agent/server.mjs", import.meta.url), "utf8");
const app = fs.readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const aiRoute = fs.readFileSync(new URL("../app/api/ai/route.ts", import.meta.url), "utf8");
const docker = fs.readFileSync(new URL("../agent/Dockerfile", import.meta.url), "utf8");
assert.match(server, /runPreflightAgents\(job,profile\)/);
assert.match(server, /runFieldEvidenceAgent\(unknownFields,profile,modelConfig\)/);
assert.match(server, /data-aiapply-field-label/);
assert.match(server, /AIAPPLY_PUBLIC_WORKER==="true"\?"0\.0\.0\.0":"127\.0\.0\.1"/);
assert.match(server, /AIAPPLY_AGENT_TOKEN with at least 32 characters/);
assert.match(server, /configured via AIAPPLY_AGENT_TOKEN/);
assert.match(server, /req\.url==="\/healthz"/);
assert.match(server, /verifyEmployerConfirmation\(\{beforeUrl,afterUrl,confirmationText\}\)/);
assert.match(server, /req\.url===\"\\/session\\/open\"/);
assert.match(server, /req\.url===\"\\/session\\/action\"/);
assert.match(app, /executionMode/);
assert.match(app, /openBrowserSession/);
assert.match(app, /Type into browser/);
assert.match(app, /remoteAgentUrl/);
assert.match(app, /Remote worker URLs must use HTTPS/);
assert.match(app, /local first, remote fallback/);
assert.match(app, /authorization: "user-approved-batch"/);
assert.match(aiRoute, /openai:"https:\/\/api\.openai\.com/);
assert.match(aiRoute, /provider==="custom"/);
assert.match(docker, /playwright install --with-deps chromium/);

process.stdout.write("PASS specialist preflight, role isolation, remote worker security, hybrid dashboard routing, approved batches and flexible model endpoints\n");
