// Tumble Yard — the world: what the player builds with. Parts are built
// from engine particles and constraints, so a beam, a crate, a wheel or a
// rope is one object in the parts list with a kind, a colour and the
// particles and constraints that make it. The world also runs the Star
// Tower challenge (knock the gold star off the tower), keeps the score and
// spawns the dust that flies when a joint snaps.
import { BREAK_POINTS, STAR_BONUS } from './config.js';
import { createEngine } from './physics.js';

const BEAM_BREAK = 0.1;
const CRATE_BREAK = 0.2;
const ROPE_BREAK = 0.45;

export function createWorld(random, width, height) {
  const engine = createEngine(width, height);
  const world = {
    engine,
    random,
    width,
    height,
    parts: [],
    dust: [],
    score: 0,
    broken: 0,
    star: null,
    starDown: false,
    banner: '',
    bannerUntil: 0,
    time: 0,
    launched: 0,

    get groundY() {
      return engine.groundY;
    },

    resize(width, height) {
      const oldGround = engine.groundY;
      this.width = width;
      this.height = height;
      engine.width = width;
      engine.height = height;
      engine.groundY = height - 84;
      const dy = engine.groundY - oldGround;
      for (const p of engine.particles) {
        p.y += dy;
        p.py += dy;
      }
    },

    reset() {
      engine.particles.length = 0;
      engine.constraints.length = 0;
      this.parts.length = 0;
      this.dust.length = 0;
      this.score = 0;
      this.broken = 0;
      this.star = null;
      this.starDown = false;
      this.banner = '';
      this.bannerUntil = 0;
      this.launched = 0;
    },

    addPart(kind, particles, constraints, extra = {}) {
      const part = { kind, particles, constraints, ...extra };
      this.parts.push(part);
      return part;
    },

    removePart(part) {
      for (const c of part.constraints) c.broken = true;
      for (const p of part.particles) p.dead = true;
      this.parts.splice(this.parts.indexOf(part), 1);
      engine.particles = engine.particles.filter((p) => !p.dead);
      engine.constraints = engine.constraints.filter((c) => !c.broken);
    },

    nearestParticle(x, y, maxDist) {
      let best = null;
      let bestD = maxDist;
      for (const p of engine.particles) {
        if (p.fixed) continue;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      return best;
    },

    nearestPart(x, y, maxDist) {
      let best = null;
      let bestD = maxDist;
      for (const part of this.parts) {
        for (const p of part.particles) {
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < bestD) {
            bestD = d;
            best = part;
          }
        }
      }
      return best;
    },

    spawnBeam(x1, y1, x2, y2) {
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 24) return null;
      const a = this.nearestParticle(x1, y1, 24) ?? engine.addParticle(x1, y1, { mass: 0.6 });
      const b = this.nearestParticle(x2, y2, 24) ?? engine.addParticle(x2, y2, { mass: 0.6 });
      if (a === b) return null;
      const c = engine.addConstraint(a, b, { breakAt: BEAM_BREAK, thickness: 6 });
      return this.addPart('beam', [a, b], [c], { color: '#b07a3f', length: len });
    },

    spawnBlock(cx, cy, w, h, options = {}) {
      if (w < 20 || h < 20) return null;
      const hw = w / 2;
      const hh = h / 2;
      const m = options.mass ?? 1.4;
      // fixedBase pins the bottom corners to the ground, so a pier set in
      // concrete cannot tip when a ball rolls across the beams on top.
      const tl = engine.addParticle(cx - hw, cy - hh, { mass: m });
      const tr = engine.addParticle(cx + hw, cy - hh, { mass: m });
      const br = engine.addParticle(cx + hw, cy + hh, { mass: m, fixed: options.fixedBase });
      const bl = engine.addParticle(cx - hw, cy + hh, { mass: m, fixed: options.fixedBase });
      const edges = [
        [tl, tr], [tr, br], [br, bl], [bl, tl],
        [tl, br], [tr, bl],
      ];
      // Crate edges are thin (thickness 1): the drawn quad's boundary IS the
      // edge line, so a crate stacked on another rests its corners on the
      // edge below with no overlap at spawn and no ejection. Beams keep a
      // real thickness (6) because they are drawn 11 px wide.
      const constraints = edges.map(([a, b]) => engine.addConstraint(a, b, { breakAt: CRATE_BREAK, thickness: 1 }));
      return this.addPart('block', [tl, tr, br, bl], constraints, { color: '#e0a458', w, h });
    },

    spawnBall(x, y, r, options = {}) {
      const p = engine.addParticle(x, y, { mass: options.heavy ? 4 : 0.6 + r / 14, radius: r });
      return this.addPart('ball', [p], [], {
        color: options.color ?? '#e4572e',
        heavy: Boolean(options.heavy),
        radius: r,
      });
    },

    spawnWheel(x, y, r = 20) {
      const p = engine.addParticle(x, y, { mass: 1.6, radius: r });
      return this.addPart('wheel', [p], [], { color: '#2b2d42', radius: r });
    },

    spawnRope(x1, y1, x2, y2) {
      const len = Math.hypot(x2 - x1, y2 - y1);
      const segments = Math.max(2, Math.min(14, Math.round(len / 26)));
      const points = [];
      for (let i = 0; i <= segments; i += 1) {
        const t = i / segments;
        const x = x1 + (x2 - x1) * t;
        const y = y1 + (y2 - y1) * t;
        points.push(this.nearestParticle(x, y, 16) ?? engine.addParticle(x, y, { mass: 0.4 }));
      }
      const constraints = [];
      for (let i = 0; i < points.length - 1; i += 1) {
        constraints.push(engine.addConstraint(points[i], points[i + 1], {
          stiffness: 0.9, breakAt: ROPE_BREAK, thickness: 2, solid: false,
        }));
      }
      return this.addPart('rope', points, constraints, { color: '#8a6d3b' });
    },

    spawnStar(x, y) {
      const p = engine.addParticle(x, y, { mass: 0.8, radius: 15 });
      const part = this.addPart('star', [p], [], { color: '#ffd23f', radius: 15 });
      this.star = part;
      return part;
    },

    spawnRamp(x, y, angleDeg = -28, length = 260) {
      const a = Math.PI * angleDeg / 180;
      const x2 = x + Math.cos(a) * length;
      const y2 = y + Math.sin(a) * length;
      const p1 = engine.addParticle(x, y, { fixed: true });
      const p2 = engine.addParticle(x2, y2, { fixed: true });
      const c = engine.addConstraint(p1, p2, { stiffness: 1, thickness: 7 });
      return this.addPart('ramp', [p1, p2], [c], { color: '#6c757d' });
    },

    spawnCar(x, y) {
      const chassisA = engine.addParticle(x - 46, y - 26, { mass: 1.2 });
      const chassisB = engine.addParticle(x + 46, y - 26, { mass: 1.2 });
      const chassisC = engine.addParticle(x + 20, y - 52, { mass: 1 });
      const wheelA = engine.addParticle(x - 30, y, { mass: 1.6, radius: 18 });
      const wheelB = engine.addParticle(x + 30, y, { mass: 1.6, radius: 18 });
      const constraints = [
        engine.addConstraint(chassisA, chassisB, { breakAt: BEAM_BREAK, thickness: 6 }),
        engine.addConstraint(chassisB, chassisC, { breakAt: BEAM_BREAK, thickness: 6 }),
        engine.addConstraint(chassisC, chassisA, { breakAt: BEAM_BREAK, thickness: 6 }),
        engine.addConstraint(chassisA, wheelA, { stiffness: 0.9, thickness: 3 }),
        engine.addConstraint(chassisB, wheelB, { stiffness: 0.9, thickness: 3 }),
      ];
      const car = this.addPart('car', [chassisA, chassisB, chassisC, wheelA, wheelB], constraints, { color: '#2a9d8f', wheelRadius: 18 });
      return car;
    },

    // The Star Tower challenge: a pyramid of crates, widest at the bottom,
    // with a gold star balanced on the very top crate. Knock the star to
    // the ground to win. Crates sit flat on each other, so the tower stands
    // on its own until something hits it.
    spawnTower(cx) {
      const g = engine.groundY;
      const widths = [124, 108, 92, 76];
      for (let level = 0; level < widths.length; level += 1) {
        // Centres 64 apart for 62-tall crates: a 2 px slit, so a crate's
        // bottom corners start just above the edge below, never inside it.
        const y = g - 31 - level * 64;
        this.spawnBlock(cx, y, widths[level], 62);
      }
      const topEdge = g - 31 - (widths.length - 1) * 64 - 31;
      // Rest the star a hair above the top crate (radius 15 + edge 5 = 20):
      // it settles 1px onto the crate instead of starting overlapped.
      this.spawnStar(cx, topEdge - 21);
      this.banner = 'STAR TOWER — knock the star down!';
      this.bannerUntil = this.time + 3;
    },

    launchBall(x, y, vx, vy) {
      const part = this.spawnBall(x, y, 20, { color: '#343a40', heavy: true });
      engine.setVelocity(part.particles[0], vx, vy);
      this.launched += 1;
      return part;
    },

    quake(strength = 260) {
      for (const p of engine.particles) {
        if (p.fixed) continue;
        const vx = (p.x - p.px) * 360 + random.range(-strength, strength);
        const vy = (p.y - p.py) * 360 + random.range(-strength * 0.6, strength * 0.2);
        engine.setVelocity(p, vx, vy);
      }
    },

    eraseAt(x, y) {
      const part = this.nearestPart(x, y, 30);
      if (part) {
        if (part.kind === 'star') this.star = null;
        this.removePart(part);
        return true;
      }
      return false;
    },

    clear() {
      this.reset();
    },

    step(dt) {
      this.time += dt;
      engine.step(dt);
      // A broken joint scores and puffs dust where it snapped.
      let brokenNow = 0;
      for (const c of engine.constraints) {
        if (c.broken && !c.counted) {
          c.counted = true;
          brokenNow += 1;
        }
      }
      if (brokenNow > 0) {
        this.broken += brokenNow;
        this.score += brokenNow * BREAK_POINTS;
      }
      // The star touching the ground wins the challenge.
      if (this.star && !this.starDown) {
        const p = this.star.particles[0];
        if (p.y + p.r >= engine.groundY - 1) {
          this.starDown = true;
          this.score += STAR_BONUS;
          this.banner = `STAR DOWN! +${STAR_BONUS} — nice shot!`;
          this.bannerUntil = this.time + 4;
        }
      }
      // Dust fades.
      for (const d of this.dust) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 300 * dt;
        d.life -= dt;
      }
      this.dust = this.dust.filter((d) => d.life > 0);
    },
  };

  engine.onBreak = (x, y) => {
    for (let i = 0; i < 10; i += 1) {
      world.dust.push({
        x, y,
        vx: random.range(-90, 90),
        vy: random.range(-120, 20),
        life: random.range(0.4, 0.9),
        color: random.pick(['#b07a3f', '#e0a458', '#8a6d3b']),
      });
    }
  };
  engine.onHardHit = (x, y, speed) => {
    if (speed > 180) {
      world.dust.push({
        x, y: y + 4, vx: random.range(-40, 40), vy: random.range(-50, -10),
        life: 0.35, color: '#d9c9a3',
      });
    }
  };
  return world;
}
