// Debug probe: load each ?shot scene like take-shots.mjs does, wait for
// __shotReady, then print the staged state (score, broken joints, star,
// ball/car positions) so a scene can be tuned without eyeballing pixels.
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

const REPO = new URL('..', import.meta.url).pathname;
const GAME_DIR = join(REPO, 'game');
const SHOTS = JSON.parse(readFileSync(join(REPO, 'shots.json'), 'utf8'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname).replace(/^\/+/, '');
  let file = join(GAME_DIR, path);
  try {
    if (statSync(file).isDirectory()) file = join(file, 'index.html');
    const data = readFileSync(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const browser = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1187/chrome-linux/chrome`, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.error(`pageerror: ${e.message}`));

for (const shot of SHOTS) {
  await page.goto(`http://127.0.0.1:${port}/${shot.query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
  const state = await page.evaluate(() => window.__shotState());
  console.log(`${shot.name}: ${JSON.stringify(state)}`);
}
await browser.close();
server.close();
