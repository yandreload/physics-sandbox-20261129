// Tumble Yard — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// The game moves between three screens: title (with a live demo scene
// behind it), play and paused.
//
// ?seed=N fixes the random pattern. ?shot=build|collapse|launch|result (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, TOOLS } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CLEAR, ACTION_CONFIRM, ACTION_PAUSE, ACTION_QUAKE, ACTION_TOWER, createInput } from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const scoreEl = document.getElementById('score');
const partsEl = document.getElementById('parts');
const bestEl = document.getElementById('best');
const toolNameEl = document.getElementById('tool-name');
const toolHintEl = document.getElementById('tool-hint');
const starEl = document.getElementById('star-status');

const world = createWorld(createRandom(seed), window.innerWidth, window.innerHeight);
const renderer = createRenderer(canvas);
const sound = createSound();

// Debug probe for play-testing: the page's world, reachable from a script.
window.__tumbleWorld = world;

const ui = {
  tool: 'beam',
  ghost: null,
  aim: null,
  screen: SCREEN_TITLE,
  setTool(id) {
    ui.tool = id;
    for (const btn of document.querySelectorAll('[data-tool]')) {
      btn.classList.toggle('active', btn.dataset.tool === id);
    }
    const found = TOOLS.find((t) => t.id === id);
    if (found) {
      toolNameEl.textContent = found.label;
      toolHintEl.textContent = found.hint;
    }
  },
  onLaunch() {
    sound.twang();
  },
};

const input = createInput(canvas, world, ui);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

let best = readBest();
let lastSnapSound = 0;

/** The demo scene behind the title screen, and the starter set on play. */
function buildStarter() {
  const g = world.groundY;
  for (const cx of [170, 1110]) {
    world.spawnBlock(cx, g - 30, 96, 60);
    world.spawnBlock(cx, g - 90, 96, 60);
  }
  world.spawnBlock(640, g - 30, 96, 60);
  world.spawnBlock(640, g - 90, 96, 60);
  world.spawnBeam(218, g - 120, 592, g - 120);
  world.spawnBeam(688, g - 120, 1062, g - 120);
  world.spawnBall(560, g - 170, 16, { color: '#e4572e' });
  world.spawnBall(760, g - 40, 22, { color: '#2a9d8f' });
  world.spawnWheel(900, g - 22, 20);
}

function updateHud() {
  scoreEl.textContent = `Score ${world.score}`;
  partsEl.textContent = `${world.parts.length} parts · ${world.broken} joints broken`;
  bestEl.textContent = `Best ${best}`;
  if (world.star) {
    starEl.textContent = world.starDown ? '★ Star down! +500' : '★ Star up on the tower';
    starEl.classList.toggle('done', world.starDown);
  } else {
    starEl.textContent = '★ Press T for the Star Tower';
    starEl.classList.remove('done');
  }
}

function announce(message) {
  status.textContent = message;
}

function fit() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.resize(w, h);
  world.resize(w, h);
}

window.addEventListener('resize', fit);
fit();

function runShot(name) {
  const scene = stageShot(name, world);
  ui.screen = scene.screen;
  updateHud();
  // Debug probe: the shot script reads the staged state to check the scene.
  window.__shotState = () => ({
    score: world.score,
    broken: world.broken,
    parts: world.parts.length,
    starDown: world.starDown,
    starY: world.star ? world.star.particles[0].y : null,
    starX: world.star ? world.star.particles[0].x : null,
    balls: world.parts.filter((p) => p.kind === 'ball').map((p) => [Math.round(p.particles[0].x), Math.round(p.particles[0].y)]),
    cars: world.parts.filter((p) => p.kind === 'car').map((p) => [Math.round(p.particles[0].x), Math.round(p.particles[0].y)]),
  });
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, ui, window.innerWidth, window.innerHeight);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  buildStarter();
  ui.setTool('beam');
  updateHud();
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let wasStarDown = false;

  world.engine.onBreak = ((prev) => (x, y) => {
    prev?.(x, y);
    const now = performance.now();
    if (now - lastSnapSound > 140) {
      lastSnapSound = now;
      sound.snap();
    }
  })(world.engine.onBreak);
  world.engine.onHardHit = (x, y, speed) => {
    if (speed > 14) sound.thud(speed);
  };

  function startGame() {
    world.reset();
    buildStarter();
    accumulator = 0;
    screen = SCREEN_PLAY;
    ui.screen = screen;
    announce('Playing. Build with the toolbar, launch with the slingshot.');
  }

  function endPause() {
    screen = SCREEN_PLAY;
    ui.screen = screen;
    announce('Playing.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_QUAKE) {
      world.quake();
      announce('Quake!');
    }
    if (actions & ACTION_TOWER) {
      world.spawnTower(Math.round(window.innerWidth * 0.65));
      announce('Star Tower built. Knock the star down!');
    }
    if (actions & ACTION_CLEAR) {
      world.clear();
      announce('Cleared. Build something new.');
    }
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      ui.screen = screen;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      endPause();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP);
      return;
    }
    world.step(STEP);
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
    if (world.starDown && !wasStarDown) {
      wasStarDown = true;
      sound.win();
    }
    if (!world.starDown) wasStarDown = false;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, ui, window.innerWidth, window.innerHeight);
    updateHud();
  }

  // Leaving the tab pauses a running game rather than letting it run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      ui.screen = screen;
      announce('Paused.');
    }
  });

  // Toolbar buttons.
  for (const btn of document.querySelectorAll('[data-tool]')) {
    btn.addEventListener('click', () => {
      sound.unlock();
      sound.click();
      ui.setTool(btn.dataset.tool);
    });
  }
  document.getElementById('btn-pause').addEventListener('click', () => {
    if (screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      ui.screen = screen;
    } else if (screen === SCREEN_PAUSED) endPause();
  });
  document.getElementById('btn-quake').addEventListener('click', () => world.quake());
  document.getElementById('btn-tower').addEventListener('click', () => world.spawnTower(Math.round(window.innerWidth * 0.65)));
  document.getElementById('btn-clear').addEventListener('click', () => world.clear());
  document.getElementById('btn-sound').addEventListener('click', (event) => {
    const muted = sound.toggleMute();
    event.currentTarget.textContent = muted ? 'Sound off' : 'Sound on';
  });
  canvas.addEventListener('pointerdown', () => sound.unlock(), { once: true });

  announce('Tumble Yard. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
