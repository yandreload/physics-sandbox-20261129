// Interactive play test: load the game with no ?shot (the title screen),
// screenshot it, start with Space, build a beam with the mouse, spawn the
// Star Tower with T, quake with Q, and screenshot the result. Fails on any
// page error. Usage: node tools/play-test.mjs
import { createServer } from 'node:http';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

const REPO = new URL('..', import.meta.url).pathname;
const GAME_DIR = join(REPO, 'game');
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

const errors = [];
const browser = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1187/chrome-linux/chrome`, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error' && !(m.location() && m.location().url.endsWith('favicon.ico'))) errors.push(`console: ${m.text()}`);
});

await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
await page.waitForTimeout(800);
// Play-test captures go beside the repo, not in it: they are not part of
// the entry.
await page.screenshot({ path: join(REPO, '..', 'play-title.png'), type: 'jpeg', quality: 85 });

// Start the game, drag a beam, spawn the tower, quake.
await page.keyboard.press('Space');
await page.waitForTimeout(400);
await page.mouse.move(300, 400);
await page.mouse.down();
await page.mouse.move(600, 400, { steps: 12 });
await page.mouse.up();
await page.keyboard.press('t');
await page.waitForTimeout(900);
await page.keyboard.press('q');
await page.waitForTimeout(600);
await page.screenshot({ path: join(REPO, '..', 'play-game.png'), type: 'jpeg', quality: 85 });

const state = await page.evaluate(() => {
  const w = window.__tumbleWorld;
  return { parts: w.parts.length, score: w.score, star: Boolean(w.star) };
});
console.log(`play state: ${JSON.stringify(state)}`);
await browser.close();
server.close();
if (errors.length) {
  console.error(`PLAY FAILURES:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
  process.exit(1);
}
console.log('play test OK — title, build, tower and quake, no page errors');
