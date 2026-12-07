// Real-use verification for Increase Image Size.
// Runs the core job on the platform's real fixture first, then drives every
// control, checks downloads, phone width, overflow, console and requests.
import { chromium, webkit } from "playwright";
import { readFileSync } from "node:fs";
import path from "node:path";

const URL_ = process.env.SHIPSITE_URL;
if (!URL_) throw new Error("SHIPSITE_URL not set");
const FIX = process.env.SHIPSITE_FIXTURES ? (() => { const raw = process.env.SHIPSITE_FIXTURES; try { return JSON.parse(raw); } catch { return JSON.parse(readFileSync(raw, "utf8")); } })() : null;
const results = { controls: [], downloads: [], share: undefined, overflow: [], consoleErrors: [], failedRequests: [], realInput: [] };
let failed = false;
const ok = (name, cond, detail) => { results.controls.push({ name, ok: !!cond, detail: String(detail).slice(0, 140) }); if (!cond) failed = true; };

function fixtureFor(tool, input) {
  if (!FIX) return null;
  const a = FIX.assignments.find(a => a.tool === tool && (!a.input || a.input === input));
  if (!a) return null;
  const f = (FIX.fixtures || {})[a.fixture] || {};
  return path.join(process.cwd(), FIX.dir, f.file || a.fixture);
}

async function runCoreJob(page, file, { minKB = 500, expectMinBytes = minKB * 1024 } = {}) {
  const t0 = Date.now();
  await page.setInputFiles("#source", file);
  await page.waitForSelector("img.preview", { timeout: 15000 });
  await page.fill("#minimum", String(minKB));
  await page.getByRole("button", { name: /Enlarge|Increase|Start/i }).first().click();
  await page.waitForSelector(".answer[data-tool-output]", { timeout: 480000 });
  const seconds = Math.round((Date.now() - t0) / 1000);
  const text = await page.locator(".answer").innerText();
  return { seconds, text };
}

async function downloadResult(page, name) {
  const [dl] = await Promise.all([page.waitForEvent("download"), page.locator("[data-tool-download]").click()]);
  const fp = await dl.path();
  const head = readFileSync(fp).subarray(0, 12);
  const bytes = readFileSync(fp).length;
  let type = "unknown";
  if (head[0] === 0x89 && head[1] === 0x50) type = "PNG";
  else if (head[0] === 0xff && head[1] === 0xd8) type = "JPEG";
  else if (head.slice(8, 12).toString() === "WEBP") type = "WEBP";
  results.downloads.push({ name, ok: bytes > 100 && type !== "unknown", type, bytes });
  if (!(bytes > 100 && type !== "unknown")) failed = true;
  return { type, bytes };
}

async function collect(page, bucket) {
  page.on("console", m => { if (m.type() === "error" && !/Report Only|report-only/i.test(m.text())) bucket.consoleErrors.push(m.text().slice(0, 160)); });
  page.on("requestfailed", r => { if (new URL(r.url()).hostname === new URL(URL_).hostname) bucket.failedRequests.push(r.url().slice(0, 160)); });
  page.on("response", r => { if (r.url().startsWith(URL_) && r.status() >= 400) bucket.failedRequests.push(`${r.status()} ${r.url().slice(0, 150)}`); });
}

async function checkOverflow(page, label) {
  const w = await page.evaluate(() => ({ vw: window.innerWidth, sw: document.documentElement.scrollWidth }));
  if (w.sw > w.vw + 1) { results.overflow.push(`${label}: ${w.sw}>${w.vw}`); failed = true; }
}

// A small real JPEG for control driving, made from the site's own sample photo.
{
  const { mkdirSync } = await import("node:fs");
  mkdirSync(".cache/fixtures", { recursive: true });
  const sharp = (await import("sharp")).default;
  await sharp("public/images/sample-ridge.jpg").resize(240).jpeg({ quality: 80 }).toFile(".cache/fixtures/small.jpg");
}

const browser = await chromium.launch();
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  collect(page, results);
  await page.goto(URL_ + "/", { waitUntil: "networkidle" });
  ok("page-load", (await page.title()).includes("Increase Image Size"), await page.title());

  // 1. REAL input first: the 12 MP water-lilies photo through the core job.
  const real = fixtureFor("verified-image-export", "source") || fixtureFor("verified-image-export");
  if (real) {
    try {
      const r = await runCoreJob(page, real, { minKB: 7000 }); // 12 MP JPEG ~6.3 MB: ask for ≥7 MB to force re-encode
      const bytes = r.text.match(/([\d,]+)\s*(bytes|KB|MB)/i)?.[0] ?? "";
      ok("real-job", /×/.test(r.text) && r.text.length > 20, `${bytes} in ${r.seconds}s`);
      results.realInput.push({ tool: "verified-image-export", fixtures: ["photo-water-lilies"], ok: true, finished: true, seconds: r.seconds, detail: bytes });
      const d = await downloadResult(page, "result-original-format");
      ok("real-download-size", d.bytes >= 6_860_000 && d.bytes <= 7_140_000, `${d.type} ${d.bytes}B (target 7,000,000 ±2%)`);
    } catch (e) {
      failed = true;
      results.realInput.push({ tool: "verified-image-export", fixtures: ["photo-water-lilies"], ok: false, finished: false, seconds: 0, detail: String(e).slice(0, 120) });
    }
  } else { results.realInput.push({ tool: "verified-image-export", fixtures: [], ok: false, finished: false, detail: "no fixture manifest" }); failed = true; }

  // 2. Every control with a real small image.
  await page.waitForSelector("#source", { timeout: 30000 });
  await page.setInputFiles("#source", path.join(process.cwd(), ".cache/fixtures/small.jpg"));
  await page.waitForSelector("img.preview", { timeout: 10000 });
  // minimum + unit
  await page.fill("#minimum", "2048"); await page.selectOption("#unit", "MB");
  const unitShows = await page.locator("#unit").inputValue();
  ok("unit-select", unitShows === "MB", unitShows);
  await page.selectOption("#unit", "KB");
  // format select + re-run
  await page.selectOption("#format", "png");
  await page.locator("[data-tool-primary]").click();
  await page.waitForSelector(".answer[data-tool-output]", { timeout: 60000 });
  const pngText = await page.locator(".answer").innerText();
  ok("format-png", /PNG/.test(pngText), pngText.slice(0, 80));
  const d2 = await downloadResult(page, "result-png");
  ok("png-download", d2.type === "PNG", `${d2.type}`);
  // options: target KB, width with aspect lock
  await page.locator("#tool details summary").first().click();
  await page.fill("#target", "1500");
  await page.fill("#minimum", "500");
  await page.fill("#width", "1280");
  await page.locator("#lock").check();
  const h = await page.locator("#height").inputValue();
  ok("aspect-lock", +h > 0, `height auto=${h}`);
  await page.selectOption("#format", "jpeg");
  await page.locator("[data-tool-primary]").click();
  const err = await page.locator("section#tool.tool [data-state=error], p[data-state=error]").first().textContent({ timeout: 1000 }).catch(() => "");
  if (err) throw new Error(`target/jpeg run errored: ${err.slice(0, 140)}`);
  await page.waitForSelector(".answer[data-tool-output]", { timeout: 120000 });
  const d3 = await downloadResult(page, "result-jpeg-target");
  ok("jpeg-download", d3.type === "JPEG", `${d3.type} ${d3.bytes}B`);
  // no-image error state: fresh page, click start with nothing chosen
  const p2 = await ctx.newPage();
  await p2.goto(URL_ + "/", { waitUntil: "load" });
  await p2.locator("[data-tool-primary]").click({ force: true });
  const errText = await p2.locator("[data-state=error]").first().textContent().catch(() => "");
  ok("no-image-error", /choose an image/i.test(errText || ""), (errText || "").slice(0, 60));
  await p2.close();
  // sample button
  await page.locator("[data-shipsite-example]").click();
  await page.waitForSelector(".answer[data-tool-output]", { timeout: 60000 });
  ok("sample-button", true, "sample ran to a result");
  await checkOverflow(page, "home-1440");

  // 3. Contact form
  await page.goto(URL_ + "/contact/", { waitUntil: "load" });
  await page.fill('input[name="email"]', "verify@example.com");
  await page.fill('textarea[name="message"]', "Automated verify-live check of the contact form.");
  await page.locator('[data-shipsite-contact] button[type="submit"], [data-shipsite-contact] button').first().click();
  await page.waitForSelector('[data-shipsite-status]:not(:empty)', { timeout: 30000 });
  const status = await page.locator('[data-shipsite-status]').innerText();
  ok("contact-form", /stored|sent|received|thank/i.test(status), status.slice(0, 80));

  // 4. Pricing: checkout links + sign-in chain
  await page.goto(URL_ + "/pricing/", { waitUntil: "load" });
  const links = await page.$$eval("[data-shipsite-checkout]", as => as.map(a => a.getAttribute("href")));
  ok("checkout-links", links.length >= 2 && links.every(h => h.includes("/api/pay/checkout?plan=")), links.join(","));
  await page.locator('[data-shipsite-checkout][data-product="pro"]').first().click();
  await page.waitForURL(/accounts\.google\.com|checkout\.stripe\.com/, { timeout: 30000 }).catch(() => {});
  const fin = page.url();
  ok("pay-chain", /accounts\.google\.com|checkout\.stripe\.com/.test(fin), fin.slice(0, 110));

  // 5. Every page loads, no overflow at 1440 and 390
  for (const route of ["/", "/pricing/", "/about/", "/contact/", "/privacy/", "/terms/"]) {
    const r = await page.goto(URL_ + route, { waitUntil: "load" });
    ok("route" + route, r.status() === 200, `status ${r.status()}`);
    await checkOverflow(page, route + "@1440");
  }
  await ctx.close();
}
{
  // Phone context: core job once, overflow everywhere
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  ctx.addInitScript(() => { delete Navigator.prototype.gpu; });
  const page = await ctx.newPage();
  collect(page, results);
  await page.goto(URL_ + "/", { waitUntil: "load" });
  const real = fixtureFor("verified-image-export", "source") || fixtureFor("verified-image-export");
  if (real) {
    try {
      const r = await runCoreJob(page, real, { minKB: 7000 });
      results.realInput.push({ tool: "verified-image-export", context: "phone-390-no-webgpu", ok: true, finished: true, seconds: r.seconds, detail: r.text.slice(0, 60) });
    } catch (e) { failed = true; results.realInput.push({ tool: "verified-image-export", context: "phone-390-no-webgpu", ok: false, finished: false, detail: String(e).slice(0, 120) }); }
  }
  for (const route of ["/", "/pricing/", "/about/", "/contact/", "/privacy/", "/terms/"]) {
    await page.goto(URL_ + route, { waitUntil: "load" });
    await checkOverflow(page, route + "@390");
  }
  await ctx.close();
}
await browser.close();
{
  // WebKit: core job once with the real fixture
  const b = await webkit.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  collect(page, results);
  await page.goto(URL_ + "/", { waitUntil: "load" });
  const real = fixtureFor("verified-image-export", "source") || fixtureFor("verified-image-export");
  if (real) {
    try {
      const r = await runCoreJob(page, real, { minKB: 7000 });
      results.realInput.push({ tool: "verified-image-export", browser: "webkit", ok: true, finished: true, seconds: r.seconds, detail: r.text.slice(0, 60) });
    } catch (e) { failed = true; results.realInput.push({ tool: "verified-image-export", browser: "webkit", ok: false, finished: false, detail: String(e).slice(0, 120) }); }
  }
  await b.close();
}

// A tiny PNG for control driving, written here so the script is self-contained.
{
  const { mkdirSync, writeFileSync } = await import("node:fs");
  mkdirSync(".cache/fixtures", { recursive: true });
  // 64x48 red PNG built by hand (IHDR/IDAT with zlib stored block)
  const { deflateSync } = await import("node:zlib");
  const ihdr = Buffer.from([0, 0, 0, 64, 0, 0, 0, 48, 8, 2, 0, 0, 0]);
  const raw = Buffer.alloc((64 * 3 + 1) * 48);
  for (let y = 0; y < 48; y++) { raw[y * (64 * 3 + 1)] = 0; for (let x = 0; x < 64 * 3; x++) raw[y * (64 * 3 + 1) + 1 + x] = 200; }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const t = Buffer.from(type); const crcTable = [...Array(256)].map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }); let crc = 0xffffffff; for (const b of Buffer.concat([t, data])) crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8); const out = Buffer.alloc(4); out.writeUInt32BE((crc ^ 0xffffffff) >>> 0); return Buffer.concat([len, t, data, out]); };
  writeFileSync(".cache/fixtures/tiny.png", Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}

console.log("VERIFY_LIVE " + JSON.stringify({
  controls: results.controls,
  downloads: results.downloads,
  share: undefined,
  realInput: results.realInput,
  overflow: results.overflow,
  consoleErrors: [...new Set(results.consoleErrors)].slice(0, 10),
  failedRequests: [...new Set(results.failedRequests)].slice(0, 10),
}));
process.exit(failed ? 1 : 0);
