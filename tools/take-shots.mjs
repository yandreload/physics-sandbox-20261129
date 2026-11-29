// Take the entry's screenshots with headless Chromium (Playwright): serve
// repo/game/ on localhost, open each ?shot scene from shots.json, wait for
// window.__shotReady, and capture a 1280x720 JPEG into repo/screenshots/.
// Exits non-zero if a page errors or a capture is over the 256 KiB gate cap.
// Usage: NODE_PATH=<dir with playwright> node tools/take-shots.mjs
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

const REPO = new URL('..', import.meta.url).pathname;
const GAME_DIR = join(REPO, 'game');
const SHOT_DIR = join(REPO, 'screenshots');
const SHOTS = JSON.parse(readFileSync(join(REPO, 'shots.json'), 'utf8'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname).replace(/^\/+/, '');
  let file = join(GAME_DIR, path);
  try {
    if (statSync(file).isDirectory()) file = join(file, 'index.html');
    const data = readFileSync(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    console.log(`404: ${req.url}`);
    res.writeHead(404);
    res.end('not found');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const errors = [];
const browser = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1187/chrome-linux/chrome`, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error' && !(m.location() && m.location().url.endsWith('favicon.ico'))) {
    errors.push(`console: ${m.text()}`);
  }
});

for (const shot of SHOTS) {
  await page.goto(`http://127.0.0.1:${port}/${shot.query}`, { waitUntil: 'load' });
  try {
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
  } catch {
    errors.push(`${shot.name}: __shotReady never fired`);
    continue;
  }
  const path = join(SHOT_DIR, shot.name);
  await page.screenshot({ path, type: 'jpeg', quality: 88 });
  const size = statSync(path).size;
  console.log(`${shot.name}: ${size} bytes${size > 262144 ? ' — OVER THE 256 KiB GATE CAP' : ''}`);
  if (size > 262144) errors.push(`${shot.name} is ${size} bytes, over the 256 KiB cap`);
}

await browser.close();
server.close();

if (errors.length) {
  console.error(`SCREENSHOT FAILURES:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
  process.exit(1);
}
console.log('screenshots OK — real captures, no page errors');
