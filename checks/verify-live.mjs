// checks/verify-live.mjs — regression coverage for the public visitor path of
// the check-image tool on the built site, run without changing the platform
// checker. It replays what a visitor does with a realistic photo (a 12 MP
// JPEG built from the site's own sample), actually saves every download to
// disk and inspects the bytes independently with sharp (format, dimensions,
// byte count against the panel's own numbers, pixels against the source and
// the displayed result), measures how long each format's download takes to
// become clickable (QA's click window is 10 s), verifies the two approved
// tool-spec samples (pad-png, bad-image), and proves a corrupt upload is
// rejected recoverably.
//
//   node checks/verify-live.mjs                  # serves dist/ on 127.0.0.1:4613
//   node checks/verify-live.mjs --url https://…  # test a deployed copy instead
//
// Downloads land in .cache/verify-out/ (never shipped).

import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const args = process.argv.slice(2);
const urlArg = args.includes('--url') ? args[args.indexOf('--url') + 1] : null;
const BASE_URL = 'http://127.0.0.1:4613/';
const OUT = '.cache/verify-out';
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif',
  '.svg': 'image/svg+xml', '.txt': 'text/plain', '.xml': 'application/xml',
  '.webmanifest': 'application/manifest+json', '.woff': 'font/woff', '.woff2': 'font/woff2',
};

const fails = [];
const pass = (m) => console.log('PASS', m);
const fail = (m, extra = '') => { fails.push(m); console.log('FAIL', m, extra); };
const ok = (cond, m, extra = '') => (cond ? pass(m) : fail(m, extra));

let server;
if (!urlArg) {
  const root = resolve('dist');
  if (!existsSync(join(root, 'index.html'))) {
    console.error('no dist/index.html — run npm run build first');
    process.exit(1);
  }
  server = createServer((req, res) => {
    let p;
    try { p = decodeURIComponent(new URL(req.url, BASE_URL).pathname); } catch { p = '/'; }
    if (p.endsWith('/')) p += 'index.html';
    const clean = p.split('/').filter((s) => s && s !== '.' && s !== '..');
    const candidates = [join(root, ...clean), join(root, ...clean) + '.html'];
    for (const file of candidates) {
      try {
        if (statSync(file).isFile()) {
          res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream' });
          createReadStream(file).pipe(res);
          return;
        }
      } catch { /* try next candidate */ }
    }
    res.writeHead(404, { 'content-type': 'text/html' });
    res.end('<html><body><h1>404</h1><p><a href="/">Back to the home page</a></p></body></html>');
  });
  await new Promise((r) => server.listen(4613, r));
  console.log('serving dist/ on', BASE_URL);
}
const base = urlArg ?? BASE_URL;

await mkdir(OUT, { recursive: true });
await mkdir('.cache/fixtures', { recursive: true });
// Realistic photo: 12 MP, the profile the tool spec names for this input.
const bigPhoto = '.cache/fixtures/big-photo.jpg';
await sharp('public/images/sample-ridge.jpg').resize(4000, 3000).jpeg({ quality: 85 }).toFile(bigPhoto);
const bigStats = await statSync(bigPhoto);
console.log(`fixture big-photo.jpg ${(bigStats.size / 1e6).toFixed(2)} MB 4000x3000`);
await writeFile('.cache/fixtures/broken.png', Buffer.from('bad'));
await writeFile('.cache/fixtures/dot.png', Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aS1kAAAAASUVORK5CYII=', 'base64'));
const sourceThumb = await sharp(bigPhoto).resize(32, 32, { fit: 'fill' }).grayscale().raw().toBuffer();
const mad = (a, b) => { let s = 0; for (let i = 0; i < Math.min(a.length, b.length); i++) s += Math.abs(a[i] - b[i]); return s / Math.min(a.length, b.length); };
const thumbOf = async (p) => sharp(p).resize(32, 32, { fit: 'fill' }).grayscale().raw().toBuffer();

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(20000);

try {
  await page.goto(base, { waitUntil: 'load', timeout: 30000 });

  // --- B1: the sample entry point is identified inside the instrument ------
  const exCount = await page.locator('[data-shipsite-example]').count();
  ok(exCount >= 1, 'example marker [data-shipsite-example] present', `count=${exCount}`);
  const credit = page.locator('[data-shipsite-example-credit]');
  ok((await credit.count()) >= 1 && (await credit.first().isVisible()), 'license credit visible near the sample');
  const creditHref = await page.locator('[data-shipsite-example-credit] a').first().getAttribute('href').catch(() => null);
  ok(!!creditHref && creditHref.includes('commons.wikimedia.org'), 'credit names its source link', String(creditHref));
  for (const id of ['minimum', 'maximum', 'target', 'unit', 'format', 'width', 'height', 'lock', 'image']) {
    const bound = await page.evaluate((k) => {
      const el = document.getElementById(k);
      const label = document.querySelector(`label[for="${k}"]`) ?? el?.closest('label');
      return !!el && !!label && ((el instanceof HTMLInputElement) || (el instanceof HTMLSelectElement)) && el.name === k;
    }, id);
    ok(bound, `spec input #${id} has a live label binding and name`);
  }

  // The example itself runs the same path as an upload.
  const sampleButton = page.locator('[data-shipsite-example]').first();
  await sampleButton.click();
  const sampleStart = Date.now();
  await page.locator('[data-tool-state="success"]').waitFor({ timeout: 30000 });
  pass(`sample produced a result in ${Date.now() - sampleStart}ms`);

  // --- heavy pick (~6 MB, QA's water-lilies profile): Start must enable in the
  // same tick as the change event, well inside QA's 0.9 s disable window ------
  const heavyPhoto = '.cache/fixtures/heavy-photo.jpg';
  const noise = { width: 4000, height: 3000, channels: 3, noise: { type: 'gaussian', mean: 128, sigma: 40 } };
  await sharp({ create: noise }).jpeg({ quality: 95 }).toFile(heavyPhoto);
  if (statSync(heavyPhoto).size < 5.2e6) await sharp({ create: noise }).jpeg({ quality: 100 }).toFile(heavyPhoto);
  const heavySize = statSync(heavyPhoto).size;
  console.log(`fixture heavy-photo.jpg ${(heavySize / 1e6).toFixed(2)} MB 4000x3000`);
  ok(heavySize >= 5e6, 'heavy fixture is at least 5 MB, QA\'s input profile', `${heavySize} bytes`);
  // An unmet requirement first, so the heavy pick's own run shows every stated
  // requirement beside its measured value and signed deviation.
  await page.fill('#minimum', '100');
  await page.fill('#maximum', '200');
  await page.selectOption('#format', 'png');
  const startButton = page.locator('[data-tool-primary="check-image"]');
  const tPick = Date.now();
  await page.setInputFiles('#image', heavyPhoto);
  let enabledMs = -1;
  while (Date.now() - tPick < 5000) {
    const disabled = await startButton.evaluate((el) =>
      el.getAttribute('aria-disabled') === 'true' || (el instanceof HTMLButtonElement && el.disabled) || el.getAttribute('aria-busy') === 'true');
    if (!disabled) { enabledMs = Date.now() - tPick; break; }
    await page.waitForTimeout(10);
  }
  ok(enabledMs >= 0 && enabledMs < 900, 'start enabled inside QA\'s 0.9 s window on a ~6 MB pick', `${enabledMs}ms`);
  ok(enabledMs >= 0 && enabledMs < 250, 'start enables synchronously with the pick (≤250 ms)', `${enabledMs}ms`);

  // --- a run that misses a requirement: the panel shows the measured value
  // and the signed deviation right beside each stated requirement ------------
  const missPanel = page.locator('[data-tool-state="success"]');
  await missPanel.waitFor({ timeout: 90000 });
  const missText = await missPanel.innerText();
  ok(missText.includes('Outside requirements'), 'unmet requirement reports Outside requirements', missText.slice(0, 140));
  ok(/Minimum:\s*100,000 bytes\s*\(\+[\d,]+\)/.test(missText), 'minimum line shows its measured value and deviation', (missText.match(/Minimum:[^\n]*/) ?? ['none'])[0]);
  ok(/Maximum:\s*200,000 bytes\s*\(\+[\d,]+\)/.test(missText), 'missed maximum (38 MB result) shows the requirement with its signed deviation beside it', (missText.match(/Maximum:[^\n]*/) ?? ['none'])[0]);
  await page.fill('#minimum', '500');
  await page.fill('#maximum', '1500');
  await page.selectOption('#format', 'original');

  // --- realistic run: 12 MP photo into a 500–1500 KB range -----------------
  await page.fill('#minimum', '500');
  await page.fill('#maximum', '1500');
  const runStart = Date.now();
  await page.setInputFiles('#image', bigPhoto);
  const panel = page.locator('[data-tool-state="success"]');
  await panel.waitFor({ timeout: 40000 });
  const firstMs = Date.now() - runStart;
  pass(`first result after upload in ${firstMs}ms`);
  ok(firstMs < 9500, 'first result within QA click window', `${firstMs}ms`);

  const readPanel = async () => {
    const verdict = (await panel.locator('strong').innerText()).trim();
    const text = await panel.innerText();
    const bytes = Number((text.match(/([\d,]+)\s+bytes/) ?? [])[1]?.replace(/,/g, '') ?? NaN);
    const dims = (text.match(/(\d+)\s*×\s*(\d+)\s*px/) ?? []).slice(1).map(Number);
    return { verdict, bytes, w: dims[0], h: dims[1] };
  };
  const displayedThumb = async () => {
    await page.waitForFunction(() => {
      const i = document.querySelector('[data-tool-state="success"] img');
      return !!i && i.complete && i.naturalWidth > 0;
    }, { timeout: 20000 });
    return page.evaluate(() => {
      const i = document.querySelector('[data-tool-state="success"] img');
      const c = document.createElement('canvas'); c.width = 32; c.height = 32;
      c.getContext('2d').drawImage(i, 0, 0, 32, 32);
      return c.toDataURL('image/png');
    });
  };

  // --- every format: choose, wait for the clickable download, save, inspect
  for (const f of ['jpeg', 'png', 'webp']) {
    await page.selectOption('#format', f);
    const link = panel.locator('[data-tool-download="check-image"]');
    const t = Date.now();
    await link.waitFor({ state: 'visible', timeout: 40000 });
    const waitMs = Date.now() - t;
    ok(waitMs < 9500, `download clickable after choosing ${f.toUpperCase()}`, `${waitMs}ms`);
    const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
    const file = join(OUT, `checked.${f}`);
    await download.saveAs(file);
    const meta = await sharp(file).metadata();
    const savedSize = statSync(file).size;
    ok(meta.format === f, `saved ${f.toUpperCase()} is really ${f}`, `sharp says ${meta.format}`);
    const d = await readPanel();
    ok(meta.width === d.w && meta.height === d.h, `saved pixels match the panel (${d.w}×${d.h})`, `sharp ${meta.width}×${meta.height}`);
    const inRange = d.verdict.includes('Within range');
    const sizeOk = inRange ? d.bytes >= 500000 && d.bytes <= 1500000 : d.bytes > 1500000 || d.bytes < 500000;
    ok(Number.isFinite(d.bytes) && Math.abs(d.bytes - savedSize) < 3 && sizeOk,
      `panel bytes match the saved file and the verdict (${inRange ? 'in range' : 'outside'}) is true`,
      `panel=${d.bytes} file=${savedSize}`);
    const pixelMad = mad(sourceThumb, await thumbOf(file));
    ok(pixelMad < 40, `saved ${f.toUpperCase()} shows the source photo, not a blank`, `MAD=${pixelMad.toFixed(1)}`);
    const shown = await displayedThumb();
    const shownMad = mad(await thumbOf(Buffer.from(shown.split(',')[1], 'base64')), await thumbOf(file));
    ok(shownMad < 40, `displayed preview matches the downloaded bytes for ${f.toUpperCase()}`, `MAD=${shownMad.toFixed(1)}`);
  }

  // --- consecutive run through the same live path: a dimensions change ------
  // The download button is disabled while the debounced re-encode runs, so
  // clicking waits for the fresh result — the same path a visitor takes.
  await page.fill('#width', '1280');
  const link1280 = panel.locator('[data-tool-download="check-image"]');
  const [dl1280] = await Promise.all([page.waitForEvent('download'), link1280.click({ timeout: 40000 })]);
  const file1280 = join(OUT, 'checked-1280.webp');
  await dl1280.saveAs(file1280);
  const meta1280 = await sharp(file1280).metadata();
  const d2 = await readPanel();
  ok(meta1280.width === 1280 && d2.w === 1280,
    'dimension change re-runs and delivers the requested width',
    `saved ${meta1280.format} ${meta1280.width}×${meta1280.height}, panel ${d2.w}×${d2.h}`);

  // --- corrupt upload is rejected recoverably (tool-spec: bad-image) -------
  // NOTE: the tool's own alert, matched by DOM attribute — Playwright's
  // `role=alert` engine also matches Next.js's empty route announcer.
  await page.setInputFiles('#image', '.cache/fixtures/broken.png');
  const alert = page.locator('#tool p[role=alert]');
  await alert.first().waitFor({ timeout: 10000 });
  ok((await alert.first().innerText()).includes('Choose another image'), 'corrupt upload rejected with a recoverable message');

  // --- retry recovers, and the pad-png tool-spec sample runs ----------------
  await page.fill('#minimum', '10');
  await page.fill('#maximum', '12');
  await page.selectOption('#format', 'png');
  await page.setInputFiles('#image', '.cache/fixtures/dot.png');
  await panel.waitFor({ timeout: 30000 });
  const d3 = await readPanel();
  ok(d3.verdict.includes('Within range'), 'pad-png: verdict Within range', d3.verdict);
  const all = await panel.innerText();
  ok(all.includes('1 × 1') && all.includes('PNG'), 'pad-png: 1 × 1 PNG reported');
  ok(d3.bytes >= 10000 && d3.bytes <= 12000, 'pad-png: 10–12 KB met by padding', String(d3.bytes));
  {
    const link = panel.locator('[data-tool-download="check-image"]');
    const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
    const file = join(OUT, 'checked-pad.png');
    await download.saveAs(file);
    const meta = await sharp(file).metadata();
    const padSize = statSync(file).size;
    ok(meta.format === 'png' && meta.width === 1 && meta.height === 1 && Math.abs(padSize - d3.bytes) < 3,
      'pad-png: padded file downloads and decodes as a real 1×1 PNG', `${meta.format} ${meta.width}×${meta.height} ${padSize}`);
  }

  // and the bad-image sample once more at the end of the sequence
  await page.setInputFiles('#image', '.cache/fixtures/broken.png');
  const alert2 = page.locator('#tool p[role=alert]');
  try { await alert2.first().waitFor({ timeout: 10000 }); } catch { /* diagnostics below */ }
  const texts = await alert2.allInnerTexts();
  const toolState = await page.locator('#tool').getAttribute('data-state');
  await page.screenshot({ path: join(OUT, 'bad-image-end.png'), fullPage: false });
  ok(toolState === 'error' && texts.some(x => x.includes('Choose another image')), 'bad-image spec sample at end of session',
    `state=${toolState} alerts=${JSON.stringify(texts).slice(0, 160)}`);
} catch (error) {
  fail('script crashed', String(error?.message ?? error).slice(0, 400));
  try { await page.screenshot({ path: join(OUT, 'crash.png'), fullPage: true }); } catch { /* best effort */ }
} finally {
  await browser.close();
  if (server) server.close();
}

console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASS');
process.exit(fails.length ? 1 : 0);
