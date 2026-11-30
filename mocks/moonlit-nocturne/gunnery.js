// gunnery.js — the cannon arc on the water: firing sector, tracer arcs, balls, muzzle fire, smoke, splashes.

import { rgba } from './theme.js';
import { hash } from './sea.js';
import { reflectLight } from './ships.js';

const RAD = Math.PI / 180;

// The firing sector of the loaded battery, drawn flat on the sea as an amber wedge with range arcs,
// and the fall-of-shot ring where the broadside will land.
export function drawFiringSector(ctx, camera, scene, theme) {
  const pal = theme.palette;
  const geo = sectorGeometry(scene);
  if (!geo) return;
  const { origin, beamDeg, aim } = geo;
  const edge = (deg, range) => camera.project(origin[0] + Math.sin(deg * RAD) * range, origin[1] + Math.cos(deg * RAD) * range, 0);
  const from = beamDeg - aim.arcDeg / 2;
  const to = beamDeg + aim.arcDeg / 2;
  const o = camera.project(origin[0], origin[1], 0);
  const far = edge(beamDeg, aim.rangeM);

  ctx.save();
  const arcPath = (range) => {
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const p = edge(from + ((to - from) * i) / 28, range);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
  };
  // the wedge
  const fill = ctx.createLinearGradient(o.x, o.y, far.x, far.y);
  fill.addColorStop(0, rgba(pal.amber, 0.34));
  fill.addColorStop(0.55, rgba(pal.amber, 0.2));
  fill.addColorStop(1, rgba(pal.amber, 0.1));
  ctx.fillStyle = fill;
  arcPath(aim.rangeM);
  ctx.lineTo(o.x, o.y);
  ctx.closePath();
  ctx.fill();
  // its two edges
  ctx.strokeStyle = rgba(pal.amber, 0.95);
  ctx.lineWidth = 1.2;
  for (const deg of [from, to]) {
    const p = edge(deg, aim.rangeM);
    ctx.beginPath();
    ctx.moveTo(o.x, o.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  // range arcs: dotted every third, a firm line at full range
  ctx.setLineDash([2, 3]);
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = rgba(pal.amber, 0.65);
  arcPath(aim.rangeM / 3);
  ctx.stroke();
  arcPath((aim.rangeM * 2) / 3);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = rgba(pal.amber, 0.95);
  arcPath(aim.rangeM);
  ctx.stroke();
  // the line of the beam
  ctx.setLineDash([1, 4]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = rgba(pal.ivory, 0.6);
  ctx.beginPath();
  ctx.moveTo(o.x, o.y);
  ctx.lineTo(far.x, far.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // fall of shot: a vermilion ring with quarter ticks, an amber dashed ring outside it
  const ring = (radius) => {
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const p = camera.project(aim.fallX + Math.sin(a) * radius, aim.fallY + Math.cos(a) * radius, 0);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
  };
  ctx.strokeStyle = pal.vermilion;
  ctx.lineWidth = 1.6;
  ring(15);
  ctx.stroke();
  ctx.strokeStyle = rgba(pal.amber, 0.8);
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ring(21);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = pal.vermilion;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    const a = i * 90 * RAD + 45 * RAD;
    const p0 = camera.project(aim.fallX + Math.sin(a) * 15, aim.fallY + Math.cos(a) * 15, 0);
    const p1 = camera.project(aim.fallX + Math.sin(a) * 24, aim.fallY + Math.cos(a) * 24, 0);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}

// Each ball on its dotted ballistic arc: a glowing vermilion tracer behind it, faint dots ahead,
// and the glow's reflection on the water beneath.
export function drawShotArcs(ctx, camera, scene, theme) {
  const pal = theme.palette;
  ctx.save();
  for (const shot of scene.shots) {
    const at = (k) => [
      shot.fromX + (shot.toX - shot.fromX) * k,
      shot.fromY + (shot.toY - shot.fromY) * k,
      2.6 * (1 - k) + 4 * shot.apexM * k * (1 - k),
    ];
    const n = 30;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const w = at(k);
      const p = camera.project(w[0], w[1], w[2]);
      const mirror = camera.project(w[0], w[1], -w[2]);
      if (k <= shot.progress) {
        const heat = 0.35 + 0.65 * (k / shot.progress);
        ctx.fillStyle = rgba(pal.vermilion, 0.3 * heat);
        ctx.fillRect(mirror.x - 2, mirror.y - 0.5, 4, 1);
        ctx.fillStyle = rgba(pal.vermilion, heat);
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.1, p.scale * 0.42) * (0.8 + 0.4 * heat), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = rgba(pal.ivory, 0.75);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const w = at(shot.progress);
    const ball = camera.project(w[0], w[1], w[2]);
    const mirror = camera.project(w[0], w[1], -w[2]);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const r = Math.max(7, ball.scale * 3.4);
    const glow = ctx.createRadialGradient(ball.x, ball.y, 0, ball.x, ball.y, r);
    glow.addColorStop(0, rgba(pal.amber, 0.9));
    glow.addColorStop(0.35, rgba(pal.vermilion, 0.6));
    glow.addColorStop(1, rgba(pal.vermilion, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(ball.x - r, ball.y - r, 2 * r, 2 * r);
    ctx.restore();
    ctx.fillStyle = pal.ivory;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, Math.max(1.7, ball.scale * 0.55), 0, Math.PI * 2);
    ctx.fill();
    reflectLight(ctx, mirror.x, mirror.y - 3, ball.scale * 1.3, scene.t, shot.progress * 9, pal.vermilion, 0.75);
  }
  ctx.restore();
}

// Muzzle flashes and powder smoke at the guns: the smoke is lit from inside by the fire.
export function drawMuzzleFire(ctx, camera, scene, theme) {
  const pal = theme.palette;
  const ship = scene.ships.find((s) => s.firing);
  const age = ship?.firing.age ?? 9;
  const heat = Math.max(0, 1 - age / 0.7);
  const from = scene.wind.fromDeg * RAD;
  const down = [-Math.sin(from), -Math.cos(from)];
  ctx.save();

  // smoke first: big soft rolls drifting down the wind
  for (let pi = 0; pi < scene.smoke.length; pi++) {
    const puff = scene.smoke[pi];
    for (let j = 0; j < 6; j++) {
      const drift = scene.wind.knots * 0.3 * puff.age + j * 0.9 + Math.sin(scene.t * 0.8 + j) * 0.3;
      const x = puff.x + down[0] * drift + (hash(pi, j) - 0.5) * 4;
      const y = puff.y + down[1] * drift + (hash(pi, j + 9) - 0.5) * 4;
      const z = 2.6 + j * 1.25 + puff.age * 4 + hash(pi, j + 20) * 1.5;
      const p = camera.project(x, y, z);
      const r = (3 + j * 0.55 + puff.age * 5) * puff.size * p.scale;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      const inner = heat * (1 - j / 7);
      g.addColorStop(0, rgba(inner > 0.25 ? pal.amber : pal.ivory, 0.5 + 0.35 * inner));
      g.addColorStop(0.35, rgba(inner > 0.25 ? pal.vermilion : pal.ivory, 0.3 + 0.2 * inner));
      g.addColorStop(0.7, rgba(pal.ivory, 0.16));
      g.addColorStop(1, rgba(pal.ivory, 0));
      ctx.fillStyle = g;
      ctx.fillRect(p.x - r, p.y - r, 2 * r, 2 * r);
    }
  }

  // the flashes themselves: a jet toward the target and a hot core
  if (heat > 0) {
    ctx.globalCompositeOperation = 'lighter';
    for (const shot of scene.shots) {
      const len = Math.hypot(shot.toX - shot.fromX, shot.toY - shot.fromY);
      const dir = [(shot.toX - shot.fromX) / len, (shot.toY - shot.fromY) / len];
      const a = camera.project(shot.fromX, shot.fromY, 2.6);
      const b = camera.project(shot.fromX + dir[0] * 9 * heat, shot.fromY + dir[1] * 9 * heat, 3.4);
      const r = 8.5 * a.scale * (0.6 + 0.4 * heat);
      const g = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, r);
      g.addColorStop(0, rgba(pal.ivory, 0.95 * heat));
      g.addColorStop(0.18, rgba(pal.amber, 0.85 * heat));
      g.addColorStop(0.5, rgba(pal.vermilion, 0.5 * heat));
      g.addColorStop(1, rgba(pal.vermilion, 0));
      ctx.fillStyle = g;
      ctx.fillRect(a.x - r, a.y - r, 2 * r, 2 * r);
      ctx.strokeStyle = rgba(pal.amber, 0.9 * heat);
      ctx.lineWidth = Math.max(1.5, a.scale * 0.8);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = rgba(pal.ivory, 0.9 * heat);
      ctx.lineWidth = Math.max(0.8, a.scale * 0.3);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo((a.x + b.x) / 2, (a.y + b.y) / 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// One silver splash where a ball has missed: a ring on the water and a plume standing over it.
export function drawSplash(ctx, camera, splash, theme) {
  const pal = theme.palette;
  const life = Math.min(1, splash.age / 1.1);
  const rise = Math.sin(Math.PI * (0.2 + 0.8 * life)) * 8.5;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba(pal.ivory, 0.85 * (1 - life * 0.5));
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const rr = 2 + 7 * life;
    const p = camera.project(splash.x + Math.sin(a) * rr, splash.y + Math.cos(a) * rr, 0);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const lean = (i - 4) * 0.42;
    const base = camera.project(splash.x, splash.y, 0);
    const top = camera.project(splash.x, splash.y, rise * (1 - 0.1 * Math.abs(i - 4)));
    const spread = lean * (1.6 + 3 * life) * base.scale;
    ctx.strokeStyle = rgba(pal.ivory, 0.95 - 0.08 * Math.abs(i - 4));
    ctx.lineWidth = Math.max(1, base.scale * 0.45 * (1 - 0.15 * Math.abs(i - 4)));
    ctx.beginPath();
    ctx.moveTo(base.x + spread * 0.3, base.y);
    ctx.quadraticCurveTo(base.x + spread * 0.7, (base.y + top.y) / 2, top.x + spread, top.y);
    ctx.stroke();
    ctx.fillStyle = rgba(pal.ivory, 0.9);
    ctx.fillRect(top.x + spread * 1.25 - 0.6, top.y - 2 - hash(i, 3) * 4, 1.3, 1.3);
  }
  ctx.restore();
}

// Round shot striking a hull: a burst of fire and flying splinters at each hit.
export function drawHits(ctx, camera, scene, ship, theme) {
  const pal = theme.palette;
  const heat = Math.max(0, 1 - ship.struck.age / 0.9);
  ctx.save();
  for (const hit of hitPoints(scene, ship)) {
    const p = camera.project(hit.x, hit.y, hit.z);
    const r = 6.5 * p.scale * (0.6 + 0.4 * heat);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, rgba(pal.ivory, 0.95 * heat));
    g.addColorStop(0.25, rgba(pal.amber, 0.9 * heat));
    g.addColorStop(0.6, rgba(pal.vermilion, 0.5 * heat));
    g.addColorStop(1, rgba(pal.vermilion, 0));
    ctx.fillStyle = g;
    ctx.fillRect(p.x - r, p.y - r, 2 * r, 2 * r);
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const a = hash(i, hit.x) * Math.PI * 2;
      const d0 = r * 0.35;
      const d1 = r * (0.6 + hash(i, hit.y) * 0.7);
      ctx.strokeStyle = i % 3 ? rgba(pal.amber, 0.95) : rgba(pal.ivory, 0.95);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(a) * d0, p.y + Math.sin(a) * d0 * 0.8);
      ctx.lineTo(p.x + Math.cos(a) * d1, p.y + Math.sin(a) * d1 * 0.8);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Where on the struck ship the balls are landing (world points), so hull and sails can catch the light.
export function hitPoints(scene, ship) {
  const player = scene.ships.find((s) => s.id === scene.playerId) ?? ship;
  const h = ship.headingDeg * RAD;
  const fwd = [Math.sin(h), Math.cos(h)];
  const stb = [Math.cos(h), -Math.sin(h)];
  const side = (player.x - ship.x) * stb[0] + (player.y - ship.y) * stb[1] > 0 ? 1 : -1;
  const hits = [];
  const n = ship.struck?.hits ?? 0;
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * 6.5 + (hash(i, 5) - 0.5) * 2;
    hits.push({ x: ship.x + fwd[0] * u + stb[0] * side * 3.6, y: ship.y + fwd[1] * u + stb[1] * side * 3.6, z: 1.6 + hash(i, 8) * 1.2 });
  }
  return hits;
}

export function impactLights(scene, ship) {
  const heat = Math.max(0, 1 - ship.struck.age / 0.9);
  return hitPoints(scene, ship).map((hit) => ({ ...hit, radiusM: 17, strength: 0.85 * heat }));
}

// A point on the sector's nearer edge where its tag can hang, and the sector's own numbers.
export function sectorTagAnchor(camera, scene) {
  const geo = sectorGeometry(scene);
  if (!geo) return null;
  const { origin, beamDeg, aim } = geo;
  const pts = [-1, 1].map((sgn) => {
    const deg = (beamDeg + (sgn * aim.arcDeg) / 2) * RAD;
    return camera.project(origin[0] + Math.sin(deg) * aim.rangeM * 0.62, origin[1] + Math.cos(deg) * aim.rangeM * 0.62, 0);
  });
  return pts[0].y > pts[1].y ? pts[0] : pts[1];
}

function sectorGeometry(scene) {
  const aim = scene.aim;
  const ship = scene.ships.find((s) => s.id === aim?.shipId);
  if (!ship) return null;
  const sgn = aim.side === 'starboard' ? 1 : -1;
  const h = ship.headingDeg * RAD;
  const stb = [Math.cos(h), -Math.sin(h)];
  return {
    aim,
    beamDeg: ship.headingDeg + sgn * 90,
    origin: [ship.x + stb[0] * sgn * 3.5, ship.y + stb[1] * sgn * 3.5],
  };
}
