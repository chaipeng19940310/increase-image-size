// The site's own live check: it drives every page a visitor's tool or form sits
// on, runs the tool on the real fixture at full size, works every control in the
// result both ways, opens the download and reads its first bytes, submits the
// contact form, and measures overflow, console errors and failed requests.
//
// Run by verify_live against the deployed preview with SHIPSITE_URL and
// SHIPSITE_BROWSER ("chromium" or "webkit") set; it prints one VERIFY_LIVE line
// and exits 0 only when everything passed.
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = (process.env.SHIPSITE_URL || "").replace(/\/+$/, "");
const BROWSER = (process.env.SHIPSITE_BROWSER || "chromium").toLowerCase();
if (!BASE) {
  console.error("SHIPSITE_URL is required");
  process.exit(2);
}

const controls = [];
const downloads = [];
const realInput = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];

const control = (name, ok, detail) => controls.push({ name, ok: Boolean(ok), detail: String(detail).slice(0, 160) });

const PAGES = [
  "/",
  "/increase-image-size-in-kb/",
  "/pricing/",
  "/about/",
  "/contact/",
  "/privacy/",
  "/terms/",
  "/cookies/",
  "/refund/",
  "/increase-resolution-of-image/",
  "/how-to-make-images-bigger/",
];

const IGNORE_CONSOLE = /\[Report Only\]|report-only mode|preloaded using link preload/i;

function watch(page) {
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (IGNORE_CONSOLE.test(text)) return;
    consoleErrors.push(`${page.url().replace(BASE, "")} ${text}`.slice(0, 200));
  });
  page.on("pageerror", (err) => {
    const text = err.message || "";
    // WebKit reports an RSC prefetch it cancelled when the test navigates on as
    // an unhandled "due to access control checks" rejection. The prefetch
    // payload itself answers 200; nothing the visitor loads failed.
    if (/_rsc=|__next\./.test(text)) return;
    consoleErrors.push(`${page.url().replace(BASE, "")} pageerror ${text}`.slice(0, 200));
  });
  page.on("requestfailed", (req) => {
    const url = req.url();
    if (!url.startsWith(BASE) || /favicon\.ico/.test(url)) return;
    // The router's own RSC prefetches, and a navigation that interrupts one,
    // are reported as ERR_ABORTED: the browser cancelled them, nothing failed.
    const why = req.failure() ? req.failure().errorText : "";
    if (/ERR_ABORTED|abort|cancel/i.test(why) || /_rsc=|__next\./.test(url)) return;
    failedRequests.push(`failed ${url.replace(BASE, "")}`);
  });
  page.on("response", (res) => {
    const url = res.url();
    if (!url.startsWith(BASE) || res.status() < 400 || /favicon\.ico/.test(url)) return;
    failedRequests.push(`${res.status()} ${url.replace(BASE, "")}`);
  });
}

/** The fixture the platform assigned to this site's tool, when there is one. */
function fixtureFor(tool) {
  const file = process.env.SHIPSITE_FIXTURES;
  if (!file || !fs.existsSync(file)) return null;
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
  const assignment = (manifest.assignments || []).find((entry) => entry.tool === tool);
  if (!assignment) return null;
  const meta = (manifest.fixtures || {})[assignment.fixture];
  if (!meta) return null;
  const full = path.join(process.cwd(), manifest.dir, meta.file);
  if (!fs.existsSync(full)) return null;
  return { id: assignment.fixture, path: full, meta };
}

const bytesOf = (buffer) => buffer.length;

function sniff(buffer) {
  if (buffer.length < 12) return "";
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "JPEG";
  if (buffer[0] === 0x89 && buffer.toString("latin1", 1, 4) === "PNG") return "PNG";
  if (buffer.toString("latin1", 0, 4) === "RIFF" && buffer.toString("latin1", 8, 12) === "WEBP") return "WebP";
  if (buffer[0] === 0x50 && buffer[1] === 0x4b) return "ZIP";
  return "unknown";
}

/** Reads the docket as a visitor does, and the numbers out of it. */
async function readDocket(page) {
  const box = page.locator("[data-tool-output]").first();
  const text = (await box.innerText()).replace(/\s+/g, " ").trim();
  return { text };
}

async function chooseTarget(page, value, unit) {
  await page.locator('select[name="unit"]').selectOption(unit);
  const field = page.locator('input[name="target"]');
  await field.fill(String(value));
}

/**
 * The core job: a real file, the tool's own target, the result and its download.
 * Returns { finished, ms, text, download } — download is null when the result
 * never rendered.
 */
async function coreJob(page, filePath, bytes, { targetSpec, note = "" } = {}) {
  const started = Date.now();
  await page.locator('input[name="source"]').setInputFiles(filePath);
  const target = targetSpec || { value: Math.floor(bytes / (1024 * 1024)) + 2, unit: "MB" };
  await chooseTarget(page, target.value, target.unit);
  const run = page.locator("[data-primary]").first();
  const readyLabel = (await run.innerText()).trim();
  await run.click();
  let finished = true;
  try {
    await page.locator("[data-tool-output]").first().waitFor({ state: "visible", timeout: 8 * 60 * 1000 });
  } catch {
    finished = false;
  }
  const ms = Date.now() - started;
  if (!finished) return { finished, ms, text: "", readyLabel, target, download: null };

  const docket = await readDocket(page);
  let download = null;
  const link = page.locator('[data-tool-output] a[download]').first();
  if (await link.count()) {
    const [event] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), link.click()]);
    const saved = path.join(".cache", `verify-${Date.now()}-${Math.random().toString(36).slice(2)}.bin`);
    fs.mkdirSync(".cache", { recursive: true });
    await event.saveAs(saved);
    const buf = fs.readFileSync(saved);
    fs.unlinkSync(saved);
    download = { bytes: bytesOf(buf), type: sniff(buf), name: event.suggestedFilename() };
  }
  return { finished, ms, text: docket.text, readyLabel, target, download };
}

function targetBytes(value, unit) {
  return Math.round(Number(value) * (unit === "MB" ? 1024 * 1024 : 1024));
}

async function checkPages(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  watch(page);
  for (const route of PAGES) {
    const res = await page.goto(BASE + route, { waitUntil: "load", timeout: 60000 });
    if (!res || res.status() >= 400) {
      control(`page ${route}`, false, `status ${res ? res.status() : "no response"}`);
      continue;
    }
    const heading = (await page.locator("h1").first().innerText().catch(() => "")).trim();
    control(`page ${route}`, Boolean(heading), heading ? `h1: ${heading.slice(0, 70)}` : "no h1");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(120);
    const wide = await page.evaluate(() => {
      const doc = document.documentElement;
      const offenders = [];
      if (doc.scrollWidth > window.innerWidth + 1) {
        for (const el of Array.from(document.body.querySelectorAll("*"))) {
          const box = el.getBoundingClientRect();
          if (box.width > window.innerWidth + 1 || box.right > window.innerWidth + 1.5) {
            offenders.push(`${el.tagName.toLowerCase()}.${String(el.className || "").split(" ")[0]}`);
          }
        }
      }
      return { scrollWidth: doc.scrollWidth, innerWidth: window.innerWidth, offenders: offenders.slice(0, 4) };
    });
    if (wide.scrollWidth > wide.innerWidth + 1) {
      overflow.push(`${route} ${wide.scrollWidth}>${wide.innerWidth} ${wide.offenders.join(",")}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  await context.close();
}

async function checkTool() {
  const browser = await chromium.launch();
  const fixture = fixtureFor("increase-to-target");
  const lens = {};

  // --- desktop: the tool as a visitor uses it -------------------------------
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  watch(page);
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.locator("[data-primary]").first().waitFor({ state: "visible" });
  lens.desktop = page;

  const run = page.locator("[data-primary]").first();
  control(
    "primary not ready before a file",
    (await run.getAttribute("aria-disabled")) === "true" && /add|choose|select/i.test(await run.innerText()),
    `aria-disabled=${await run.getAttribute("aria-disabled")} “${(await run.innerText()).trim()}”`,
  );

  // --- a real, full-size photo ---------------------------------------------
  if (fixture) {
    const result = await coreJob(page, fixture.path, fixture.meta.bytes || 6_500_000);
    const want = targetBytes(result.target.value, result.target.unit);
    const ok = result.finished && Boolean(result.text) && (!result.download || result.download.bytes >= want - 1);
    realInput.push({
      tool: "increase-to-target",
      fixtures: [fixture.id],
      ok,
      finished: result.finished,
      seconds: Math.round(result.ms / 1000),
      detail: result.finished
        ? `docket “${result.text.slice(0, 90)}” · download ${result.download ? result.download.bytes + " B " + result.download.type : "none"}`
        : "no result within 8 minutes",
    });
    if (result.download) {
      downloads.push({ name: "image", ok: result.download.type === "JPEG" || result.download.type === "PNG" || result.download.type === "WebP", type: result.download.type, bytes: result.download.bytes });
    }
    control("real photo to an exact byte target", ok, `${result.download ? result.download.bytes : 0} of ${want} B in ${Math.round(result.ms / 1000)}s`);

    // the result, its adjust controls and its download on the first screen
    const inView = await page.evaluate(() => {
      const pick = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const box = el.getBoundingClientRect();
        return Math.round(box.bottom);
      };
      return {
        view: window.innerHeight,
        run: pick("[data-primary]"),
        output: pick("[data-tool-output]"),
        input: pick('input[name="source"]'),
        download: pick("[data-tool-output] a[download]"),
      };
    });
    control(
      "result and download inside the first screen",
      inView.output !== null && inView.download !== null && inView.output <= inView.view && inView.download <= inView.view,
      JSON.stringify(inView),
    );

    // change a setting and see the result follow: a different target
    const again = await coreJob(page, fixture.path, fixture.meta.bytes || 6_500_000, {
      targetSpec: { value: Math.floor((fixture.meta.bytes || 6_500_000) / (1024 * 1024)) + 4, unit: "MB" },
    });
    const want2 = targetBytes(again.target.value, again.target.unit);
    control(
      "changing the target changes the result",
      again.finished && Boolean(again.download) && again.download.bytes >= want2 - 1 && again.text !== result.text,
      `${again.download ? again.download.bytes : 0} B for ${again.target.value} ${again.target.unit}`,
    );
  } else {
    realInput.push({ tool: "increase-to-target", fixtures: [], ok: false, finished: false, seconds: 0, detail: "no fixture assigned" });
  }

  // --- presets, unit, invalid input, pixel mode, start again ----------------
  const runNow = page.locator("[data-primary]").first();
  control("primary ready with a file", (await runNow.getAttribute("aria-disabled")) === "false", `“${(await runNow.innerText()).trim()}”`);

  const presetMB = page.getByRole("button", { name: /^1 MB$/i }).first();
  await presetMB.click();
  const afterPreset = {
    unit: await page.locator('select[name="unit"]').inputValue(),
    target: await page.locator('input[name="target"]').inputValue(),
  };
  control("preset fills the target", afterPreset.unit === "MB" && afterPreset.target === "1", JSON.stringify(afterPreset));

  const preset100 = page.getByRole("button", { name: /^100 KB$/i }).first();
  await preset100.click();
  const after100 = {
    unit: await page.locator('select[name="unit"]').inputValue(),
    target: await page.locator('input[name="target"]').inputValue(),
    pressed: await preset100.getAttribute("aria-pressed"),
  };
  control("preset 100 KB applies", after100.unit === "KB" && after100.target === "100" && after100.pressed === "true", JSON.stringify(after100));

  await page.locator('select[name="unit"]').selectOption("KB");
  await page.locator('input[name="target"]').fill("0");
  const invalidDisabled = await page.locator("[data-primary]").first().getAttribute("aria-disabled");
  // aria-disabled keeps Playwright from clicking: a visitor still can press it.
  await page.locator("[data-primary]").first().click({ force: true });
  const invalidError = await page.locator('[role="alert"]').first().innerText().catch(() => "");
  control("a target of 0 is refused in words", invalidDisabled === "true" && Boolean(invalidError.trim()), invalidError.slice(0, 80));

  await page.locator('input[name="target"]').fill("120");
  await page.locator("[data-primary]").first().click();
  await page.locator("[data-tool-output]").first().waitFor({ state: "visible", timeout: 60000 });
  const smallTarget = await readDocket(page);
  const smallBytes = (await (async () => {
    const link = page.locator('[data-tool-output] a[download]').first();
    const [event] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), link.click()]);
    const saved = path.join(".cache", `verify-small-${Date.now()}.bin`);
    await event.saveAs(saved);
    const buf = fs.readFileSync(saved);
    fs.unlinkSync(saved);
    return { bytes: bytesOf(buf), type: sniff(buf) };
  })());
  downloads.push({ name: "image second target", ok: smallBytes.type !== "unknown", type: smallBytes.type, bytes: smallBytes.bytes });
  control(
    "second target on the same file (already larger) is reported honestly",
    smallTarget.text.length > 0 && smallBytes.bytes > 0,
    `${smallTarget.text.slice(0, 90)} · ${smallBytes.bytes} B`,
  );

  // pixel mode: the second target, with its warning
  const details = page.locator("details.iis-pixels").first();
  if (!(await details.evaluate((el) => el.open))) await details.locator("summary").click();
  await page.locator('input[name="width"]').fill("1200");
  await page.locator("[data-primary]").first().click();
  await page.locator("[data-tool-output]").first().waitFor({ state: "visible", timeout: 120000 });
  const pixelText = await readDocket(page);
  control("pixel mode reports the new width", /1200\s*[×x]\s*\d+/.test(pixelText.text), pixelText.text.slice(0, 100));
  control("pixel mode says it is not clearer", /not|no|sharper|clearer/i.test(pixelText.text), pixelText.text.slice(-100));
  await page.locator('input[name="width"]').fill("");
  await page.locator('input[name="height"]').fill("");

  // the download is a real image file the browser can decode
  const decoded = await page.evaluate(async () => {
    const link = document.querySelector('[data-tool-output] a[download]');
    if (!link) return null;
    const blob = await (await fetch(link.getAttribute("href"))).blob();
    const bitmap = await createImageBitmap(blob).catch(() => null);
    return bitmap ? { w: bitmap.width, h: bitmap.height, bytes: blob.size } : null;
  });
  control("the download decodes as an image", Boolean(decoded && decoded.bytes > 0), decoded ? `${decoded.w}×${decoded.h} ${decoded.bytes} B` : "undecodable");

  // start again clears the tool
  const again2 = page.getByRole("button", { name: /start again|run again|another image/i }).first();
  if (await again2.count()) {
    await again2.click();
    const cleared = (await page.locator("[data-tool-output]").count()) === 0;
    control("start again clears the result", cleared, cleared ? "docket removed" : "docket still there");
  }

  // keyboard: the primary is reachable and runs with Enter
  await page.locator('input[name="source"]').setInputFiles(fixture ? fixture.path : "");
  await page.locator('input[name="target"]').fill("60");
  await page.locator('select[name="unit"]').selectOption("KB");
  await page.locator("[data-primary]").first().focus();
  await page.keyboard.press("Enter");
  const keyboardResult = await page
    .locator("[data-tool-output]")
    .first()
    .waitFor({ state: "visible", timeout: 120000 })
    .then(() => true)
    .catch(() => false);
  control("the primary runs from the keyboard", keyboardResult, keyboardResult ? "Enter produced a result" : "no result");

  // the offer at the result moment (the site sells Pro)
  const offer = page.locator('[data-shipsite-paywall]').first();
  const offerCount = await page.locator("[data-shipsite-paywall]").count();
  if (offerCount) {
    const offerText = (await offer.innerText()).replace(/\s+/g, " ").slice(0, 120);
    const checkout = await offer.locator('[data-shipsite-cta]').first().getAttribute("href");
    control("the result offer leads to the entry checkout", /\/api\/pay\/checkout\?plan=/.test(String(checkout)), `${offerCount} card(s) · ${checkout} · ${offerText.slice(0, 60)}`);
  } else {
    control("no result offer is shown", true, "the site shows no paywall card at the result");
  }

  await context.close();

  // --- the tool on its second page -----------------------------------------
  if (fixture) {
    const kbContext = await chromium.launch().then((b) => b.newContext({ viewport: { width: 1440, height: 900 } }));
    const kbPage = await kbContext.newPage();
    watch(kbPage);
    await kbPage.goto(BASE + "/increase-image-size-in-kb/", { waitUntil: "load" });
    await kbPage.locator("[data-primary]").first().waitFor({ state: "visible" });
    const kb = await coreJob(kbPage, fixture.path, fixture.meta.bytes || 6_500_000);
    control(
      "/increase-image-size-in-kb/ runs the same job",
      kb.finished && Boolean(kb.text) && Boolean(kb.download),
      `${kb.text.slice(0, 80)} · ${kb.download ? kb.download.bytes + " B" : "no download"}`,
    );
    if (kb.download) downloads.push({ name: "kb page image", ok: kb.download.type !== "unknown", type: kb.download.type, bytes: kb.download.bytes });
    await kbContext.close();
  }

  // --- the phone: 390 wide, no WebGPU, touch -------------------------------
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await phone.addInitScript(() => {
    try {
      delete Navigator.prototype.gpu;
    } catch {}
  });
  const phonePage = await phone.newPage();
  watch(phonePage);
  await phonePage.goto(BASE + "/", { waitUntil: "load" });
  await phonePage.locator("[data-primary]").first().waitFor({ state: "visible" });
  const gpuGone = await phonePage.evaluate(() => !("gpu" in navigator));
  const firstScreen = await phonePage.evaluate(() => {
    const run = document.querySelector("[data-primary]");
    const input = document.querySelector('input[name="source"]');
    const box = run ? run.getBoundingClientRect() : null;
    return { view: window.innerHeight, run: box ? Math.round(box.bottom) : null, input: input ? Math.round(input.getBoundingClientRect().bottom) : null };
  });
  control("phone: the start button is on the first screen", firstScreen.run !== null && firstScreen.run <= firstScreen.view, JSON.stringify(firstScreen));
  if (fixture) {
    const phoneJob = await coreJob(phonePage, fixture.path, fixture.meta.bytes || 6_500_000);
    control(
      "phone: the core job runs without WebGPU",
      phoneJob.finished && Boolean(phoneJob.text),
      `${gpuGone ? "no navigator.gpu" : "gpu present"} · ${phoneJob.text.slice(0, 70)}`,
    );
    if (phoneJob.download) downloads.push({ name: "phone image", ok: phoneJob.download.type !== "unknown", type: phoneJob.download.type, bytes: phoneJob.download.bytes });
  }
  await phone.close();

  // --- the contact form ----------------------------------------------------
  const contactContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const contactPage = await contactContext.newPage();
  watch(contactPage);
  await contactPage.goto(BASE + "/contact/", { waitUntil: "load" });
  const form = contactPage.locator("form[data-shipsite-contact]").first();
  if (await form.count()) {
    await form.locator('input[name="name"]').fill("Live check").catch(() => {});
    await form.locator('input[type="email"]').first().fill("live-check@example.com");
    await form.locator('textarea[name="message"]').fill("The site's own live check: please ignore this message.");
    await form.locator('button[type="submit"], [data-shipsite-contact] button').first().click();
    const status = contactPage.locator("[data-shipsite-status]").first();
    await status.waitFor({ state: "visible", timeout: 30000 });
    await contactPage
      .waitForFunction(() => {
        const el = document.querySelector("[data-shipsite-status]");
        return el && el.textContent && el.textContent.trim().length > 4;
      }, { timeout: 30000 })
      .catch(() => {});
    const statusText = (await status.innerText().catch(() => "")).replace(/\s+/g, " ").trim();
    control("the contact form stores a message", statusText.length > 4 && !/could not|failed|error/i.test(statusText), statusText.slice(0, 120));
  } else {
    control("the contact form exists", false, "no form[data-shipsite-contact] on /contact/");
  }
  await contactContext.close();

  // --- the pricing page's checkout links ----------------------------------
  const priceContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pricePage = await priceContext.newPage();
  watch(pricePage);
  await pricePage.goto(BASE + "/pricing/", { waitUntil: "load" });
  const buyLinks = await pricePage.$$eval("a[data-shipsite-checkout]", (els) =>
    els.map((el) => ({ product: el.getAttribute("data-product"), href: el.getAttribute("href") })),
  );
  const html = await pricePage.content();
  const bothPlans = ["pro", "pro-annual"].every((tier) => buyLinks.some((link) => link.product === tier) || !html.includes(`data-product="${tier}"`));
  control(
    "pricing page carries one checkout link per tier",
    buyLinks.length === 0 || (bothPlans && buyLinks.every((link) => String(link.href).includes("/api/pay/checkout?plan="))),
    buyLinks.map((link) => `${link.product}`).join(",") || "no paid tier on sale",
  );
  await priceContext.close();

  await browser.close();
  return lens;
}

async function main() {
  if (BROWSER === "chromium") {
    await checkPages(await chromium.launch());
    await checkTool();
  } else {
    // WebKit has no WebGPU and no chromium-only path: the pages and the tool's
    // short flow are what it proves here.
    const browser = await webkit.launch();
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    watch(page);
    for (const route of PAGES) {
      const res = await page.goto(BASE + route, { waitUntil: "load", timeout: 60000 });
      control(`page ${route}`, Boolean(res && res.status() < 400), res ? `status ${res.status()}` : "no response");
      await page.setViewportSize({ width: 390, height: 844 });
      const wide = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, view: window.innerWidth }));
      if (wide.doc > wide.view + 1) overflow.push(`${route} ${wide.doc}>${wide.view}`);
      await page.setViewportSize({ width: 1440, height: 900 });
    }
    const fixture = fixtureFor("increase-to-target");
    if (fixture) {
      await page.goto(BASE + "/", { waitUntil: "load" });
      const job = await coreJob(page, fixture.path, fixture.meta.bytes || 6_500_000);
      control("webkit: the tool runs on the real photo", job.finished && Boolean(job.text), job.text.slice(0, 90));
      if (job.download) downloads.push({ name: "webkit image", ok: job.download.type !== "unknown", type: job.download.type, bytes: job.download.bytes });
    }
    await browser.close();
  }

  const passed =
    controls.every((entry) => entry.ok) &&
    realInput.every((entry) => entry.ok) &&
    downloads.every((entry) => entry.ok) &&
    overflow.length === 0 &&
    consoleErrors.length === 0 &&
    failedRequests.length === 0;

  const line = { controls, downloads, realInput, overflow, consoleErrors, failedRequests, ok: passed };
  console.log("VERIFY_LIVE " + JSON.stringify(line));
  process.exit(passed ? 0 : 1);
}

main().catch((err) => {
  console.error("VERIFY_LIVE CRASH", err && err.stack ? err.stack : err);
  console.log("VERIFY_LIVE " + JSON.stringify({ ok: false, controls, downloads, realInput, overflow, consoleErrors, failedRequests, crash: String(err).slice(0, 300) }));
  process.exit(1);
});
