// After a deploy: checks the live page references the same hashed files as the build just deployed.
// Usage: node scripts/release/verify-live.mjs <built index.html> <live URL>
// Retries for up to 3 minutes (Cloudflare can take a moment to serve a new version everywhere).
import { readFile } from "node:fs/promises";

const [builtPath, url] = process.argv.slice(2);
const refs = (html) => [...new Set(html.match(/\/?assets\/[\w.-]+\.(?:json|js|css)\b/g) ?? [])].map((r) => r.replace(/^\//, ""));
const want = refs(await readFile(builtPath, "utf8"));
if (want.length === 0) {
  console.log(`::error::${builtPath} references no /assets/ files, so the live check cannot run.`);
  process.exit(1);
}

let missing = want;
for (let attempt = 1; attempt <= 18; attempt++) {
  try {
    const r = await fetch(`${url}?deploy-check=${Date.now()}`, { headers: { "cache-control": "no-cache" } });
    const live = refs(await r.text());
    missing = want.filter((f) => !live.includes(f));
    if (r.ok && missing.length === 0) {
      console.log(`Live site serves this build (${want.join(", ")}).`);
      process.exit(0);
    }
    console.log(`Attempt ${attempt}: HTTP ${r.status}, not yet serving ${missing.join(", ")}`);
  } catch (e) {
    console.log(`Attempt ${attempt}: ${e.message}`);
  }
  await new Promise((res) => setTimeout(res, 10_000));
}
console.log(`::error::After 3 minutes ${url} still does not serve ${missing.join(", ")}. Check the Cloudflare dashboard (Workers & Pages → indiaciv → Deployments).`);
process.exit(1);
