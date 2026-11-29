import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';
const REPO = '/home/hatch/workspace/physics-sandbox-20261129/repo';
const GAME_DIR = join(REPO, 'game');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname).replace(/^\/+/, '');
  let file = join(GAME_DIR, path);
  try { if (statSync(file).isDirectory()) file = join(file, 'index.html');
    const data = readFileSync(file); res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }); res.end(data);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1187/chrome-linux/chrome`, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${port}/?shot=build&seed=7`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
const out = await page.evaluate(() => {
  const w = window.__tumbleWorld;
  return w.engine.constraints.filter((c) => c.broken).map((c) => ({
    a: [Math.round(c.a.x), Math.round(c.a.y)], b: [Math.round(c.b.x), Math.round(c.b.y)],
    rest: Math.round(c.rest), breakAt: c.breakAt, thick: c.thickness,
  }));
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.close();
