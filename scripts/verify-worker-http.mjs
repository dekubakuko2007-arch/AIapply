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
  env: { ...process.env, PORT: String(port), AIAPPLY_PUBLIC_WORKER: "true", AIAPPLY_AGENT_TOKEN: token, AIAPPLY_ORIGIN: origin, AIAPPLY_BROWSER_DIR: "/tmp/aiapply-worker-http-test", AIAPPLY_TEST_MODE: "true", BROWSER_HEADLESS: "true" },
  stdio: ["ignore", "pipe", "pipe"]
});
let output = "";
child.stdout.on("data", chunk => { output += chunk.toString(); });
child.stderr.on("data", chunk => { output += chunk.toString(); });
const base = "http://127.0.0.1:" + port;
async function request(path, options = {}) {
  return fetch(base + path, { signal: AbortSignal.timeout(30000), ...options, headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) } });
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
  const sessionUnauth = await request("/session/action", { method: "POST", body: JSON.stringify({ type: "click", x: 1, y: 1 }) });
  assert.equal(sessionUnauth.status, 401, "remote browser interaction requires bearer token");
  const invalidTarget = await request("/session/open", { method: "POST", headers: { Authorization: "Bearer " + token }, body: JSON.stringify({ url: "http://127.0.0.1:3000" }) });
  assert.equal(invalidTarget.status, 400, "private destinations are rejected before Chromium starts");
  process.stdout.write("Starting Chromium session smoke test\\n");
  const openedSession = await request("/session/open", { method: "POST", headers: { Authorization: "Bearer " + token }, body: JSON.stringify({ url: "data:text/html,%3Ctitle%3EAIapply%20Browser%20Test%3C%2Ftitle%3E%3Cbody%3EWorker%20browser%20session%20test%3C%2Fbody%3E" }) });
  assert.equal(openedSession.status, 200, "worker launches persistent Chromium and opens a public HTTPS page");
  const session = await openedSession.json();
  process.stdout.write("Chromium opened page and returned screenshot\\n");
  assert.match(session.title, /AIapply Browser Test/);
  assert.ok(session.frame && session.frame.length > 1000, "worker returns a real browser screenshot");
  const scrolled = await request("/session/action", { method: "POST", headers: { Authorization: "Bearer " + token }, body: JSON.stringify({ type: "scroll", deltaY: 250 }) });
  assert.equal(scrolled.status, 200, "manual browser interaction works");
  const updatedSession = await scrolled.json();
  process.stdout.write("Chromium interaction and refreshed screenshot passed\\n");
  assert.ok(updatedSession.frame && updatedSession.frame.length > 1000, "worker returns an updated screenshot after interaction");
  const unapprovedBatch = await request("/apply/batch/start", { method: "POST", headers: { Authorization: "Bearer " + token }, body: JSON.stringify({ jobs: [], profile: {} }) });
  assert.equal(unapprovedBatch.status, 403, "batch start requires explicit approval");
  assert.ok(!output.includes(token), "remote bearer token is not written to worker logs");
  process.stdout.write("PASS live worker startup, authenticated capabilities, CORS, protected session controls, private-host blocking and explicit batch approval\n");
} finally {
  child.kill("SIGTERM");
  await Promise.race([new Promise(resolve => child.once("exit", resolve)), new Promise(resolve => setTimeout(resolve, 3000))]);
}
