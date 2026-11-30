// Gunnery drawn on the sea: the firing sector of the loaded battery as a pale wedge on the water,
// balls on dotted ballistic arcs, muzzle smoke torn downwind, splashes, and the fall-of-shot ring.

import { traceOnSea, compassVector, hash } from './camera.js';
import { rgba, mix } from './theme.js';

// The cannon arc: a pale sulphur wedge lying on the water with a crisp edge, range arcs and bearing ticks.
export function drawFiringSector(ctx, camera, scene, theme) {
  const aim = scene.aim, c = theme.color;
  const ship = scene.ships.find((s) => s.id === aim.shipId);
  if (!aim || !ship) return null;
  const centre = ship.headingDeg + (aim.side === 'starboard' ? 90 : -90);
  const at = (bearing, r) => { const v = compassVector(bearing); return [ship.x + v[0] * r, ship.y + v[1] * r]; };
  const arc = (r, from = -0.5, to = 0.5) => {
    const pts = [];
    for (let i = 0; i <= 28; i++) pts.push(at(centre + aim.arcDeg * (from + (to - from) * i / 28), r));
    return pts;
  };
  const wedge = [[ship.x, ship.y], ...arc(aim.rangeM)];

  ctx.save();
  ctx.beginPath();
  traceOnSea(ctx, camera, wedge);
  ctx.closePath();
  ctx.fillStyle = rgba(c.sulphurPale, 0.2);
  ctx.fill();
  // a brighter outer band, so the reach of the guns reads at a glance
  ctx.beginPath();
  traceOnSea(ctx, camera, [...arc(aim.rangeM), ...arc(aim.rangeM * 0.84).reverse()]);
  ctx.closePath();
  ctx.fillStyle = rgba(c.sulphurPale, 0.2);
  ctx.fill();

  ctx.beginPath();
  traceOnSea(ctx, camera, wedge);
  ctx.closePath();
  ctx.strokeStyle = c.sulphurPale;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.beginPath();
  traceOnSea(ctx, camera, arc(aim.rangeM / 3));
  traceOnSea(ctx, camera, arc(aim.rangeM * 2 / 3));
  traceOnSea(ctx, camera, [at(centre, aim.rangeM * 0.12), at(centre, aim.rangeM)]);
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = rgba(c.sulphurPale, 0.7);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  for (let d = -aim.arcDeg / 2; d <= aim.arcDeg / 2 + 0.01; d += aim.arcDeg / 12) traceOnSea(ctx, camera, [at(centre + d, aim.rangeM), at(centre + d, aim.rangeM * 1.035)]);
  ctx.strokeStyle = c.sulphurPale;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  const lip = camera.project(...at(centre - aim.arcDeg * 0.5, aim.rangeM * 0.62), 0);
  const edge = camera.project(...at(centre + aim.arcDeg * 0.5, aim.rangeM * 0.55), 0);
  return { upper: lip, lower: edge };
}

// Round shot in flight: a dotted bone-white arc from muzzle to fall of shot, the ball and its shadow.
export function drawShots(ctx, camera, scene, theme) {
  const c = theme.color, k = scene.shipScale ?? 1;
  for (const shot of scene.shots) {
    const at = (s) => [shot.fromX + (shot.toX - shot.fromX) * s, shot.fromY + (shot.toY - shot.fromY) * s, 3.2 * k * (1 - s) + 4 * shot.apexM * s * (1 - s) + 2 * s];
    for (let i = 1; i < 30; i++) {
      const s = i / 30, w = at(s), p = camera.project(w[0], w[1], w[2]);
      if (!p) continue;
      const flown = s <= shot.progress;
      ctx.fillStyle = rgba(c.bone, flown ? 1 : 0.55);
      ctx.beginPath();
      ctx.arc(p.x, p.y, flown ? 1.25 : 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
    const w = at(shot.progress), ball = camera.project(w[0], w[1], w[2]), shade = camera.project(w[0], w[1], 0);
    if (!ball) continue;
    if (shade) {
      ctx.fillStyle = rgba(c.ink, 0.5);
      ctx.beginPath();
      ctx.ellipse(shade.x, shade.y, 4, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = c.ink;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c.bone;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = c.sulphurPale;
    ctx.beginPath();
    ctx.arc(ball.x - 1, ball.y - 1, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Where the broadside is falling: a brass ring on the water round the target, with quartering ticks.
export function drawFallOfShot(ctx, camera, scene, theme) {
  const aim = scene.aim, c = theme.color;
  if (!aim) return;
  const R = 30;
  const ring = (r, from = 0, to = 360) => { const pts = []; for (let b = from; b <= to; b += 8) { const v = compassVector(b); pts.push([aim.fallX + v[0] * r, aim.fallY + v[1] * r]); } return pts; };
  ctx.save();
  ctx.strokeStyle = aim.onTarget ? c.sulphur : c.bone;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let q = 0; q < 4; q++) traceOnSea(ctx, camera, ring(R, q * 90 + 14, q * 90 + 76));
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let q = 0; q < 4; q++) { const v = compassVector(q * 90 + camera.lookDeg); traceOnSea(ctx, camera, [[aim.fallX + v[0] * R * 0.82, aim.fallY + v[1] * R * 0.82], [aim.fallX + v[0] * R * 1.3, aim.fallY + v[1] * R * 1.3]]); }
  ctx.stroke();
  ctx.restore();
}

// Muzzle smoke: flat bone-white billows with a shaded underside, torn downwind,
// lit sulphur and rust from inside while the gun is still speaking.
export function drawSmoke(ctx, camera, puff, scene, theme) {
  const c = theme.color, k = scene.shipScale ?? 1;
  const windTo = compassVector(scene.wind.fromDeg + 180);
  const drift = puff.age * scene.wind.knots * 1.5;
  const grow = (3.2 + 15 * puff.age) * puff.size * Math.sqrt(k);
  const seed = Math.floor(puff.x * 7 + puff.y * 13);
  const blobs = [];
  for (let i = 0; i < 9; i++) {
    const along = drift * (0.15 + 1.25 * hash(i, seed)) + grow * 0.6 * hash(i, seed + 1);
    const across = (hash(i, seed + 2) - 0.5) * grow * 1.1;
    const up = 3 * k + grow * (0.2 + 0.9 * hash(i, seed + 3)) + along * 0.12;
    const p = camera.project(puff.x + windTo[0] * along - windTo[1] * across, puff.y + windTo[1] * along + windTo[0] * across, up);
    if (p) blobs.push({ p, r: grow * (0.42 + 0.5 * hash(i, seed + 4)) * p.scale * (1 - 0.3 * along / (drift * 1.4 + 1)) });
  }
  const muzzle = camera.project(puff.x, puff.y, 3.4 * k);
  ctx.fillStyle = mix(c.boneShade, c.slate, 0.25);
  for (const b of blobs) { ctx.beginPath(); ctx.arc(b.p.x + b.r * 0.16, b.p.y + b.r * 0.22, b.r, 0, Math.PI * 2); ctx.fill(); }
  const hot = muzzle ? Math.max(0, 1 - puff.age / 0.6) : 0;
  if (hot > 0) {              // the glow inside the smoke: rust, then sulphur
    const r = grow * 0.62 * muzzle.scale;
    ctx.fillStyle = c.rust;
    ctx.beginPath(); ctx.arc(muzzle.x, muzzle.y - r * 0.3, r * (0.8 + 0.4 * hot), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.sulphur;
    ctx.beginPath(); ctx.arc(muzzle.x, muzzle.y - r * 0.3, r * (0.45 + 0.35 * hot), 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = c.bone;
  for (const b of blobs) {
    if (hot > 0 && Math.hypot(b.p.x - muzzle.x, b.p.y - muzzle.y) < b.r * 0.9) continue;     // leave the glow showing through
    ctx.beginPath(); ctx.arc(b.p.x - b.r * 0.1, b.p.y - b.r * 0.14, b.r * 0.86, 0, Math.PI * 2); ctx.fill();
  }
  if (hot > 0) {              // the tongue of flame at the muzzle itself
    const out = puff.dirDeg == null ? windTo : compassVector(puff.dirDeg);
    const tip = camera.project(puff.x + out[0] * 9 * hot * Math.sqrt(k), puff.y + out[1] * 9 * hot * Math.sqrt(k), 3.6 * k);
    if (tip) {
      const nx = -(tip.y - muzzle.y), ny = tip.x - muzzle.x, n = Math.hypot(nx, ny) || 1, w = 2.2 + 1.6 * hot;
      ctx.fillStyle = c.sulphurPale;
      ctx.beginPath();
      ctx.moveTo(muzzle.x + nx / n * w, muzzle.y + ny / n * w);
      ctx.lineTo(tip.x, tip.y);
      ctx.lineTo(muzzle.x - nx / n * w, muzzle.y - ny / n * w);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// A ball that missed: a white plume standing out of a ring of foam.
export function drawSplash(ctx, camera, splash, scene, theme) {
  const c = theme.color, k = scene.shipScale ?? 1;
  const base = camera.project(splash.x, splash.y, 0);
  if (!base) return;
  const rise = Math.sin(Math.min(1, splash.age / 0.9) * Math.PI) * 0.6 + 0.4;
  const tall = 11 * k * rise * base.scale, wide = (3 + 7 * splash.age) * k * base.scale;
  ctx.strokeStyle = c.bone;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, wide * 1.5, wide * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = c.bone;
  const seed = Math.floor(splash.x + splash.y * 3);
  for (let i = 0; i < 7; i++) {
    const lean = (i - 3) / 3, h = tall * (1 - 0.45 * Math.abs(lean)) * (0.8 + 0.4 * hash(i, seed));
    ctx.beginPath();
    ctx.moveTo(base.x + lean * wide * 0.5 - wide * 0.17, base.y);
    ctx.quadraticCurveTo(base.x + lean * wide * 0.8, base.y - h * 0.6, base.x + lean * wide * 1.25, base.y - h);
    ctx.quadraticCurveTo(base.x + lean * wide * 0.95, base.y - h * 0.5, base.x + lean * wide * 0.5 + wide * 0.17, base.y);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 12; i++) {
    const a = hash(i, seed + 2) * Math.PI, d = wide * (0.8 + 1.4 * hash(i, seed + 3));
    ctx.fillRect(base.x + Math.cos(a) * d, base.y - Math.sin(a) * tall * (0.5 + 0.7 * hash(i, seed + 4)), 1.4, 1.4);
  }
}
