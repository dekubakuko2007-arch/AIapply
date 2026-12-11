import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const server = read("../agent/server.mjs");
const app = read("../app/page.tsx");
const extension = read("../browser-extension/page-agent.js");
const background = read("../browser-extension/background.js");
const manifest = JSON.parse(read("../browser-extension/manifest.json"));

const checks = [
  ["final submit endpoint is disabled", /req\.method==="POST"&&req\.url==="\/form\/submit"\)return send\(res,410/.test(server)],
  ["batch pauses for manual final submission", /Review every answer and submit manually on the employer site; AIapply never clicks the final Submit button/.test(server)],
  ["manual review browser page is preserved", /preservePageForReview=true/.test(server)],
  ["extension queue is connected to dashboard selection", /async function startExtensionQueue\(\)/.test(app) && /AIAPPLY_OPEN_APPLICATION/.test(app)],
  ["AI field mapping requires review before fill", /async function prepareExtensionFill\(\)/.test(app) && /Fill reviewed fields/.test(app) && /window\.confirm\("Fill "/.test(app)],
  ["extension inspection does not expose existing field values", /value:""/.test(extension)],
  ["extension fill rejects sensitive fields", /sensitive\(labelFor\(el\)\)/.test(extension)],
  ["extension fill checks inspected field identity", /String\(item\.label\|\|""\)!==labelFor\(el\)/.test(extension)],
  ["extension navigation is restricted to supported ATS hosts", /function isSupportedApplicationUrl/.test(background) && /isSupportedApplicationUrl\(url\.href\)/.test(background)],
  ["extension manifest is MV3", manifest.manifest_version === 3],
  ["extension host permissions are restricted", manifest.host_permissions.length === 10]
];

let failed = false;
for (const [name, ok] of checks) {
  process.stdout.write((ok ? "PASS " : "FAIL ") + name + "\n");
  if (!ok) failed = true;
}
if (failed) process.exitCode = 1;
