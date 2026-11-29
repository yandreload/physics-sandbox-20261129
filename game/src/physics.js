// Tumble Yard — the physics engine: verlet particles joined by distance
// constraints. Beams and crates are built from particles and constraints, so
// a structure holds together until its joints are stressed past their
// breaking strain, then it snaps and tumbles. Balls and wheels are single
// particles with a radius; they collide with the ground, the walls, each
// other and the beams. No library, plain arrays, fixed substeps.
import { DAMPING, GRAVITY, SOLVE_ITERATIONS, STEP, SUBSTEPS } from './config.js';

export function createEngine(width, height) {
  const engine = {
    width,
    height,
    groundY: height - 84,
    particles: [],
    constraints: [],
    onBreak: null,
    onHardHit: null,

    addParticle(x, y, options = {}) {
      const p = {
        x, y, px: x, py: y,
        invMass: options.fixed ? 0 : 1 / (options.mass ?? 1),
        r: options.radius ?? 3,
        fixed: Boolean(options.fixed),
      };
      this.particles.push(p);
      return p;
    },

    addConstraint(a, b, options = {}) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const c = {
        a, b,
        rest: options.rest ?? Math.hypot(dx, dy),
        stiff: options.stiffness ?? 1,
        breakAt: options.breakAt ?? 0,
        solid: options.solid !== false,
        thickness: options.thickness ?? 5,
        broken: false,
      };
      this.constraints.push(c);
      return c;
    },

    removeConstraint(c) {
      c.broken = true;
    },

    // Give a particle a velocity in px/s. One integrate step advances a
    // particle by its per-substep displacement, so the previous position
    // sits one substep (STEP / SUBSTEPS) behind, not one whole step.
    setVelocity(p, vx, vy) {
      const h = STEP / SUBSTEPS;
      p.px = p.x - vx * h;
      p.py = p.y - vy * h;
    },

    step(dt) {
      const h = dt / SUBSTEPS;
      for (let s = 0; s < SUBSTEPS; s += 1) {
        this.integrate(h);
        for (let i = 0; i < SOLVE_ITERATIONS; i += 1) this.solveConstraints();
        this.collide();
      }
      this.checkBreaks();
    },

    integrate(h) {
      const accel = GRAVITY * h * h;
      for (const p of this.particles) {
        if (p.fixed || p.invMass === 0) continue;
        const vx = (p.x - p.px) * DAMPING;
        const vy = (p.y - p.py) * DAMPING;
        p.px = p.x;
        p.py = p.y;
        p.x += vx;
        p.y += vy + accel;
      }
    },

    solveConstraints() {
      for (const c of this.constraints) {
        if (c.broken) continue;
        const { a, b } = c;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d === 0) continue;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        const diff = ((d - c.rest) / d) * c.stiff;
        const fa = (a.invMass / w) * diff;
        const fb = (b.invMass / w) * diff;
        a.x += dx * fa;
        a.y += dy * fa;
        b.x -= dx * fb;
        b.y -= dy * fb;
      }
    },

    collide() {
      const { width, groundY } = this;
      // Ground and walls, with a little friction on the ground.
      for (const p of this.particles) {
        if (p.fixed) continue;
        if (p.y + p.r > groundY) {
          p.y = groundY - p.r;
          // Rolling friction, applied once per substep: 0.999^6 ≈ 0.994 a
          // step, so a ball keeps most of its roll across the yard and
          // still arrives at the tower with its speed.
          const vx = (p.x - p.px) * 0.999;
          p.px = p.x - vx;
          if (Math.abs(p.y - p.py) > 1.5 && this.onHardHit) this.onHardHit(p.x, p.y, Math.abs(p.y - p.py) * 360);
        }
        if (p.x - p.r < 0) p.x = p.r;
        if (p.x + p.r > width) p.x = width - p.r;
        if (p.y - p.r < 0) p.y = p.r;
      }
      // Ball against ball (particles with a real radius).
      const big = this.particles.filter((p) => p.r > 6 && !p.fixed);
      for (let i = 0; i < big.length; i += 1) {
        for (let j = i + 1; j < big.length; j += 1) {
          const a = big[i];
          const b = big[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const min = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2);
          const w = a.invMass + b.invMass;
          const push = (min - d) / d;
          const fa = (a.invMass / w) * push;
          const fb = (b.invMass / w) * push;
          a.x -= dx * fa;
          a.y -= dy * fa;
          b.x += dx * fb;
          b.y += dy * fb;
        }
      }
      // Any particle against a beam/crate edge: each solid constraint is a
      // capsule. This is what lets crates rest on each other (a crate's
      // corner particle sits on the crate below's top edge) and what lets a
      // ball shove a structure. The push is shared by the particle and the
      // edge's two ends, weighted by inverse mass, so a wrecking ball really
      // knocks a structure over instead of bouncing off it. A particle that
      // is the edge's own end is exactly on it, so its own edges skip it.
      for (const c of this.constraints) {
        if (c.broken || !c.solid) continue;
        const thick = c.thickness;
        for (const p of this.particles) {
          if (p.fixed) continue;
          const ax = c.a.x;
          const ay = c.a.y;
          const bx = c.b.x;
          const by = c.b.y;
          const abx = bx - ax;
          const aby = by - ay;
          const len2 = abx * abx + aby * aby;
          if (len2 === 0) continue;
          let t = ((p.x - ax) * abx + (p.y - ay) * aby) / len2;
          t = Math.max(0, Math.min(1, t));
          const cx = ax + abx * t;
          const cy = ay + aby * t;
          const dx = p.x - cx;
          const dy = p.y - cy;
          const min = p.r + thick;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2);
          const overlap = min - d;
          const nx = dx / d;
          const ny = dy / d;
          // A fast, heavy particle smashing into a breakable edge snaps it:
          // the wrecking ball breaks through a crate's wall instead of
          // bouncing off it. Resting and rolling contacts are far below
          // the impact threshold, so bridges do not break under their own
          // balls. Breaking spends some of the ball's energy: its speed
          // along the edge's normal drops by about a third, so one ball
          // breaks a few joints, not the whole tower.
          if (p.r > 6 && c.breakAt > 0 && !(c.a.fixed && c.b.fixed)) {
            const hvx = (p.x - p.px) * 360;
            const hvy = (p.y - p.py) * 360;
            const evx = ((c.a.x - c.a.px + c.b.x - c.b.px) / 2) * 360;
            const evy = ((c.a.y - c.a.py + c.b.y - c.b.py) / 2) * 360;
            // Approach speed: the normal points from the edge to the
            // particle, so a particle moving into the edge has a negative
            // velocity along it; the approach speed is its negation.
            const approach = -((hvx - evx) * nx + (hvy - evy) * ny);
            if (approach > 420) {
              c.broken = true;
              if (this.onBreak) this.onBreak(cx, cy);
              const nvx = hvx + approach * nx * 0.35;
              const nvy = hvy + approach * ny * 0.35;
              p.px = p.x - nvx / 360;
              p.py = p.y - nvy / 360;
            }
          }
          const w = p.invMass + c.a.invMass + c.b.invMass;
          if (w === 0) continue;
          p.x += nx * overlap * (p.invMass / w);
          p.y += ny * overlap * (p.invMass / w);
          const pushA = overlap * (c.a.invMass / w) * (1 - t);
          const pushB = overlap * (c.b.invMass / w) * t;
          c.a.x -= nx * pushA;
          c.a.y -= ny * pushA;
          c.b.x -= nx * pushB;
          c.b.y -= ny * pushB;
          // Grip: a small joint particle (a crate corner, a beam end) in
          // contact with an edge loses a quarter of its sideways velocity
          // each substep, so stacked crates hold still instead of slowly
          // sliding off each other. Balls and wheels keep their roll.
          if (p.r <= 6) {
            const vdx = p.x - p.px;
            const vdy = p.y - p.py;
            const vn = vdx * nx + vdy * ny;
            const vtx = vdx - vn * nx;
            const vty = vdy - vn * ny;
            p.px = p.x - (vn * nx + vtx * 0.75);
            p.py = p.y - (vn * ny + vty * 0.75);
          }
        }
      }
    },

    checkBreaks() {
      for (const c of this.constraints) {
        if (c.broken || c.breakAt <= 0) continue;
        const dx = c.b.x - c.a.x;
        const dy = c.b.y - c.a.y;
        const d = Math.hypot(dx, dy);
        const strain = Math.abs(d - c.rest) / c.rest;
        if (strain > c.breakAt) {
          c.broken = true;
          if (this.onBreak) this.onBreak((c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2);
        }
      }
    },
  };
  return engine;
}
