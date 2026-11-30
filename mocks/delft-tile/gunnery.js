// Gunnery drawn on the water: the firing sector of the loaded battery, balls on dotted ballistic arcs,
// cobalt-stipple smoke at the muzzles, white splashes and the fall-of-shot ring at the target.

import { wash, hash2 } from './theme.js';
import { compassVector } from './camera.js';
import { SHIP_CLASSES } from './ships.js';

/** The cannon arc: a pale wedge with a crisp outline from the firing side out to gun range. */
export function drawFiringSector(ctx, camera, scene, theme) {
  const aim = scene.aim, ship = scene.ships.find((s) => s.id === aim.shipId);
  if (!aim || !ship) return;
  const c = theme.color;
  const beam = ship.headingDeg + (aim.side === 'starboard' ? 90 : -90), half = aim.arcDeg / 2;
  const off = compassVector(beam), ox = ship.x + off.x * 5, oy = ship.y + off.y * 5;
  const at = (deg, r) => { const v = compassVector(deg); return camera.project(ox + v.x * r, oy + v.y * r, 0); };
  const wedge = (r0, r1) => {
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) { const p = at(beam - half + (aim.arcDeg * i) / 24, r1); if (!p) return false; i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
    for (let i = 24; i >= 0; i--) { const p = at(beam - half + (aim.arcDeg * i) / 24, r0); if (!p) return false; ctx.lineTo(p.x, p.y); }
    ctx.closePath();
    return true;
  };
  if (!wedge(6, aim.rangeM)) return;
  ctx.save();
  ctx.fillStyle = wash(c.glaze, 0.42); ctx.fill();
  ctx.fillStyle = wash(c.cobaltMid, 0.1); ctx.fill();
  ctx.clip();
  ctx.strokeStyle = wash(c.cobaltMid, 0.3); ctx.lineWidth = 9; ctx.stroke();           // the wash pooled along the edge
  ctx.strokeStyle = wash(c.cobaltDeep, 0.3); ctx.lineWidth = 0.6;
  for (let i = 1; i < 12; i++) {                                                       // hatching: lines of fire
    const a = at(beam - half + (aim.arcDeg * i) / 12, 14), b = at(beam - half + (aim.arcDeg * i) / 12, aim.rangeM);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.restore();
  ctx.setLineDash([3, 3]); ctx.strokeStyle = wash(c.cobaltDeep, 0.7); ctx.lineWidth = 0.8;
  for (const f of [1 / 3, 2 / 3]) {                                                    // range rings
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) { const p = at(beam - half + (aim.arcDeg * i) / 24, aim.rangeM * f); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  wedge(6, aim.rangeM);
  ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke();
  for (let i = 0; i <= 12; i++) {                                                      // ticks on the outer arc
    const a = at(beam - half + (aim.arcDeg * i) / 12, aim.rangeM), b = at(beam - half + (aim.arcDeg * i) / 12, aim.rangeM * 1.035);
    ctx.lineWidth = i % 6 ? 0.8 : 1.4;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }

  // fall of shot: a ring on the water where the broadside will land
  const ring = (r) => { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const p = camera.project(aim.fallX + Math.cos(i * 0.157) * r, aim.fallY + Math.sin(i * 0.157) * r, 0); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } };
  ctx.strokeStyle = c.accent; ctx.lineWidth = 1.6; ctx.setLineDash([5, 3]);
  ring(24); ctx.stroke();
  ctx.setLineDash([]); ctx.lineWidth = 1;
  ring(14); ctx.stroke();
}

/** Balls in the air on dotted arcs, their shadows on the sea, and the splashes of the misses. */
export function drawShotsInFlight(ctx, camera, scene, theme) {
  const c = theme.color, k = scene.shipScale;
  for (const shot of scene.shots) {
    const at = (s) => camera.project(shot.fromX + (shot.toX - shot.fromX) * s, shot.fromY + (shot.toY - shot.fromY) * s, 3.4 * k * (1 - s) + 2 * k * s + 4 * shot.apexM * s * (1 - s));
    for (let i = 1; i < 34; i++) {
      const s = i / 34, p = at(s);
      if (!p) continue;
      const flown = s <= shot.progress;
      ctx.beginPath(); ctx.arc(p.x, p.y, flown ? 1.5 : 1.05, 0, 7);
      ctx.fillStyle = flown ? c.accent : wash(c.accent, 0.72); ctx.fill();
    }
    const ball = at(shot.progress);
    const shade = camera.project(shot.fromX + (shot.toX - shot.fromX) * shot.progress, shot.fromY + (shot.toY - shot.fromY) * shot.progress, 0);
    if (!ball || !shade) continue;
    ctx.beginPath(); ctx.ellipse(shade.x, shade.y, 3.6, 1.5, 0, 0, 7); ctx.fillStyle = wash(c.cobaltDeep, 0.4); ctx.fill();
    const r = Math.max(2.6, 0.42 * k * ball.scale);
    ctx.beginPath(); ctx.arc(ball.x, ball.y, r + 1.4, 0, 7); ctx.fillStyle = c.glaze; ctx.fill();
    ctx.beginPath(); ctx.arc(ball.x, ball.y, r, 0, 7); ctx.fillStyle = c.cobaltDeep; ctx.fill();
    ctx.beginPath(); ctx.arc(ball.x - r * 0.3, ball.y - r * 0.3, r * 0.3, 0, 7); ctx.fillStyle = c.cobaltPale; ctx.fill();
  }
  for (const sp of scene.splashes) drawSplash(ctx, camera, sp, theme, k);
}

/** Powder smoke at the muzzles: white lobes with cobalt rims, wash below, stipple through it; and the flash. */
export function drawMuzzleSmoke(ctx, camera, scene, theme) {
  const c = theme.color, k = scene.shipScale, wind = compassVector(scene.wind.fromDeg + 180);
  scene.smoke.forEach((puff, n) => {
    const breathe = 0.5 + 0.5 * Math.sin(scene.t * 0.9 + n);
    const x = puff.x + wind.x * (puff.age + breathe * 0.2) * 7, y = puff.y + wind.y * (puff.age + breathe * 0.2) * 7;
    const p = camera.project(x, y, 3.2 * k);
    const muzzle = camera.project(puff.x, puff.y, 3.2 * k);
    if (!p || !muzzle) return;
    const r = (3.4 + 7.5 * puff.age + breathe * 0.5) * puff.size * p.scale;
    if (puff.age < 0.45) {                                     // the flash: the one warm note
      ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8 + n, rr = (i % 2 ? 0.42 : 1.15) * r * 0.75; i ? ctx.lineTo(muzzle.x + Math.cos(a) * rr, muzzle.y + Math.sin(a) * rr * 0.8) : ctx.moveTo(muzzle.x + Math.cos(a) * rr, muzzle.y + Math.sin(a) * rr * 0.8); }
      ctx.closePath(); ctx.fillStyle = c.accent; ctx.fill();
    }
    const lobes = [[0, 0, 1], [0.75, -0.3, 0.74], [-0.6, -0.42, 0.66], [0.3, -0.85, 0.6], [1.35, 0.08, 0.5], [-0.2, 0.5, 0.55]];
    ctx.strokeStyle = c.cobaltMid; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const [lx, ly, lr] of lobes) { ctx.moveTo(p.x + lx * r + lr * r, p.y + ly * r); ctx.arc(p.x + lx * r, p.y + ly * r, lr * r, 0, 7); }
    ctx.stroke();
    ctx.fillStyle = c.glaze; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = wash(c.cobaltPale, 0.75);
    ctx.beginPath(); ctx.ellipse(p.x + r * 0.5, p.y + r * 0.75, r * 1.7, r * 0.8, -0.2, 0, 7); ctx.fill();
    ctx.fillStyle = c.cobaltDeep;
    for (let i = 0; i < 46; i++) {                              // stipple
      const a = hash2(i, n + 11) * 7, d = Math.sqrt(hash2(i, n + 23)) * r * 1.5;
      ctx.fillRect(p.x + Math.cos(a) * d + r * 0.3, p.y + Math.sin(a) * d * 0.8 + r * 0.15, 1, 1);
    }
    ctx.restore();
    ctx.strokeStyle = wash(c.cobaltMid, 0.8); ctx.lineWidth = 0.7;
    for (const [lx, ly, lr] of lobes.slice(0, 3)) {             // a curl inside each big lobe
      ctx.beginPath(); ctx.arc(p.x + lx * r, p.y + ly * r, lr * r * 0.55, 3.6, 5.9); ctx.stroke();
    }
  });
}

/** Shot striking home: a kiln-orange star and flying splinters on the side of a struck ship. */
export function drawImpacts(ctx, camera, scene, theme) {
  const c = theme.color, k = scene.shipScale;
  const shooter = scene.ships.find((s) => s.id === scene.aim?.shipId);
  for (const ship of scene.ships) {
    if (!ship.struck || !shooter) continue;
    const cls = SHIP_CLASSES[ship.cls], f = compassVector(ship.headingDeg), r = compassVector(ship.headingDeg + 90);
    const side = (shooter.x - ship.x) * r.x + (shooter.y - ship.y) * r.y > 0 ? 1 : -1;
    for (let i = 0; i < ship.struck.hits; i++) {
      const along = (i - (ship.struck.hits - 1) / 2) * cls.len * 0.24 * k, out = side * cls.beam * 0.5 * k;
      const p = camera.project(ship.x + f.x * along + r.x * out, ship.y + f.y * along + r.y * out, (1.6 + (i % 2) * 1.4) * k);
      if (!p) continue;
      const rad = (2.6 - ship.struck.age * 2) * k * p.scale * (0.8 + 0.3 * hash2(i, 2));
      ctx.strokeStyle = c.manganese; ctx.lineWidth = 1; ctx.lineCap = 'round';
      for (let s = 0; s < 9; s++) {                             // splinters
        const a = hash2(s, i) * 6.28, d0 = rad * 0.9, d1 = rad * (1.5 + hash2(s, i + 5) * 1.3);
        ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * d0, p.y + Math.sin(a) * d0); ctx.lineTo(p.x + Math.cos(a) * d1, p.y + Math.sin(a) * d1 - 1); ctx.stroke();
      }
      ctx.beginPath();
      for (let s = 0; s < 14; s++) { const a = (s * Math.PI) / 7 + i, rr = (s % 2 ? 0.45 : 1.2) * rad; s ? ctx.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr) : ctx.moveTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fillStyle = c.accent; ctx.fill();
      ctx.strokeStyle = c.glaze; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, p.y, rad * 0.34, 0, 7); ctx.fillStyle = c.glaze; ctx.fill();
    }
  }
}

/** A miss: a white plume with a cobalt rim, droplets, and rings spreading on the water. */
function drawSplash(ctx, camera, sp, theme, k) {
  const c = theme.color, p = camera.project(sp.x, sp.y, 0);
  if (!p) return;
  const ring = (r, lw, alpha) => {
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) { const q = camera.project(sp.x + Math.cos(i * 0.2244) * r, sp.y + Math.sin(i * 0.2244) * r, 0); if (!q) return; i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }
    ctx.fillStyle = wash(c.glaze, alpha); ctx.fill();
    ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = lw; ctx.stroke();
  };
  ring((5 + 11 * sp.age) * k, 0.8, 0.5);
  ring((2.5 + 6 * sp.age) * k, 1, 0.85);
  const h = (11 - 7 * sp.age) * k * p.scale, w = (2.6 + 2.4 * sp.age) * k * p.scale;
  ctx.beginPath();
  ctx.moveTo(p.x - w, p.y);
  ctx.bezierCurveTo(p.x - w * 0.9, p.y - h * 0.5, p.x - w * 1.5, p.y - h * 0.85, p.x - w * 0.5, p.y - h * 0.8);
  ctx.bezierCurveTo(p.x - w * 0.4, p.y - h * 1.1, p.x + w * 0.3, p.y - h * 1.12, p.x + w * 0.35, p.y - h * 0.85);
  ctx.bezierCurveTo(p.x + w * 1.4, p.y - h * 0.9, p.x + w * 0.95, p.y - h * 0.45, p.x + w, p.y);
  ctx.closePath();
  ctx.fillStyle = c.glaze; ctx.fill();
  ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1.2; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = wash(c.cobaltMid, 0.8); ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(p.x - w * 0.2, p.y - h * 0.15); ctx.quadraticCurveTo(p.x - w * 0.35, p.y - h * 0.5, p.x - w * 0.1, p.y - h * 0.8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x + w * 0.4, p.y - h * 0.1); ctx.quadraticCurveTo(p.x + w * 0.5, p.y - h * 0.4, p.x + w * 0.3, p.y - h * 0.62); ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (hash2(i, 31) - 0.5) * 2.2, d = h * (0.95 + 0.45 * hash2(i, 47));
    ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * d * 0.7, p.y + Math.sin(a) * d, 1.2, 0, 7);
    ctx.fillStyle = c.glaze; ctx.fill(); ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 0.7; ctx.stroke();
  }
}
