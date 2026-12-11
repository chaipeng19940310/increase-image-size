// The site's own end-to-end test, run by verify_live on the deployed preview.
// It drives the tool with the platform's real 12-megapixel photo first, works
// every control the visitor can reach (file picker, three number fields, the
// format select, run, download, start over, the site's own sample, the error
// state), the contact form, the pricing toggle and its checkout links, and it
// measures overflow, console errors and failed same-origin requests on every
// page at 1440 and 390. One line at the end: VERIFY_LIVE {...}.
import fs from "node:fs";
import path from "node:path";
import { chromium, webkit } from "playwright";

const BASE = (process.env.SHIPSITE_URL || "").replace(/\/+$/, "");
const BROWSER = (process.env.SHIPSITE_BROWSER || "chromium").toLowerCase();
const IS_CHROMIUM = BROWSER === "chromium";
const ORIGIN = new URL(BASE).origin;
const PAGES = [
  "/",
  "/increase-resolution-of-image/",
  "/how-to-make-images-bigger/",
  "/increase-image-size-in-kb/",
  "/pricing/",
  "/about/",
  "/contact/",
  "/privacy/",
  "/terms/",
  "/cookies/",
  "/refund/",
];

const controls = [];
const downloads = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];
const realInput = [];
const links = new Set();
let failures = 0;

function record(name, ok, detail) {
  const line = { name, ok: Boolean(ok), detail: String(detail).slice(0, 170) };
  controls.push(line);
  if (!ok) failures += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${name} — ${line.detail}`);
}

function wire(page) {
  const seen = { console: [], failed: [] };
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (/report-only|content-security-policy/i.test(text)) return;
    seen.console.push(text.slice(0, 200));
  });
  page.on("pageerror", (err) => seen.console.push(String(err).slice(0, 200)));
  page.on("requestfailed", (req) => {
    if (!req.url().startsWith(ORIGIN)) return;
    const reason = (req.failure() && req.failure().errorText) || "";
    if (reason.includes("ERR_ABORTED")) return;
    seen.failed.push(`${reason} ${req.url()}`.slice(0, 200));
  });
  page.on("response", (res) => {
    if (res.status() < 400 || !res.url().startsWith(ORIGIN)) return;
    seen.failed.push(`${res.status()} ${res.url()}`.slice(0, 200));
  });
  return seen;
}

function flush(seen, where) {
  for (const entry of seen.console) consoleErrors.push(`${where}: ${entry}`);
  for (const entry of seen.failed) failedRequests.push(`${where}: ${entry}`);
}

async function openContext(browser, opts = {}) {
  const context = await browser.newContext({
    viewport: { width: opts.width || 1440, height: opts.height || 900 },
    isMobile: Boolean(opts.mobile),
    hasTouch: Boolean(opts.touch),
    deviceScaleFactor: opts.mobile ? 3 : 1,
    acceptDownloads: true,
  });
  if (opts.noGpu) {
    await context.addInitScript(() => {
      try {
        delete Navigator.prototype.gpu;
      } catch {
        /* the prototype is not writable everywhere */
      }
    });
  }
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  return { context, page, seen: wire(page) };
}

async function visit(page, route, label) {
  let status = 0;
  try {
    const response = await page.goto(BASE + route, { waitUntil: "load", timeout: 60000 });
    status = response ? response.status() : 0;
    await page.waitForTimeout(500);
    const info = await page.evaluate(() => {
      const text = (document.body.innerText || "").replace(/\s+/g, " ").trim();
      const hrefs = [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href"));
      return {
        h1: [...document.querySelectorAll("h1")].map((h) => h.innerText.trim()),
        width: document.documentElement.scrollWidth,
        viewport: window.innerWidth,
        words: text.split(" ").length,
        hrefs,
      };
    });
    for (const href of info.hrefs) {
      if (!href || href.startsWith("#")) continue;
      if (href.startsWith("/") && !href.startsWith("/api/")) links.add(href.split("#")[0]);
      if (href.startsWith(ORIGIN)) links.add(href.slice(ORIGIN.length).split("#")[0] || "/");
    }
    record(
      `page ${route} ${label}`,
      status === 200 && info.h1.length === 1 && info.words > 25,
      `status ${status}, h1 "${info.h1[0] || ""}", ${info.words} words`,
    );
    if (info.width > info.viewport + 1) overflow.push(`${route} @${label}: ${info.width} > ${info.viewport}`);
  } catch (error) {
    record(`page ${route} ${label}`, false, `error ${String(error).slice(0, 120)}`);
  }
}

function sniff(buf) {
  if (buf.length < 12) return "empty";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "JPEG";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "PNG";
  if (buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return "WEBP";
  if (buf.subarray(0, 4).toString("latin1") === "RIFF") return "RIFF/WAVE";
  if (buf.subarray(0, 4).toString("latin1") === "%PDF") return "PDF";
  if (buf.subarray(0, 4).toString("latin1") === "MThd") return "MIDI";
  if (buf[0] === 0x50 && buf[1] === 0x4b) return "ZIP";
  return "unknown";
}

function jpegDims(buf) {
  let i = 2;
  while (i + 8 < buf.length) {
    if (buf[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = buf[i + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    const length = buf.readUInt16BE(i + 2);
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame && i + 9 < buf.length) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + length;
  }
  return null;
}

function pngDims(buf) {
  if (buf.length < 24) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function fieldSelectors(kind) {
  if (kind === "kb") return ['#target-kb', 'input[id*="kb" i]', 'input[name*="kb" i]'];
  if (kind === "width") return ['#target-width', 'input[id*="width" i]'];
  return ['#target-height', 'input[id*="height" i]'];
}

async function setField(page, kind, value) {
  for (const selector of fieldSelectors(kind)) {
    const locator = page.locator(selector).first();
    if (await locator.count()) {
      await locator.click();
      await page.keyboard.press("Control+a");
      await page.keyboard.press("Delete");
      if (String(value).length) await page.keyboard.type(String(value));
      await locator.evaluate((el) => el.blur());
      return true;
    }
  }
  return false;
}

async function openMore(page) {
  const details = page.locator("details.ss-tool-more").first();
  if (await details.count()) {
    const open = await details.evaluate((el) => el.hasAttribute("open"));
    if (!open) await details.locator("summary").first().click();
    await page.waitForTimeout(150);
  }
}

async function chooseFile(page, file) {
  await page.setInputFiles("#iis-file", file);
  await page.waitForFunction(() => document.documentElement.dataset.state === "ready", null, { timeout: 60000 });
}

async function runAndWait(page, timeout) {
  const started = Date.now();
  await page.locator("#run").click();
  const showedWorking = await page
    .waitForFunction(() => document.documentElement.dataset.state === "working", null, { timeout: 10000 })
    .then(() => true)
    .catch(() => false);
  await page.waitForFunction(() => document.documentElement.dataset.state === "result", null, { timeout: timeout || 480000 });
  const seconds = Math.round((Date.now() - started) / 100) / 10;
  const text = await page.locator(".iis-receipt").innerText();
  const runVisible = await page.locator("#run").isVisible().catch(() => false);
  return { seconds, text, showedWorking, runHidden: !runVisible };
}

async function grabDownload(page) {
  const link = page.locator(".iis-download").first();
  await link.waitFor({ state: "visible", timeout: 30000 });
  const suggested = await link.getAttribute("download");
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), link.click()]);
  const file = await download.path();
  const buf = fs.readFileSync(file);
  return { buf, name: suggested || download.suggestedFilename() };
}

function recordDownload(label, buf, expected) {
  const type = sniff(buf);
  const ok = buf.length > 0 && type === expected.type;
  downloads.push({ name: label, ok, type, bytes: buf.length });
  record(`download ${label}`, ok, `${type}, ${buf.length} bytes${expected.dims ? `, expected ${expected.dims}` : ""}`);
  return type;
}

async function resolveFixture() {
  const manifestPath = process.env.SHIPSITE_FIXTURES;
  if (manifestPath && fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const assignment = (manifest.assignments || []).find((entry) => /raise-image-size|source/.test(entry.tool || ""));
    if (assignment) {
      const fixture = (manifest.fixtures || {})[assignment.fixture] || {};
      const dir = manifest.dir || "";
      const file = path.isAbsolute(dir) ? path.join(dir, fixture.file || "") : path.join(process.cwd(), dir, fixture.file || "");
      if (fixture.file && fs.existsSync(file)) {
        return { file, truth: fixture.truth || {}, id: assignment.fixture };
      }
    }
  }
  const dir = path.join(process.cwd(), ".cache", "verify-input");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "photo-4000x3000.jpg");
  if (!fs.existsSync(file)) {
    const { default: sharp } = await import("sharp");
    const width = 4000;
    const height = 3000;
    const raw = Buffer.alloc(width * height * 3);
    let seed = 7;
    for (let i = 0; i < raw.length; i += 3) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const v = (seed >> 16) & 0xff;
      raw[i] = v;
      raw[i + 1] = (v * 3) & 0xff;
      raw[i + 2] = (v * 7) & 0xff;
    }
    await sharp(raw, { raw: { width, height, channels: 3 } }).jpeg({ quality: 88 }).toFile(file);
  }
  return { file, truth: { width: 4000, height: 3000 }, id: "generated-4000x3000" };
}

async function pageScroll(page) {
  return page.evaluate(() => ({ width: document.documentElement.scrollWidth, viewport: window.innerWidth }));
}

async function insideFold(page, selectors) {
  return page.evaluate((list) => {
    const out = {};
    for (const selector of list) {
      const el = document.querySelector(selector);
      out[selector] = el ? Math.round(el.getBoundingClientRect().bottom) : null;
    }
    return { out, height: window.innerHeight };
  }, selectors);
}

async function main() {
  const fixture = await resolveFixture();
  const textFile = path.join(path.dirname(fixture.file), "not-an-image.txt");
  fs.writeFileSync(textFile, "This is not an image; the tool must say so.\n");

  const browser = await (IS_CHROMIUM ? chromium : webkit).launch();

  if (IS_CHROMIUM) {
    const { context, page, seen } = await openContext(browser);

    // Every page at desktop width.
    for (const route of PAGES) await visit(page, route, "desktop");

    // --- the real input, first -------------------------------------------------
    await page.goto(BASE + "/", { waitUntil: "load" });
    const idle = await page.locator("#run").evaluate((el) => ({ disabled: el.getAttribute("aria-disabled"), label: el.innerText.trim() }));
    record("not ready before a file", idle.disabled === "true" && idle.label.length > 0, `aria-disabled=${idle.disabled} label="${idle.label}"`);
    const pickAt = Date.now();
    await chooseFile(page, fixture.file);
    const ready = await page.locator("#run").evaluate((el) => ({ disabled: el.getAttribute("aria-disabled"), label: el.innerText.trim() }));
    record("ready after the file", ready.disabled !== "true" && ready.label !== idle.label, `aria-disabled=${ready.disabled} label="${ready.label}" (${Date.now() - pickAt} ms)`);
    await setField(page, "width", 5000);
    const pixel = await runAndWait(page, 480000);
    const truth = { width: 5000, height: Math.round((fixture.truth.height || 3000) * (5000 / (fixture.truth.width || 4000))) };
    record("real photo run", /5000/.test(pixel.text) && !/fail/i.test(pixel.text), `${pixel.seconds}s, receipt "${pixel.text.replace(/\s+/g, " ").slice(0, 110)}"`);
    record("working state and result state", pixel.showedWorking && pixel.runHidden, `working shown: ${pixel.showedWorking}, run hidden at result: ${pixel.runHidden}`);
    let saved = await grabDownload(page);
    recordDownload("real photo 5000 px", saved.buf, { type: "JPEG" });
    const dims = saved.buf.length ? jpegDims(saved.buf) : null;
    record(
      "real photo output pixels match the target",
      Boolean(dims && Math.abs(dims.width - truth.width) <= 1 && Math.abs(dims.height - truth.height) <= 2),
      `${dims ? `${dims.width}x${dims.height}` : "no dimensions"} vs ${truth.width}x${truth.height}`,
    );
    const fold = await insideFold(page, [".iis-fields", ".iis-receipt", ".iis-download", ".iis-again"]);
    const outside = Object.entries(fold.out).filter(([, bottom]) => bottom === null || bottom > fold.height + 1);
    record("result and download inside the first screen", outside.length === 0, `${JSON.stringify(fold.out)} of ${fold.height}px`);

    // --- KB minimum on the same photo -----------------------------------------
    await page.locator(".iis-again").first().click();
    await page.waitForTimeout(200);
    await chooseFile(page, fixture.file);
    await setField(page, "width", "");
    await setField(page, "height", "");
    await setField(page, "kb", 9000);
    const kb = await runAndWait(page, 480000);
    record("file-size minimum run", /pass/i.test(kb.text) && !/fail/i.test(kb.text), `${kb.seconds}s, "${kb.text.replace(/\s+/g, " ").slice(0, 110)}"`);
    saved = await grabDownload(page);
    recordDownload("real photo 9 MB minimum", saved.buf, { type: "JPEG" });
    record("padded file reaches the minimum", saved.buf.length >= 9000 * 1024, `${saved.buf.length} bytes, minimum ${9000 * 1024}`);
    const paddedDims = saved.buf.length ? jpegDims(saved.buf) : null;
    record(
      "padding keeps every pixel",
      Boolean(paddedDims && paddedDims.width === (fixture.truth.width || 4000) && paddedDims.height === (fixture.truth.height || 3000)),
      `${paddedDims ? `${paddedDims.width}x${paddedDims.height}` : "no dimensions"}`,
    );

    // --- the format select, and the sample the site ships ---------------------
    await page.locator(".iis-again").first().click();
    await page.waitForTimeout(200);
    await chooseFile(page, fixture.file);
    await setField(page, "width", 2400);
    await setField(page, "height", 1800);
    await openMore(page);
    const formatSelect = page.locator("#format, select[id*=\"format\" i]").first();
    await formatSelect.selectOption({ label: /png/i }).catch(async () => {
      const options = await formatSelect.locator("option").evaluateAll((list) => list.map((o) => o.value));
      const png = options.find((value) => /png/i.test(value));
      if (png) await formatSelect.selectOption(png);
    });
    const png = await runAndWait(page, 240000);
    record("format select drives the output", /png/i.test(png.text), `${png.seconds}s, "${png.text.replace(/\s+/g, " ").slice(0, 110)}"`);
    saved = await grabDownload(page);
    recordDownload("PNG export", saved.buf, { type: "PNG" });
    const pngSize = saved.buf.length ? pngDims(saved.buf) : null;
    record("PNG keeps the exact box", Boolean(pngSize && pngSize.width === 2400 && pngSize.height === 1800), `${pngSize ? `${pngSize.width}x${pngSize.height}` : "no dimensions"}`);
    await formatSelect.selectOption("same").catch(() => {});
    record("format select goes back", /same|original/i.test(await formatSelect.inputValue()), await formatSelect.inputValue());

    await page.locator(".iis-again").first().click();
    await page.waitForTimeout(200);
    await page.locator(".iis-sample").first().click();
    // The sample loads the shipped picture into the tool; the visitor then
    // presses the primary action, exactly as with a file they chose.
    const sampleReady = await page
      .waitForFunction(() => document.documentElement.dataset.state === "ready", null, { timeout: 60000 })
      .then(() => true)
      .catch(() => false);
    const sampleRun = sampleReady ? await runAndWait(page, 240000).catch(() => null) : null;
    const sampleText = sampleRun ? sampleRun.text : "";
    record(
      "the site's own sample produces a result",
      Boolean(sampleRun && sampleText.trim().length > 10 && !/fail/i.test(sampleText)),
      sampleRun ? `${sampleRun.seconds}s, "${sampleText.replace(/\s+/g, " ").slice(0, 100)}"` : sampleReady ? "sample loaded, run failed" : "sample never loaded",
    );

    // --- the error state, next to the control that caused it -------------------
    await page.goto(BASE + "/", { waitUntil: "load" });
    await page.setInputFiles("#iis-file", textFile);
    await page.waitForTimeout(600);
    const err = await page.locator(".iis-err").first();
    const errVisible = await err.isVisible().catch(() => false);
    const errText = errVisible ? await err.innerText() : "";
    const errRun = await page.locator("#run").getAttribute("aria-disabled");
    record("a file that is not an image is refused in place", errVisible && errText.trim().length > 5 && errRun === "true", `alert "${errText.replace(/\s+/g, " ").slice(0, 90)}", run aria-disabled=${errRun}`);
    await chooseFile(page, fixture.file);
    record("choosing another file clears the error", !(await page.locator(".iis-err").first().isVisible().catch(() => false)), "error gone");
    const phoneTool = await insideFold(page, [".iis-fields", "#run"]);
    const notInFold = Object.entries(phoneTool.out).filter(([, bottom]) => bottom === null || bottom > phoneTool.height + 1);
    record("input and start inside the desktop first screen", notInFold.length === 0, `${JSON.stringify(phoneTool.out)} of ${phoneTool.height}px`);

    // --- the resolution page carries the same working tool --------------------
    await page.goto(BASE + "/increase-resolution-of-image/", { waitUntil: "load" });
    await chooseFile(page, fixture.file);
    await setField(page, "width", 4600);
    const resolution = await runAndWait(page, 480000);
    record(
      "resolution page run",
      /4600/.test(resolution.text) && !/fail/i.test(resolution.text),
      `${resolution.seconds}s, "${resolution.text.replace(/\s+/g, " ").slice(0, 110)}"`,
    );
    saved = await grabDownload(page);
    recordDownload("resolution page export", saved.buf, { type: "JPEG" });

    // --- the contact form -----------------------------------------------------
    await page.goto(BASE + "/contact/", { waitUntil: "load" });
    await page.fill('input[name="email"]', "visitor@example.com");
    await page.fill('textarea[name="message"]', "My form wants a photo that is at least 2 MB; the tool made one. This is the verify-live check.");
    const contactResponse = page
      .waitForResponse((response) => response.url().includes("/api/_site/contact"), { timeout: 60000 })
      .catch(() => null);
    await page.locator('form[data-shipsite-contact] button[type="submit"]').click();
    const posted = await contactResponse;
    // Wait for the status line to settle: the form first writes "Sending…", and only the
    // line written after the Worker answered says whether the message was stored.
    const statusText = await page
      .waitForFunction(
        () => {
          const el = document.querySelector("[data-shipsite-status]");
          const text = el && el.textContent ? el.textContent.trim() : "";
          if (text.length < 4 || /sending/i.test(text)) return false;
          return text;
        },
        null,
        { timeout: 60000 },
      )
      .then((handle) => handle.jsonValue())
      .catch(() => "no settled status");
    record(
      "contact form stores the message",
      /thank|stor|sent|receiv|within|back/i.test(statusText) &&
        !/fail|error|could not|problem/i.test(statusText) &&
        Boolean(posted) &&
        posted.status() === 200,
      `status "${String(statusText).slice(0, 100)}" · HTTP ${posted ? posted.status() : "no response"}`,
    );

    // --- pricing: both paid tiers, the toggle, checkout behind sign-in --------
    await page.goto(BASE + "/pricing/", { waitUntil: "load" });
    const checkout = await page.locator("a[data-shipsite-checkout]").evaluateAll((list) =>
      list.map((a) => ({ href: a.getAttribute("href"), product: a.getAttribute("data-product"), hidden: a.hasAttribute("hidden") })),
    );
    const products = checkout.map((entry) => entry.product).sort().join(",");
    record(
      "each paid tier has its own checkout link",
      products === "pro,pro-annual,studio,studio-annual" && checkout.every((entry) => (entry.href || "").includes(`plan=${entry.product}`)),
      JSON.stringify(checkout),
    );
    const monthlyText = await page.locator(".pricing-grid").innerText();
    await page.locator(".billing-option").nth(1).click();
    await page.waitForTimeout(250);
    const yearlyText = await page.locator(".pricing-grid").innerText();
    record("billing toggle changes the price shown", /9/.test(monthlyText) && /90|7\.5/.test(yearlyText) && monthlyText !== yearlyText, `monthly "${monthlyText.replace(/\s+/g, " ").slice(0, 60)}" → yearly "${yearlyText.replace(/\s+/g, " ").slice(0, 60)}"`);
    const payPlan = await page.request.get(BASE + "/api/pay/plan");
    const payPlanText = await payPlan.text().catch(() => "");
    record("the site states its plans to the checkout", payPlan.status() === 200 && /pro/.test(payPlanText), `${payPlan.status()} ${payPlanText.slice(0, 90)}`);
    const checkoutNoSession = await page.request.get(BASE + "/api/pay/checkout?plan=pro", { maxRedirects: 0 });
    const location = checkoutNoSession.headers()["location"] || "";
    record("checkout needs a sign-in first", checkoutNoSession.status() >= 300 && checkoutNoSession.status() < 400 && /auth|sign-?in|login/i.test(location), `${checkoutNoSession.status()} → ${location.slice(0, 90)}`);
    const signIn = await page.request.get(BASE + "/api/auth/google/start", { maxRedirects: 0 });
    const signInLocation = signIn.headers()["location"] || "";
    record("Google sign-in starts", signIn.status() >= 300 && signIn.status() < 400 && /accounts\.google\.com/.test(signInLocation), `${signIn.status()} → ${signInLocation.slice(0, 90)}`);

    // --- every internal link resolves ----------------------------------------
    const targets = [...links].filter((href) => href && href.startsWith("/")).slice(0, 90);
    const broken = [];
    for (const href of targets) {
      let response = await page.request.head(BASE + href, { timeout: 20000 }).catch(() => null);
      if (!response || response.status() >= 400) response = await page.request.get(BASE + href, { timeout: 20000 }).catch(() => null);
      if (!response || response.status() >= 400) broken.push(`${href} → ${response ? response.status() : "no answer"}`);
    }
    record("every internal link answers", broken.length === 0, broken.length ? broken.slice(0, 4).join("; ") : `${targets.length} links checked`);

    flush(seen, "desktop");
    await context.close();

    // --- a phone, with no WebGPU, runs the core job ---------------------------
    const phone = await openContext(browser, { width: 390, height: 844, mobile: true, touch: true, noGpu: true });
    for (const route of ["/", "/increase-resolution-of-image/", "/pricing/", "/contact/"]) await visit(phone.page, route, "phone");
    await phone.page.goto(BASE + "/", { waitUntil: "load" });
    const phoneFold = await insideFold(phone.page, [".iis-fields", "#run"]);
    record("the tool is on the phone's first screen", Object.values(phoneFold.out).every((bottom) => bottom !== null && bottom <= phoneFold.height + 1), `${JSON.stringify(phoneFold.out)} of ${phoneFold.height}px`);
    await chooseFile(phone.page, fixture.file);
    await setField(phone.page, "width", 4400);
    const phoneRun = await runAndWait(phone.page, 480000);
    record("phone run without WebGPU", /4400/.test(phoneRun.text) && phoneRun.runHidden, `${phoneRun.seconds}s, "${phoneRun.text.replace(/\s+/g, " ").slice(0, 100)}"`);
    const phoneSaved = await grabDownload(phone.page);
    recordDownload("phone export", phoneSaved.buf, { type: "JPEG" });
    const phoneDims = phoneSaved.buf.length ? jpegDims(phoneSaved.buf) : null;
    record("phone output is the requested size", Boolean(phoneDims && phoneDims.width === 4400), `${phoneDims ? `${phoneDims.width}x${phoneDims.height}` : "no dimensions"}`);
    const phoneScroll = await pageScroll(phone.page);
    record("phone tool page does not scroll sideways", phoneScroll.width <= phoneScroll.viewport + 1, `${phoneScroll.width} vs ${phoneScroll.viewport}`);
    flush(phone.seen, "phone");
    await phone.context.close();

    realInput.push({
      tool: "raise-image-size",
      fixtures: [fixture.id],
      ok: controls.filter((entry) => /real photo|minimum|padding|pixels match/.test(entry.name)).every((entry) => entry.ok),
      finished: true,
      seconds: Math.round(Number(String(pixel.seconds)) + Number(String(kb.seconds))),
      detail: `5000 px JPEG ${Math.round(saved.buf.length / 1024)} KB; receipt "${String(pixel.text).replace(/\s+/g, " ").slice(0, 70)}"`,
    });
  } else {
    const { context, page, seen } = await openContext(browser);
    for (const route of PAGES) await visit(page, route, "desktop");
    await page.goto(BASE + "/", { waitUntil: "load" });
    await chooseFile(page, fixture.file);
    await setField(page, "width", 5000);
    const run = await runAndWait(page, 480000);
    record("WebKit run", /5000/.test(run.text) && !/fail/i.test(run.text), `${run.seconds}s, "${run.text.replace(/\s+/g, " ").slice(0, 110)}"`);
    const saved = await grabDownload(page);
    recordDownload("WebKit export", saved.buf, { type: "JPEG" });
    const dims = saved.buf.length ? jpegDims(saved.buf) : null;
    record("WebKit output pixels match", Boolean(dims && Math.abs(dims.width - 5000) <= 1), `${dims ? `${dims.width}x${dims.height}` : "no dimensions"}`);
    await page.goto(BASE + "/contact/", { waitUntil: "load" });
    await page.fill('input[name="email"]', "visitor@example.com");
    await page.fill('textarea[name="message"]', "WebKit contact check: the tool made a 2 MB photo for a form.");
    await page.locator('form[data-shipsite-contact] button[type="submit"]').click();
    await page.waitForFunction(() => { const el = document.querySelector('[data-shipsite-status]'); return !!el && !/sending/i.test(el.textContent || ''); }, { timeout: 45000 }).catch(() => {});
    const statusText = await page
      .waitForFunction(() => {
        const el = document.querySelector("[data-shipsite-status]");
        return el && el.textContent && el.textContent.trim().length > 3 ? el.textContent.trim() : false;
      }, null, { timeout: 45000 })
      .then((handle) => handle.jsonValue())
      .catch(() => "");
    record("WebKit contact form", /thank|stor|sent|receiv|within|back/i.test(statusText) && !/fail|error|could not/i.test(statusText), `status "${String(statusText).slice(0, 90)}"`);
    flush(seen, "webkit desktop");
    const phone = await openContext(browser, { width: 390, height: 844, mobile: true, touch: true });
    for (const route of ["/", "/pricing/", "/contact/", "/how-to-make-images-bigger/"]) await visit(phone.page, route, "phone");
    const phoneScroll = await pageScroll(phone.page);
    record("WebKit phone page does not scroll sideways", phoneScroll.width <= phoneScroll.viewport + 1, `${phoneScroll.width} vs ${phoneScroll.viewport}`);
    flush(phone.seen, "webkit phone");
    await phone.context.close();
    await context.close();
  }

  await browser.close();
}

try {
  await main();
} catch (error) {
  record("script", false, `aborted: ${String(error).slice(0, 300)}`);
}

const uniqueConsole = [...new Set(consoleErrors)];
const uniqueFailed = [...new Set(failedRequests)];
const ok =
  controls.every((entry) => entry.ok) &&
  overflow.length === 0 &&
  uniqueConsole.length === 0 &&
  uniqueFailed.length === 0 &&
  realInput.every((entry) => entry.ok) &&
  downloads.every((entry) => entry.ok);

const summary = {
  controls,
  downloads,
  overflow,
  consoleErrors: uniqueConsole.slice(0, 20),
  failedRequests: uniqueFailed.slice(0, 20),
};
if (IS_CHROMIUM) summary.realInput = realInput;

console.log("VERIFY_LIVE " + JSON.stringify(summary));
process.exit(ok ? 0 : 1);
