// Gunnery drawn on the water and in the air: the firing sector of the loaded battery, balls on their
// ballistic arcs, powder smoke at the muzzles, splashes, and the hits. White for water and smoke,
// purple-red for fire.

import { thin } from './palette.js';
import { bearingVector } from './lookout-camera.js';
import { SHIP_CLASSES, shipPoint } from './ship-silhouettes.js';

const RAD = Math.PI / 180;

// The cannon arc: the sector the battery can reach, ruled on the sea, with the fall-of-shot ring.
// Drawn before the ships so hulls stand on top of it.
export function drawFiringSector(ctx, camera, scene, theme) {
  const aim = scene.aim;
  const ship = aim && scene.ships.find((s) => s.id === aim.shipId);
  if (!ship) return;
  const muzzle = batteryOrigin(ship, aim.side, camera);
  const beam = ship.headingDeg + (aim.side === 'starboard' ? 90 : -90);
  const at = (deg, r) => camera.project(muzzle.x + Math.sin(deg * RAD) * r, muzzle.y + Math.cos(deg * RAD) * r, 0);
  const lo = beam - aim.arcDeg / 2, hi = beam + aim.arcDeg / 2;
  const arc = (r, step = 2) => { const pts = []; for (let d = lo; d <= hi + 0.01; d += step) pts.push(at(d, r)); return pts; };

  const edge = [at(lo, 8), ...arc(aim.rangeM), at(hi, 8)];
  if (edge.some((p) => !p)) return;
  const trace = () => { ctx.beginPath(); edge.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); };
  trace();
  ctx.fillStyle = thin(theme.color.white, 0.2);
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = theme.color.glaze;
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.strokeStyle = theme.color.white;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // range rings and the line of the beam, dashed in white
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.1;
  for (const f of [1 / 3, 2 / 3]) run(ctx, arc(aim.rangeM * f, 3));
  run(ctx, [at(beam, 14), at(beam, aim.rangeM)]);
  ctx.setLineDash([]);
  // degree ticks along the outer arc
  for (let d = lo; d <= hi + 0.01; d += 6) run(ctx, [at(d, aim.rangeM), at(d, aim.rangeM + 7)]);

  // fall of shot: where the broadside will land
  const ring = (r, step = 12) => { const pts = []; for (let d = 0; d <= 360; d += step) pts.push(camera.project(aim.fallX + Math.sin(d * RAD) * r, aim.fallY + Math.cos(d * RAD) * r, 0)); return pts; };
  ctx.strokeStyle = theme.color.glaze;
  ctx.lineWidth = 3;
  run(ctx, ring(40));
  ctx.strokeStyle = aim.onTarget ? theme.color.purple : theme.color.white;
  ctx.lineWidth = 1.8;
  run(ctx, ring(40));
  ctx.strokeStyle = theme.color.white;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 3]);
  run(ctx, ring(27));
  ctx.setLineDash([]);
  for (const d of [0, 90, 180, 270]) {
    run(ctx, [camera.project(aim.fallX + Math.sin(d * RAD) * 40, aim.fallY + Math.cos(d * RAD) * 40, 0),
      camera.project(aim.fallX + Math.sin(d * RAD) * 52, aim.fallY + Math.cos(d * RAD) * 52, 0)]);
  }
}

// Balls in flight on dotted arcs, splashes, muzzle fire and smoke, and hits on the struck ship.
// Drawn after the ships.
export function drawShotAndSmoke(ctx, camera, scene, theme) {
  for (const s of scene.splashes) drawSplash(ctx, camera, s, theme);
  for (const ship of scene.ships) if (ship.struck) drawHits(ctx, camera, ship, scene, theme);
  for (const shot of scene.shots) drawShot(ctx, camera, shot, theme);
  const aim = scene.aim;
  const firer = aim && scene.ships.find((s) => s.id === aim.shipId);
  if (firer && firer.firing) drawMuzzleFire(ctx, camera, scene, firer, theme);
  const drift = bearingVector(scene.wind.fromDeg + 180);
  scene.smoke.forEach((puff, i) => drawSmoke(ctx, camera, puff, drift, theme, i, scene.t));
}

// Where a tag for the arc should point: the middle of the sector's far edge.
export function sectorAnchor(camera, scene) {
  const aim = scene.aim;
  const ship = scene.ships.find((s) => s.id === aim.shipId);
  const muzzle = batteryOrigin(ship, aim.side, camera);
  const d = (ship.headingDeg + (aim.side === 'starboard' ? 90 : -90) + aim.arcDeg / 2) * RAD;
  return camera.project(muzzle.x + Math.sin(d) * aim.rangeM * 0.62, muzzle.y + Math.cos(d) * aim.rangeM * 0.62, 0);
}

function batteryOrigin(ship, side, camera) {
  const cls = SHIP_CLASSES[ship.cls] || SHIP_CLASSES.sloop;
  const w = shipPoint(ship, camera, 0, (side === 'starboard' ? 1 : -1) * cls.beam * 0.5, 0);
  return { x: w[0], y: w[1] };
}

function drawShot(ctx, camera, shot, theme) {
  const k = camera.shipScale;
  const z0 = 2.6 * k;
  const at = (p) => camera.project(shot.fromX + (shot.toX - shot.fromX) * p, shot.fromY + (shot.toY - shot.fromY) * p,
    z0 * (1 - p) + 4 * shot.apexM * p * (1 - p));
  // the dotted arc: firm where the ball has flown, lighter where it will fall
  for (const pass of [0, 1]) {
    for (let p = 0.03; p < 1; p += 0.034) {
      const q = at(p);
      if (!q) continue;
      const flown = p <= shot.progress;
      const r = flown ? 1.5 : 1.05;
      ctx.fillStyle = pass ? theme.color.white : thin(theme.color.glaze, flown ? 0.9 : 0.55);
      ctx.beginPath();
      ctx.arc(q.x, q.y, r + (pass ? 0 : 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const ball = at(shot.progress);
  const shade = camera.project(shot.fromX + (shot.toX - shot.fromX) * shot.progress, shot.fromY + (shot.toY - shot.fromY) * shot.progress, 0);
  if (!ball || !shade) return;
  ctx.fillStyle = thin(theme.color.glaze, 0.4);
  ctx.beginPath();
  ctx.ellipse(shade.x, shade.y, 4.2, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
  const r = Math.max(3, ball.scale * 2.1);
  ctx.fillStyle = theme.color.white;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, r + 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = theme.color.glaze;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawMuzzleFire(ctx, camera, scene, ship, theme) {
  const out = bearingVector(ship.headingDeg + (ship.firing.side === 'starboard' ? 90 : -90));
  const z = 2.6 * camera.shipScale;
  for (const shot of scene.shots) {
    const a = camera.project(shot.fromX, shot.fromY, z);
    const b = camera.project(shot.fromX + out.x * 30, shot.fromY + out.y * 30, z + 2);
    if (!a || !b) continue;
    const nx = -(b.y - a.y), ny = b.x - a.x;
    const n = Math.hypot(nx, ny) || 1;
    const w = 4.2;
    ctx.fillStyle = theme.color.purple;
    ctx.beginPath();
    ctx.moveTo(a.x + (nx / n) * w, a.y + (ny / n) * w);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(a.x - (nx / n) * w, a.y - (ny / n) * w);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = theme.color.white;
    ctx.beginPath();
    ctx.moveTo(a.x + (nx / n) * 1.6, a.y + (ny / n) * 1.6);
    ctx.lineTo(a.x + (b.x - a.x) * 0.55, a.y + (b.y - a.y) * 0.55);
    ctx.lineTo(a.x - (nx / n) * 1.6, a.y - (ny / n) * 1.6);
    ctx.closePath();
    ctx.fill();
  }
}

// Powder smoke: a knot of white rounds inside one black outline, stippled like a painted cloud.
function drawSmoke(ctx, camera, puff, drift, theme, seed, t) {
  const k = camera.shipScale;
  const slide = 10 + puff.age * 26;
  const cx = puff.x + drift.x * slide, cy = puff.y + drift.y * slide;
  const rounds = [];
  for (let i = 0; i < 6; i++) {
    const a = noise(seed, i) * Math.PI * 2 + t * 0.15;
    const spread = (3 + puff.age * 9) * puff.size * (0.5 + noise(i, seed + 4));
    const p = camera.project(cx + Math.cos(a) * spread + drift.x * i * 2.4, cy + Math.sin(a) * spread + drift.y * i * 2.4,
      (2.2 + i * 0.7 + puff.age * 4) * k * 0.9);
    if (!p) continue;
    rounds.push({ x: p.x, y: p.y, r: p.scale * (5.2 + puff.age * 6 + noise(seed + 9, i) * 3.2) * puff.size });
  }
  ctx.fillStyle = theme.color.glaze;
  for (const c of rounds) { ctx.beginPath(); ctx.arc(c.x, c.y, c.r + 1.2, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = theme.color.white;
  for (const c of rounds) { ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = thin(theme.color.glaze, 0.55);
  rounds.forEach((c, i) => {
    for (let j = 0; j < 5; j++) {
      const a = noise(i + seed, j) * Math.PI * 2, d = c.r * (0.25 + 0.5 * noise(j, i + seed));
      ctx.beginPath();
      ctx.arc(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.strokeStyle = thin(theme.color.glaze, 0.7);
  ctx.lineWidth = 0.7;
  rounds.forEach((c, i) => {
    if (i % 2) return;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r * 0.55, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  });
}

function drawSplash(ctx, camera, splash, theme) {
  const base = camera.project(splash.x, splash.y, 0);
  if (!base) return;
  const s = base.scale;
  const life = Math.max(0.2, 1 - splash.age * 0.7);
  const ring = [];
  const r = 9 + splash.age * 20;
  for (let d = 0; d <= 360; d += 15) ring.push(camera.project(splash.x + Math.sin(d * RAD) * r, splash.y + Math.cos(d * RAD) * r, 0));
  ctx.strokeStyle = theme.color.white;
  ctx.lineWidth = 1.4;
  run(ctx, ring);
  // the column of water: white, with a fine black edge so it stands off the clay
  const jets = [[0, 30], [-5, 20], [5, 22], [-10, 11], [10, 12]];
  for (const [dx, h] of jets) {
    const top = camera.project(splash.x + camera.aside.x * dx * 0.6, splash.y + camera.aside.y * dx * 0.6, h * life * camera.shipScale * 0.42);
    const foot = camera.project(splash.x + camera.aside.x * dx * 0.3, splash.y + camera.aside.y * dx * 0.3, 0);
    if (!top || !foot) continue;
    const w = Math.max(1.6, s * 2.2);
    for (const [colour, grow] of [[theme.color.glaze, 1], [theme.color.white, 0]]) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(foot.x - w - grow, foot.y);
      ctx.quadraticCurveTo(top.x - w * 0.4 - grow, (top.y + foot.y) / 2, top.x, top.y - grow * 1.4);
      ctx.quadraticCurveTo(top.x + w * 0.4 + grow, (top.y + foot.y) / 2, foot.x + w + grow, foot.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = theme.color.white;
    ctx.beginPath();
    ctx.arc(top.x + dx * 0.25, top.y - 3.4, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Round shot striking home: purple-red bursts on the side that faces the guns, splinters flying.
function drawHits(ctx, camera, ship, scene, theme) {
  const cls = SHIP_CLASSES[ship.cls] || SHIP_CLASSES.sloop;
  const firer = scene.ships.find((s) => s.id === scene.aim.shipId) || ship;
  const h = ship.headingDeg * RAD;
  const side = (firer.x - ship.x) * Math.cos(h) - (firer.y - ship.y) * Math.sin(h) >= 0 ? 1 : -1;
  const places = [-0.3, 0.0, 0.27, -0.14, 0.38].slice(0, ship.struck.hits);
  places.forEach((f, i) => {
    const w = shipPoint(ship, camera, cls.length * f, side * cls.beam * 0.46, 1.6 + (i % 2) * 0.9);
    const p = camera.project(w[0], w[1], w[2]);
    if (!p) return;
    const r = Math.max(5, p.scale * camera.shipScale * (1.5 + (i % 2) * 0.4));
    ctx.fillStyle = theme.color.white;
    star(ctx, p.x, p.y, r * 1.5, r * 0.75, 9, i);
    ctx.fillStyle = theme.color.purple;
    star(ctx, p.x, p.y, r * 1.2, r * 0.5, 9, i + 0.4);
    ctx.fillStyle = theme.color.white;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    // splinters
    ctx.strokeStyle = theme.color.glaze;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let j = 0; j < 6; j++) {
      const a = -Math.PI * (0.12 + 0.76 * noise(i, j)), d0 = r * (1.5 + noise(j, i)), d1 = d0 + 2.5 + noise(i + j, 3) * 3.5;
      ctx.moveTo(p.x + Math.cos(a) * d0, p.y + Math.sin(a) * d0);
      ctx.lineTo(p.x + Math.cos(a + 0.2) * d1, p.y + Math.sin(a + 0.2) * d1);
    }
    ctx.stroke();
  });
}

function star(ctx, x, y, outer, inner, points, turn) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + turn;
    const r = i % 2 ? inner : outer;
    if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

function run(ctx, pts) {
  ctx.beginPath();
  let down = false;
  for (const p of pts) {
    if (!p) { down = false; continue; }
    if (down) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
    down = true;
  }
  ctx.stroke();
}

function noise(a, b) {
  const v = Math.sin(a * 91.7 + b * 47.3 + 1.3) * 15731.743;
  return v - Math.floor(v);
}
