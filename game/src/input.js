// Tumble Yard — input: mouse placement for every tool and the keyboard
// shortcuts. The pointer drives a ghost preview while dragging; releasing
// commits the part to the world. The slingshot (Launch) aims while held and
// fires on release. Actions (confirm, pause, quake, tower, clear) are queued
// for the main loop to read once a frame.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_QUAKE = 4;
export const ACTION_TOWER = 8;
export const ACTION_CLEAR = 16;

import { TOOLS } from './config.js';

export function createInput(canvas, world, ui) {
  let actions = 0;
  let dragging = false;
  let start = null;
  let current = null;
  let launched = false;

  function pos(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function tool() {
    return ui.tool;
  }

  function updateGhost() {
    if (!dragging || !start || !current) {
      ui.ghost = null;
      ui.aim = null;
      return;
    }
    const t = tool();
    if (t === 'beam') ui.ghost = { kind: 'beam', from: start, to: current };
    else if (t === 'block') {
      ui.ghost = {
        kind: 'block',
        x: (start.x + current.x) / 2,
        y: (start.y + current.y) / 2,
        w: Math.abs(current.x - start.x),
        h: Math.abs(current.y - start.y),
      };
    } else if (t === 'ball') {
      ui.ghost = { kind: 'ball', x: start.x, y: start.y, r: Math.min(34, Math.max(10, Math.hypot(current.x - start.x, current.y - start.y) / 2)) };
    } else if (t === 'wheel') ui.ghost = { kind: 'wheel', x: start.x, y: start.y, r: 20 };
    else if (t === 'rope') ui.ghost = { kind: 'rope', from: start, to: current };
    else if (t === 'launch') ui.aim = { from: start, to: current };
  }

  function commit() {
    if (!start || !current) return;
    const t = tool();
    if (t === 'beam') world.spawnBeam(start.x, start.y, current.x, current.y);
    else if (t === 'block') {
      world.spawnBlock(
        (start.x + current.x) / 2,
        (start.y + current.y) / 2,
        Math.min(180, Math.abs(current.x - start.x)),
        Math.min(180, Math.abs(current.y - start.y)),
      );
    } else if (t === 'ball') {
      const r = Math.min(34, Math.max(10, Math.hypot(current.x - start.x, current.y - start.y) / 2));
      world.spawnBall(start.x, start.y, r);
    } else if (t === 'wheel') world.spawnWheel(start.x, start.y, 20);
    else if (t === 'rope') world.spawnRope(start.x, start.y, current.x, current.y);
    else if (t === 'launch') {
      const dx = start.x - current.x;
      const dy = start.y - current.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 24) {
        const power = Math.min(1, dist / 220);
        world.launchBall(start.x, start.y, dx * 3.2 * (0.5 + power), dy * 3.2 * (0.5 + power));
        ui.onLaunch?.();
      }
    }
    launched = true;
  }

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    const p = pos(event);
    if (ui.screen === 'title') {
      actions |= ACTION_CONFIRM;
      return;
    }
    if (tool() === 'erase') {
      world.eraseAt(p.x, p.y);
      return;
    }
    dragging = true;
    launched = false;
    start = p;
    current = p;
    updateGhost();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    current = pos(event);
    updateGhost();
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!dragging) return;
    current = pos(event);
    commit();
    dragging = false;
    start = null;
    current = null;
    ui.ghost = null;
    ui.aim = null;
  });

  canvas.addEventListener('pointercancel', () => {
    dragging = false;
    start = null;
    current = null;
    ui.ghost = null;
    ui.aim = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ') {
      event.preventDefault();
      actions |= ACTION_CONFIRM | ACTION_PAUSE;
    } else if (key === 'q') actions |= ACTION_QUAKE;
    else if (key === 't') actions |= ACTION_TOWER;
    else if (key === 'c') actions |= ACTION_CLEAR;
    else {
      const found = TOOLS.find((t) => t.key === key);
      if (found) ui.setTool(found.id);
    }
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    get dragging() {
      return dragging;
    },
    get placed() {
      return launched;
    },
  };
}
