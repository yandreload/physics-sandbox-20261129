// Tumble Yard — the renderer: paints the world on a full-window canvas.
// Sky, hills and grass are drawn fresh each frame (no image assets, so the
// game stays a handful of static files), then every part, the dust, the
// placement ghost and the slingshot aim. Screens: title, play, paused.
import { LAUNCH_SPEED, SLINGSHOT_MAX_PULL } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize(width, height) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawSky(width, height, groundY) {
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#7ec8f7');
    sky.addColorStop(0.7, '#cdeffd');
    sky.addColorStop(1, '#eef9ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, groundY + 2);
    // Sun.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(width - 110, 84, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
    ctx.beginPath();
    ctx.arc(width - 110, 84, 56, 0, Math.PI * 2);
    ctx.fill();
    // Clouds.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    for (const [cx, cy, s] of [[180, 90, 1], [520, 60, 0.7], [880, 130, 0.85], [1180, 70, 0.6]]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 52 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34 * s, cy + 6 * s, 36 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills.
    ctx.fillStyle = '#a8d8a0';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.quadraticCurveTo(220, groundY - 90, 480, groundY);
    ctx.quadraticCurveTo(700, groundY - 120, 940, groundY);
    ctx.quadraticCurveTo(1120, groundY - 60, width, groundY);
    ctx.closePath();
    ctx.fill();
    // Ground: grass on top, dirt below.
    ctx.fillStyle = '#79c94f';
    ctx.fillRect(0, groundY, width, 14);
    ctx.fillStyle = '#8a6d3b';
    ctx.fillRect(0, groundY + 14, width, height - groundY - 14);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let x = 20; x < width; x += 64) {
      ctx.fillRect(x, groundY + 34, 26, 8);
      ctx.fillRect(x + 30, groundY + 58, 18, 7);
    }
    // Faint build grid above the ground.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 40; x < width; x += 40) {
      ctx.moveTo(x, 60);
      ctx.lineTo(x, groundY);
    }
    for (let y = 100; y < groundY; y += 40) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }

  function drawBeam(a, b, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    // Joint bolts.
    ctx.fillStyle = '#5d3a1a';
    for (const p of [a, b]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBlock(part) {
    const [tl, tr, br, bl] = part.particles;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fillStyle = part.color;
    ctx.fill();
    ctx.strokeStyle = '#8a5a24';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Crate cross-brace.
    ctx.strokeStyle = 'rgba(138, 90, 36, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(br.x, br.y);
    ctx.moveTo(tr.x, tr.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.stroke();
  }

  function drawBall(part) {
    const p = part.particles[0];
    const r = part.radius ?? p.r;
    const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, part.color);
    g.addColorStop(1, '#1d1d1d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawWheel(p, r) {
    ctx.fillStyle = '#22242e';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9ccd6';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#22242e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 3; i += 1) {
      const a = (i * Math.PI * 2) / 3 + p.x * 0.01;
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * r * 0.9, p.y + Math.sin(a) * r * 0.9);
    }
    ctx.stroke();
  }

  function drawRope(part) {
    ctx.strokeStyle = part.color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const pts = part.particles;
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }

  function drawStar(part) {
    const p = part.particles[0];
    const r = part.radius ?? 15;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(p.x * 0.02) * 0.2);
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawCar(part) {
    const [a, b, c] = part.particles;
    drawBeam(a, b, part.color);
    drawBeam(b, c, part.color);
    drawBeam(c, a, part.color);
    drawWheel(part.particles[3], part.wheelRadius);
    drawWheel(part.particles[4], part.wheelRadius);
  }

  function drawPart(part) {
    switch (part.kind) {
      case 'beam':
      case 'ramp':
        drawBeam(part.particles[0], part.particles[1], part.color);
        break;
      case 'block':
        drawBlock(part);
        break;
      case 'ball':
        drawBall(part);
        break;
      case 'wheel':
        drawWheel(part.particles[0], part.radius);
        break;
      case 'rope':
        drawRope(part);
        break;
      case 'star':
        drawStar(part);
        break;
      case 'car':
        drawCar(part);
        break;
      default:
        break;
    }
  }

  function drawGhost(ghost) {
    if (!ghost) return;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([8, 6]);
    if (ghost.kind === 'beam') {
      drawBeam(ghost.from, ghost.to, '#ffffff');
    } else if (ghost.kind === 'block') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(ghost.x - ghost.w / 2, ghost.y - ghost.h / 2, ghost.w, ghost.h);
    } else if (ghost.kind === 'ball') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, ghost.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (ghost.kind === 'wheel') {
      drawWheel({ x: ghost.x, y: ghost.y }, ghost.r);
    } else if (ghost.kind === 'rope') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ghost.from.x, ghost.from.y);
      ctx.lineTo(ghost.to.x, ghost.to.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawAim(aim) {
    if (!aim) return;
    const dx = aim.from.x - aim.to.x;
    const dy = aim.from.y - aim.to.y;
    const power = Math.min(1, Math.hypot(dx, dy) / SLINGSHOT_MAX_PULL);
    // Elastic bands.
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(aim.from.x - 14, aim.from.y + 30);
    ctx.lineTo(aim.to.x, aim.to.y);
    ctx.moveTo(aim.from.x + 14, aim.from.y + 30);
    ctx.lineTo(aim.to.x, aim.to.y);
    ctx.stroke();
    // Predicted flight dots, using the same launch speed as input.js.
    ctx.fillStyle = `rgba(228, 87, 46, ${0.35 + power * 0.6})`;
    let vx = dx * LAUNCH_SPEED;
    let vy = dy * LAUNCH_SPEED;
    let x = aim.from.x;
    let y = aim.from.y;
    for (let i = 0; i < 14; i += 1) {
      x += vx / 12;
      y += vy / 12;
      vy += (980 / 144) * 2;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Power label.
    ctx.fillStyle = '#1d3557';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`POWER ${Math.round(power * 100)}%`, aim.from.x + 24, aim.from.y - 14);
  }

  function drawBanner(world, width) {
    if (!world.banner || world.time > world.bannerUntil) return;
    ctx.save();
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const text = world.banner;
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(29, 53, 87, 0.88)';
    const bx = width / 2 - tw / 2 - 24;
    ctx.beginPath();
    ctx.roundRect(bx, 92, tw + 48, 56, 12);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(text, width / 2, 130);
    ctx.restore();
  }

  function drawTitle(width, height) {
    ctx.fillStyle = 'rgba(13, 27, 62, 0.55)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('TUMBLE YARD', width / 2, height / 2 - 90);
    ctx.font = '28px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('Build it. Break it. Launch it.', width / 2, height / 2 - 44);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#e8f4ff';
    ctx.fillText('A physics sandbox — beams, crates, balls, wheels and ropes,', width / 2, height / 2 + 6);
    ctx.fillText('then knock the gold star off the tower with the slingshot.', width / 2, height / 2 + 34);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Click anywhere or press Space to play', width / 2, height / 2 + 92);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#cfe6ff';
    ctx.fillText('Keys 1–7 pick a tool · Space pause · Q quake · T star tower · C clear', width / 2, height / 2 + 126);
    ctx.textAlign = 'left';
  }

  function drawPaused(width, height) {
    ctx.fillStyle = 'rgba(13, 27, 62, 0.45)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', width / 2, height / 2);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Space or click Resume to keep playing', width / 2, height / 2 + 36);
    ctx.textAlign = 'left';
  }

  function draw(world, screen, ui, width, height) {
    ctx.clearRect(0, 0, width, height);
    drawSky(width, height, world.groundY);
    for (const part of world.parts) drawPart(part);
    for (const d of world.dust) {
      ctx.globalAlpha = Math.max(0, d.life * 1.4);
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawGhost(ui.ghost);
    drawAim(ui.aim);
    drawBanner(world, width);
    if (screen === SCREEN_TITLE) drawTitle(width, height);
    else if (screen === SCREEN_PAUSED) drawPaused(width, height);
  }

  return { resize, draw };
}
