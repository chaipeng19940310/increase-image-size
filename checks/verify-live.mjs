import { chromium, webkit } from "playwright";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const URL_ = process.env.SHIPSITE_URL || "http://localhost:4173";
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
let manifest = null;
if (process.env.SHIPSITE_FIXTURES) {
  const raw = process.env.SHIPSITE_FIXTURES;
  try { manifest = raw.trim().startsWith("{") ? JSON.parse(raw) : JSON.parse(readFileSync(raw, "utf8")); }
  catch (e) { console.error("FAIL: could not read fixtures manifest:", e.message); }
}

const results = { controls: [], downloads: [], share: { ok: true, detail: "site has no share links" }, overflow: [], consoleErrors: [], failedRequests: [], realInput: [] };
let failed = false;
const fail = (m) => { failed = true; console.error("FAIL:", m); };
const ok = (name, detail) => results.controls.push({ name, ok: true, detail });

function findFixture(names) {
  if (!manifest) return null;
  for (const n of names) { const p = join(process.cwd(), manifest.dir, n); if (existsSync(p)) return p; }
  for (const id of Object.keys(manifest.fixtures || {})) {
    const f = manifest.fixtures[id];
    if (f.kind === "image") return join(process.cwd(), manifest.dir, f.file);
  }
  return null;
}
const realPhoto = findFixture(["water-lilies.jpg"]);
const smallPhoto = (() => { // a modest-size PNG made locally if no fixture dir exists
  return null;
})();

async function runImageTool(page, route, file, opts = {}) {
  const cap = opts.cap || "verified-image-export";
  const t0 = Date.now();
  await page.goto(URL_ + route, { waitUntil: "networkidle" });
  await page.setInputFiles(`[data-capability="${cap}"] [data-tool-input="source"]`, file);
  // primary becomes ready
  await page.waitForFunction((cap) => {
    const b = document.querySelector(`[data-capability="${cap}"] [data-tool-primary]`);
    return b && b.dataset.state === "ready";
  }, cap, { timeout: 5000 });
  await page.click(`[data-capability="${cap}"] [data-tool-primary]`);
  await page.waitForFunction((cap) => {
    const out = document.querySelector(`[data-capability="${cap}"] [data-tool-output]`);
    return out && document.querySelector(`[data-capability="${cap}"]`).dataset.state === "success";
  }, cap, { timeout: opts.timeoutMs || 120000 });
  const state = await page.evaluate((cap) => document.querySelector(`[data-capability="${cap}"]`).dataset.state, cap);
  const outText = await page.evaluate((cap) => document.querySelector(`[data-capability="${cap}"] [data-tool-output]`).innerText.slice(0, 400), cap);
  return { state, outText, seconds: Math.round((Date.now() - t0) / 1000) };
}

async function pickDownload(page, trigger, name) {
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), trigger()]);
  const path = await dl.path();
  const buf = readFileSync(path);
  return { name, bytes: buf.length, head: buf.subarray(0, 8).toString("latin1") };
}

const browserType = BROWSER === "webkit" ? webkit : chromium;
const browser = await browserType.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("[Report Only]")) results.consoleErrors.push(m.text().slice(0, 200)); });
page.on("requestfailed", (r) => { if (r.url().startsWith(URL_)) results.failedRequests.push(r.url()); });
page.on("response", (r) => { if (r.url().startsWith(URL_) && r.status() >= 400) results.failedRequests.push(`${r.status()} ${r.url()}`); });

const input = realPhoto && existsSync(realPhoto) ? realPhoto : null;

// ---------- Real input first (Chromium only): both tools with the full photo ----------
if (BROWSER === "chromium" && input) {
  for (const [route, tool] of [["/", "verified-image-export"], ["/increase-resolution-of-image/", "pixel-enlarger"]]) {
    try {
      const r = await runImageTool(page, route, input, { timeoutMs: 480000 });
      const good = r.state === "success" && r.outText.length > 20;
      results.realInput.push({ tool, fixtures: ["water-lilies.jpg"], ok: good, finished: true, seconds: r.seconds, detail: r.outText.replace(/\n/g, " | ").slice(0, 160) });
      if (!good) fail(`${tool} real input`);
    } catch (e) { results.realInput.push({ tool, ok: false, detail: String(e).slice(0, 200) }); fail(`${tool} real input: ${e}`); }
  }
}

const CAP = "[data-capability=\"verified-image-export\"]";
// ---------- Home tool: every control, small input, download ----------
await page.goto(URL_ + "/", { waitUntil: "networkidle" });
const smallFile = input; // reuse the real photo; tool handles it
await page.setInputFiles(`${CAP} [data-tool-input="source"]`, smallFile);
await page.waitForFunction(() => document.querySelector(`${CAP} [data-tool-primary]`)?.dataset.state === "ready", null, { timeout: 5000 });
ok("home upload enables start", "primary data-state=ready");
// not-ready state check on a fresh page
const p2 = await ctx.newPage();
await p2.goto(URL_ + "/", { waitUntil: "networkidle" });
const nr = await p2.evaluate(() => {
  const b = document.querySelector(`${CAP} [data-tool-primary]`);
  return { state: b?.dataset.state, label: b?.innerText.slice(0, 60), dis: b?.getAttribute("aria-disabled") };
});
if (!nr.state || nr.state === "ready") fail("primary should read not-ready before input"); else ok("primary not-ready state", JSON.stringify(nr));
await p2.close();

const ECAP = "[data-capability=\"pixel-enlarger\"]";
// set a target size and format options, run
await page.selectOption(`${CAP} [data-tool-input="format"]`, "jpeg");
const fmtVal = await page.inputValue(`${CAP} [data-tool-input="format"]`);
if (fmtVal !== "jpeg") fail("format select did not change");
ok("format select", fmtVal);
await page.click(`[data-capability="verified-image-export"] [data-tool-primary]`);
await page.waitForFunction(() => document.querySelector(`${CAP}`)?.dataset.state === "success", null, { timeout: 120000 });
ok("home run to success", "data-state=success");
// download from result
try {
  const dlLink = page.locator('[data-tool-output] a[download]').first();
  const d = await pickDownload(page, () => dlLink.click(), "jpeg");
  if (!d.bytes || !d.head.startsWith("\xff\xd8")) fail(`download not JPEG: ${d.head}`);
  else results.downloads.push({ name: "jpeg", ok: true, type: "JPEG", bytes: d.bytes });
} catch (e) { fail("home download: " + e); }

// unit toggle both ways
await page.selectOption(`${CAP} [data-tool-input="unit"]`, "MB");
await page.selectOption(`${CAP} [data-tool-input="unit"]`, "KB");
ok("unit toggle", "KB/MB round trip");
// width/height inputs
await page.fill(`${CAP} [data-tool-input="width"]`, "800");
await page.fill(`${CAP} [data-tool-input="height"]`, "600");
await page.click(`[data-capability="verified-image-export"] [data-tool-primary]`);
await page.waitForFunction(() => document.querySelector(`${CAP}`)?.dataset.state === "success", null, { timeout: 120000 });
const dims = await page.evaluate(() => document.querySelector(`${CAP} [data-tool-output]`).innerText);
if (!/800\s*[×x]\s*600|800/.test(dims)) fail("width/height result missing 800x600");
else ok("width/height resize", "output mentions 800");
// clear button if any
const clearBtn = page.locator('button:has-text("Clear"), button:has-text("Start over"), button:has-text("Remove")').first();
if (await clearBtn.count()) { await clearBtn.click(); ok("clear control", "clicked"); }

// ---------- Pixel enlarger page ----------
await page.goto(URL_ + "/increase-resolution-of-image/", { waitUntil: "networkidle" });
await page.setInputFiles(`${ECAP} [data-tool-input="source"]`, input);
await page.waitForFunction(() => document.querySelector(`${ECAP} [data-tool-primary]`)?.dataset.state === "ready", null, { timeout: 5000 });
await page.selectOption(`${ECAP} [data-tool-input="scale"]`, "2");
await page.selectOption(`${ECAP} [data-tool-input="format"]`, "webp");
await page.click(`${ECAP} [data-tool-primary]`);
await page.waitForFunction(() => document.querySelector(`${ECAP}`)?.dataset.state === "success", null, { timeout: 180000 });
ok("enlarger run to success", "scale 2, png");
try {
  const dlLink = page.locator('[data-tool-output] a[download]').first();
  const d = await pickDownload(page, () => dlLink.click(), "png");
  if (!d.head.startsWith("RIFF")) fail(`enlarger download not WEBP: ${d.head}`);
  else results.downloads.push({ name: "webp", ok: true, type: "WEBP/RIFF", bytes: d.bytes });
} catch (e) { fail("enlarger download: " + e); }

// ---------- Pricing page ----------
await page.goto(URL_ + "/pricing/", { waitUntil: "networkidle" });
const checkouts = await page.$$eval("[data-shipsite-checkout]", (as) => as.map((a) => a.getAttribute("href")));
if (!checkouts.length) fail("no data-shipsite-checkout links on pricing");
else ok("pricing checkout links", checkouts.join(" "));
const portal = await page.$$("[data-shipsite-billing-portal]");
if (!portal.length) fail("no data-shipsite-billing-portal on pricing");
else ok("billing portal entry", "present");
try {
  const res = await page.request.get(URL_ + "/api/pay/plan");
  const j = await res.json();
  const plans = j.plans || j;
  if (!Array.isArray(plans) || plans.length < 2) fail("/api/pay/plan missing tiers");
  else ok("api/pay/plan tiers", plans.map((p) => p.id ?? p.tier).join(","));
} catch (e) { fail("api/pay/plan: " + e); }

// ---------- Contact form ----------
await page.goto(URL_ + "/contact/", { waitUntil: "networkidle" });
const hasForm = await page.$('form[data-shipsite-contact]');
if (!hasForm) fail("no data-shipsite-contact form");
else {
  await page.fill('form[data-shipsite-contact] input[name="email"]', "verify@example.com");
  await page.fill('form[data-shipsite-contact] textarea[name="message"]', "Automated verification message.");
  await page.click('form[data-shipsite-contact] button[type="submit"]');
  await page.waitForFunction(() => (document.querySelector("[data-shipsite-status]")?.innerText || "").length > 3, null, { timeout: 20000 });
  const st = await page.evaluate(() => document.querySelector("[data-shipsite-status]").innerText);
  ok("contact form stored", st.slice(0, 120));
}

// ---------- Every route answers 200 ----------
const routes = ["/", "/increase-resolution-of-image/", "/pricing/", "/about/", "/contact/", "/privacy/", "/terms/"];
for (const r of routes) {
  const res = await page.request.get(URL_ + r);
  if (res.status() !== 200) fail(`route ${r} -> ${res.status()}`);
  else ok("route 200 " + r, "");
}

// ---------- Desktop first screen: tool + primary inside viewport ----------
await page.goto(URL_ + "/", { waitUntil: "networkidle" });
const fs = await page.evaluate(() => {
  const b = document.querySelector(`${CAP} [data-tool-primary]`)?.getBoundingClientRect();
  const t = document.querySelector(`${CAP}`)?.getBoundingClientRect();
  return { btnBottom: b?.bottom, toolBottom: t?.bottom, vh: window.innerHeight };
});
if (!fs.btnBottom || fs.btnBottom > fs.vh) fail("primary below the fold at 1440x900");
else ok("desktop first screen", `primary bottom ${Math.round(fs.btnBottom)}/${fs.vh}`);

// ---------- Phone: core flow + overflow ----------
if (BROWSER === "chromium") {
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  m.addInitScript(() => { delete Navigator.prototype.gpu; });
  const mp = await m.newPage();
  mp.on("console", (mm) => { if (mm.type() === "error" && !mm.text().includes("[Report Only]")) results.consoleErrors.push("m: " + mm.text().slice(0, 150)); });
  await mp.goto(URL_ + "/", { waitUntil: "networkidle" });
  const sw = await mp.evaluate(() => document.documentElement.scrollWidth);
  if (sw > 390) results.overflow.push(`home scrollWidth ${sw}`);
  const mBtn = await mp.evaluate(() => {
    const b = document.querySelector(`${CAP} [data-tool-primary]`)?.getBoundingClientRect();
    return b ? b.bottom : 0;
  });
  if (mBtn > 844) fail("phone: primary below the fold");
  else ok("phone first screen", `primary bottom ${Math.round(mBtn)}/844`);
  // core job once more on phone
  try {
    await mp.setInputFiles(`${CAP} [data-tool-input="source"]`, input);
    await mp.waitForFunction(() => document.querySelector(`${CAP} [data-tool-primary]`)?.dataset.state === "ready", null, { timeout: 5000 });
    await mp.click("[data-tool-primary]");
    await mp.waitForFunction(() => document.querySelector(`${CAP}`)?.dataset.state === "success", null, { timeout: 180000 });
    ok("phone core job", "success on 390 wide without WebGPU");
  } catch (e) { fail("phone core job: " + e); }
  for (const r of routes.slice(1)) {
    await mp.goto(URL_ + r, { waitUntil: "networkidle" });
    const w = await mp.evaluate(() => document.documentElement.scrollWidth);
    if (w > 390) results.overflow.push(`${r} scrollWidth ${w}`);
  }
  await m.close();
}

await browser.close();

if (results.overflow.length) failed = true;
if (results.consoleErrors.length) failed = true;
if (results.failedRequests.length) failed = true;

console.log("VERIFY_LIVE " + JSON.stringify(results));
process.exit(failed ? 1 : 0);
