// Step-by-step probe: load a staged scene, then drive the world manually
// from the page and print positions every 10 steps, to see exactly what a
// wrecking ball does to the tower. Usage: node tools/probe-step.mjs
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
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

const browser = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1187/chrome-linux/chrome`, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.error(`pageerror: ${e.message}`));

await page.goto(`http://127.0.0.1:${port}/?shot=build&seed=7`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });

const log = await page.evaluate(() => {
  const world = window.__tumbleWorld;
  const out = [];
  world.reset();
  world.spawnTower(1020);
  const sample = (step) => {
    const ball = world.parts.find((p) => p.kind === 'ball');
    const blocks = world.parts.filter((p) => p.kind === 'block');
    const star = world.star;
    out.push({
      step,
      ball: ball ? [Math.round(ball.particles[0].x), Math.round(ball.particles[0].y)] : null,
      star: star ? [Math.round(star.particles[0].x), Math.round(star.particles[0].y)] : null,
      blocks: blocks.map((b) => [Math.round(b.particles[0].x), Math.round(b.particles[0].y)]),
      broken: world.broken,
      score: world.score,
    });
  };
  for (let i = 0; i < 30; i += 1) world.step(1 / 60);
  sample(30);
  world.launchBall(200, world.groundY - 40, 1600, 0);
  for (let s = 30; s <= 150; s += 1) {
    world.step(1 / 60);
    if (s % 10 === 0) sample(s);
  }
  return out;
});
for (const row of log) console.log(JSON.stringify(row));
await browser.close();
server.close();
