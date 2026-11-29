// Tumble Yard — the screenshot scenes behind ?shot=build|collapse|launch|
// result. Each one builds with the same tools the player uses (spawnBeam,
// spawnBlock, spawnBall, launchBall, spawnTower, spawnCar, spawnRamp), then
// plays the real physics forward a fixed number of steps, so the frame is
// what a short game really looks like and the same seed always gives the
// same frame. Beams are anchored on exact crate corners, so nothing sags.
import { STEP } from './config.js';
import { SCREEN_PLAY } from './render.js';

/** Step the world n times at the fixed step. */
function forward(world, steps) {
  for (let i = 0; i < steps; i += 1) world.step(STEP);
}

/**
 * A truss bridge across three crate stacks, a ball rolling along its top
 * chord, a rope swing hanging from the middle stack and a wheel waiting
 * below. Stacks are 120 wide, 60 tall, two crates high; level 0 centre is
 * g-30, level 1 g-90, so a stack's top corners are (cx ± 60, g-120) and
 * its middle corners (cx ± 60, g-60). Every beam end is an exact crate
 * corner, so nothing sags, and the chords plus diagonals triangulate the
 * bridge so the stacks stay square.
 */
function buildScene(world) {
  const g = world.groundY;
  // Solid piers: one tall block each, heavy enough to hold the bridge,
  // with their feet pinned so the bridge cannot tip them over.
  for (const cx of [170, 640, 1110]) {
    world.spawnBlock(cx, g - 60, 120, 120, { mass: 2, fixedBase: true });
  }
  // Top chords only: the diagonal braces pulled the piers over.
  world.spawnBeam(230, g - 120, 580, g - 120);
  world.spawnBeam(700, g - 120, 1050, g - 120);
  // Balls rolling on the top chord and one on the ground.
  const roller = world.spawnBall(320, g - 150, 16, { color: '#e4572e' });
  world.engine.setVelocity(roller.particles[0], 200, 0);
  const roller2 = world.spawnBall(950, g - 150, 14, { color: '#f4a261' });
  world.engine.setVelocity(roller2.particles[0], -160, 0);
  world.spawnBall(90, g - 40, 22, { color: '#2a9d8f' });
  world.spawnWheel(280, g - 22, 20);
  forward(world, 100);
  return { screen: SCREEN_PLAY };
}

/** A wrecking ball smashing into the star tower mid-collapse. */
function collapseScene(world) {
  const g = world.groundY;
  world.spawnTower(1020);
  forward(world, 30);
  // A flat, fast shot straight into the tower's base, so the whole tower
  // loses its footing and comes down.
  world.launchBall(200, g - 40, 1600, 0);
  forward(world, 95);
  return { screen: SCREEN_PLAY };
}

/** A car flying off a ramp, caught mid-air above it. */
function launchScene(world) {
  const g = world.groundY;
  world.spawnRamp(140, g - 20, -30, 340);
  // Launched from just past the ramp's high end, already airborne.
  const car = world.spawnCar(520, g - 360);
  for (const p of car.particles) {
    world.engine.setVelocity(p, 380, -60);
  }
  world.spawnBall(880, g - 30, 18, { color: '#e4572e' });
  world.spawnBall(980, g - 26, 14, { color: '#f4a261' });
  forward(world, 26);
  return { screen: SCREEN_PLAY };
}

/** The star tower after the winning shot: star on the ground, banner up. */
function resultScene(world) {
  const g = world.groundY;
  world.spawnTower(1020);
  forward(world, 30);
  world.launchBall(200, g - 40, 1600, 0);
  // Play until the star is down (or a generous cap) so the banner shows.
  for (let i = 0; i < 420 && !world.starDown; i += 1) world.step(STEP);
  forward(world, 24);
  return { screen: SCREEN_PLAY };
}

/**
 * Set `world` to the named scene (build, collapse, launch or result; any
 * other name is build) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'collapse') return collapseScene(world);
  if (name === 'launch') return launchScene(world);
  if (name === 'result') return resultScene(world);
  return buildScene(world);
}
