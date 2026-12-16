import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import path from "node:path";

const reservation = createServer();
await new Promise((resolve, reject) => reservation.listen(0, "127.0.0.1", resolve).once("error", reject));
const port = reservation.address().port;
await new Promise(resolve => reservation.close(resolve));
const token = "ci-test-worker-token-with-at-least-40-characters";
const origin = "http://127.0.0.1:3000";
const child = spawn(process.execPath, ["server.mjs"], {
  cwd: path.resolve("agent"),
  env: { ...process.env, PORT: String(port), AIAPPLY_PUBLIC_WORKER: "true", AIAPPLY_AGENT_TOKEN: token, AIAPPLY_ORIGIN: origin, AIAPPLY_BROWSER_DIR: "/tmp/aiapply-worker-http-test", BROWSER_HEADLESS: "true" },
  stdio: ["ignore", "pipe", "pipe"]
});
let output = "";
child.stdout.on("data", chunk => { output += chunk.toString(); });
child.stderr.on("data", chunk => { output += chunk.toString(); });
const base = "http://127.0.0.1:" + port;
async function request(path, options = {}) {
  return fetch(base + path, { ...options, headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) } });
}
try {
  let live = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    if (child.exitCode !== null) throw new Error("Worker exited during startup: " + output);
    try { const response = await request("/healthz"); if (response.ok) { live = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.equal(live, true, "public worker starts and answers liveness");
  const healthUnauth = await request("/health");
  assert.equal(healthUnauth.status, 401, "capability endpoint requires bearer token");
  const health = await request("/health", { headers: { Authorization: "Bearer " + token, Origin: origin } });
  assert.equal(health.status, 200);
  const capabilities = await health.json();
  assert.equal(capabilities.workerMode, "remote");
  assert.equal(capabilities.agentRoles.length, 6);
  assert.equal(health.headers.get("access-control-allow-origin"), origin);
  const sampleResume = Buffer.from("A resume file copied to the local worker.").toString("base64");
  const resumeUnauth = await request("/profile/resume", { method: "POST", body: JSON.stringify({ fileName: "resume.docx", contentBase64: sampleResume }) });
  assert.equal(resumeUnauth.status, 401, "local résumé file storage requires bearer token");
  const resumeSaved = await request("/profile/resume", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, Origin: origin },
    body: JSON.stringify({ fileName: "resume.docx", contentBase64: sampleResume })
  });
  assert.equal(resumeSaved.status, 200, "local worker stores the original résumé without attempting a second parse");
  const resumeData = await resumeSaved.json();
  assert.equal(resumeData.storedLocally, true);
  assert.equal(resumeData.fileName, "resume.docx");
  assert.ok(resumeData.path.endsWith("resume.docx"));
  const modelsUnauth = await request("/v1/models");
  assert.equal(modelsUnauth.status, 401, "local model inventory requires bearer token");
  const chatUnauth = await request("/v1/chat/completions", { method: "POST", body: JSON.stringify({ model: "test", messages: [{ role: "user", content: "test" }] }) });
  assert.equal(chatUnauth.status, 401, "local model inference requires bearer token");
  const sessionUnauth = await request("/session/action", { method: "POST", body: JSON.stringify({ type: "click", x: 1, y: 1 }) });
  assert.equal(sessionUnauth.status, 401, "remote browser interaction requires bearer token");
  const invalidTarget = await request("/session/open", { method: "POST", headers: { Authorization: "Bearer " + token }, body: JSON.stringify({ url: "http://127.0.0.1:3000" }) });
  assert.equal(invalidTarget.status, 400, "private destinations are rejected before Chromium starts");
  const unapprovedBatch = await request("/apply/batch/start", { method: "POST", headers: { Authorization: "Bearer " + token }, body: JSON.stringify({ jobs: [], profile: {} }) });
  assert.equal(unapprovedBatch.status, 403, "batch start requires explicit approval");
  assert.ok(!output.includes(token), "remote bearer token is not written to worker logs");
  process.stdout.write("PASS live worker startup, authenticated capabilities, CORS, protected session controls, private-host blocking and explicit batch approval\n");
} finally {
  child.kill("SIGTERM");
  await Promise.race([new Promise(resolve => child.once("exit", resolve)), new Promise(resolve => setTimeout(resolve, 3000))]);
}
