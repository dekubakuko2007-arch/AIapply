import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const server = read("../agent/server.mjs");
const app = read("../app/page.tsx");
const extension = read("../browser-extension/page-agent.js");
const background = read("../browser-extension/background.js");
const manifest = JSON.parse(read("../browser-extension/manifest.json"));

const checks = [
  ["manual one-off submit endpoint remains disabled", /req\.method==="POST"&&req\.url==="\/form\/submit"\)return send\(res,410/.test(server)],
  ["batch final submit requires explicit batch approval", /data\.authorization!==\"user-approved-batch\"/.test(server) && /await finalSubmit\.click/.test(server)],
  ["batch submission requires employer confirmation", /Employer confirmation detected/.test(server) && /AIapply has not marked this application submitted/.test(server)],
  ["new discoveries cannot enter an approved batch", /Newly discovered roles are not covered by the approved batch/.test(server)],
  ["final submit uses a stable unique control identity", /data-aiapply-control/.test(server) && /finalSubmit=page\.locator/.test(server)],
  ["production origin is allowed by local companion and extension", /https:\/\/aiapply-nine\.vercel\.app/.test(server) && /https:\/\/aiapply-nine\.vercel\.app/.test(background) && manifest.externally_connectable.matches.includes("https://aiapply-nine.vercel.app/*") && manifest.content_scripts[0].matches.includes("https://aiapply-nine.vercel.app/*")],
  ["required unknown and sensitive form controls pause", /mapped\.sensitive\|\|mapped\.key===\\"unknown\\"/.test(server) && /\[role=checkbox\]/.test(server)],
  ["batch approval is never a saved standing permission", !/auto-apply-consent\.v1|autoApplyEnabled/.test(app)],
  ["manual review browser page is preserved", /preservePageForReview=true/.test(server) && /if\(preservePageForReview\)await captureFrame\(\)/.test(server)],
  ["submit confirmation waits for navigation or async page response", /page\.waitForNavigation\(\{waitUntil:"domcontentloaded",timeout:6500\}\)/.test(server)],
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
