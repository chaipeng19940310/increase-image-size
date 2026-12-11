// Measures what the tool really hands back, decoded independently of the page:
// a generated 1200x900 photo is raised to an exact 3000x2250 box, then the same
// photo is carried to a 600 KB minimum. Each line: MEASURE {...}
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = (process.env.SHIPSITE_URL || "").replace(/\/+$/, "");
const results = [];
function measure(name, ok, value, unit, detail) {
  results.push({ name, ok, value, unit, detail });
  console.log("MEASURE " + JSON.stringify({ name, ok, value, unit, detail }));
}

const dir = path.join(process.cwd(), ".cache", "measure");
fs.mkdirSync(dir, { recursive: true });
const source = path.join(dir, "measured-1200x900.jpg");
const { default: sharp } = await import("sharp");
if (!fs.existsSync(source)) {
  await sharp({
    create: { width: 1200, height: 900, channels: 3, background: { r: 24, g: 96, b: 132 } },
  })
    .composite([
      {
        input: Buffer.from(
          `<svg width="1200" height="900"><defs><linearGradient id="g"><stop offset="0" stop-color="#0b2b36"/><stop offset="1" stop-color="#1c7a8c"/></linearGradient></defs><rect width="1200" height="900" fill="url(#g)"/><circle cx="380" cy="450" r="240" fill="#f2c14e" opacity="0.85"/><circle cx="820" cy="450" r="240" fill="#e86a4a" opacity="0.8"/></svg>`,
        ),
        top: 0,
        left: 0,
      },
    ])
    .jpeg({ quality: 92 })
    .toFile(source);
}

function field(page, kind) {
  const selectors = kind === "width" ? ["#target-width", 'input[id*="width" i]'] : kind === "height" ? ["#target-height", 'input[id*="height" i]'] : ['#target-kb', 'input[id*="kb" i]'];
  return page.locator(selectors.join(", ")).first();
}

async function setField(page, kind, value) {
  const input = field(page, kind);
  await input.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Delete");
  if (value) await page.keyboard.type(String(value));
  await input.evaluate((el) => el.blur());
}

async function run(page, file) {
  await page.setInputFiles("#iis-file", file);
  await page.waitForFunction(() => document.documentElement.dataset.state === "ready", null, { timeout: 60000 });
  await page.locator("#run").click();
  await page.waitForFunction(() => document.documentElement.dataset.state === "result", null, { timeout: 300000 });
  const link = page.locator(".iis-download").first();
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), link.click()]);
  return fs.readFileSync(await download.path());
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
try {
  await page.goto(BASE + "/", { waitUntil: "load" });

  await setField(page, "width", 3000);
  await setField(page, "height", 2250);
  const scaled = await run(page, source);
  const scaledMeta = await sharp(scaled).metadata();
  const isJpeg = scaled[0] === 0xff && scaled[1] === 0xd8 && scaled[2] === 0xff;
  measure("exact box output pixels", isJpeg && scaledMeta.width === 3000 && scaledMeta.height === 2250, `3000x2250`, "px", `got ${scaledMeta.width}x${scaledMeta.height} ${scaledMeta.format}`);
  measure("exact box output decodes", scaledMeta.width > 0 && scaledMeta.height > 0, scaled.length, "bytes", `${scaledMeta.format} ${scaled.length} bytes`);

  await page.locator(".iis-again").first().click();
  await page.waitForTimeout(200);
  await setField(page, "width", "");
  await setField(page, "height", "");
  await setField(page, "kb", 600);
  const padded = await run(page, source);
  const paddedMeta = await sharp(padded).metadata();
  measure("minimum file size reached", padded.length >= 600 * 1024, padded.length, "bytes", `minimum ${600 * 1024}, ${paddedMeta.width}x${paddedMeta.height}`);
  measure("padding keeps every pixel", paddedMeta.width === 1200 && paddedMeta.height === 900, `${paddedMeta.width}x${paddedMeta.height}`, "px", `decoded ${paddedMeta.format} after padding`);
} catch (error) {
  measure("tool measured run", false, 0, "none", String(error).slice(0, 160));
} finally {
  await browser.close();
}

const ok = results.every((entry) => entry.ok);
process.exit(ok ? 0 : 1);
