// Tumble Yard — physics sandbox. Shared constants: the field, the physics
// step and the toolbar. One file so the numbers the engine, the world and
// the renderer agree on live in exactly one place.
export const STEP = 1 / 60;
export const GRAVITY = 980;
export const DAMPING = 0.999;
export const SUBSTEPS = 6;
export const SOLVE_ITERATIONS = 4;

// The toolbar's tools, in the order the bar shows them. Keys 1-9 select.
export const TOOLS = [
  { id: 'beam', label: 'Beam', key: '1', hint: 'Drag to place a wooden beam (snaps to joints)' },
  { id: 'block', label: 'Block', key: '2', hint: 'Drag to place a crate' },
  { id: 'ball', label: 'Ball', key: '3', hint: 'Click to drop a ball, drag for a bigger one' },
  { id: 'wheel', label: 'Wheel', key: '4', hint: 'Click to place a rolling wheel' },
  { id: 'rope', label: 'Rope', key: '5', hint: 'Drag to string a rope between two points' },
  { id: 'launch', label: 'Launch', key: '6', hint: 'Drag back and release to slingshot a wrecking ball' },
  { id: 'erase', label: 'Eraser', key: '7', hint: 'Click a part to remove it' },
];

export const BEST_KEY = 'tumble-yard-best';
export const STAR_BONUS = 500;
export const BREAK_POINTS = 10;

// The slingshot: how far back a full-power pull is, and how fast a ball
// leaves per pixel of pull (input.js) and per power fraction (render.js
// draws the same pull as the aim preview, so the two agree).
export const SLINGSHOT_MAX_PULL = 220;
export const LAUNCH_SPEED = 3.2;
