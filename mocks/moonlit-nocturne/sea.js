// sea.js — the night itself: sky and moon, the moonlit sea with its glitter path, the chart drawn on
// the water in fine luminous lines, land on the horizon, and the pale wakes.

import { rgba, font } from './theme.js';
import { SHIP_CLASSES } from './ships.js';

const RAD = Math.PI / 180;

// The sea's own look: dark water, one broad pool of moonlight, and the moon's road of broken silver
// strokes widening toward the viewer.
export function drawSea(ctx, camera, scene, theme) {
  const pal = theme.palette;
  const { w, h } = camera.view;
  const hy = camera.horizonY;
  const moon = moonOnScreen(camera, scene);
  const t = scene.t;

  const base = ctx.createLinearGradient(0, hy, 0, h);
  base.addColorStop(0, pal.litHigh);
  base.addColorStop(0.16, pal.lit);
  base.addColorStop(0.55, pal.indigo);
  base.addColorStop(1, pal.night);
  ctx.fillStyle = base;
  ctx.fillRect(0, hy, w, h - hy);

  // shadowed sea either side of the moon, so the lit water stands clear of it
  const shade = ctx.createLinearGradient(moon.x - 520, 0, moon.x + 520, 0);
  shade.addColorStop(0, rgba(pal.void, 0.92));
  shade.addColorStop(0.3, rgba(pal.ink, 0.5));
  shade.addColorStop(0.5, rgba(pal.ink, 0));
  shade.addColorStop(0.7, rgba(pal.ink, 0.5));
  shade.addColorStop(1, rgba(pal.void, 0.92));
  ctx.fillStyle = shade;
  ctx.fillRect(0, hy, w, h - hy);

  // the pool of moonlight under the moon
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, hy, w, h - hy);
  ctx.clip();
  ctx.translate(moon.x, hy);
  ctx.scale(1, 0.8);
  const pool = ctx.createRadialGradient(0, 0, 10, 0, 0, 460);
  pool.addColorStop(0, rgba(pal.litHigh, 1));
  pool.addColorStop(0.35, rgba(pal.litHigh, 0.7));
  pool.addColorStop(0.7, rgba(pal.lit, 0.35));
  pool.addColorStop(1, rgba(pal.lit, 0));
  ctx.fillStyle = pool;
  ctx.fillRect(-w, 0, 2 * w, h * 2);
  ctx.restore();

  drawSwell(ctx, camera, scene, pal, moon);

  // the moon's road: first a soft body of light, then the broken strokes that make it glitter
  ctx.save();
  for (const [spread, alpha] of [[0.62, 0.1], [0.42, 0.12], [0.24, 0.14]]) {
    ctx.fillStyle = rgba(pal.ivory, alpha);
    ctx.beginPath();
    ctx.moveTo(moon.x - 34 * spread * 2, hy);
    ctx.lineTo(moon.x + 34 * spread * 2, hy);
    ctx.lineTo(moon.x + 34 * spread * 2 + (h - hy) * spread, h);
    ctx.lineTo(moon.x - 34 * spread * 2 - (h - hy) * spread, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.lineCap = 'round';
  let row = 0;
  for (let y = hy + 1.2; y < h + 6; row++) {
    const d = y - hy;
    const gapY = 1.9 + d * 0.03;
    const halfWidth = 20 + d * 0.5;
    const count = 5 + Math.floor(halfWidth / 5.5);
    for (let i = 0; i < count; i++) {
      const shimmer = Math.floor(t * 2.5 + hash(row, i) * 7);
      const r1 = hash(row * 7 + i, shimmer);
      const r2 = hash(row * 13 + i, shimmer + 3);
      const r3 = hash(row + i * 31, 5);
      const offset = ((r1 + r2 + r3) / 1.5 - 1) * halfWidth * 1.15;
      const edge = Math.min(1, Math.abs(offset) / halfWidth);
      const len = Math.min(34, (3 + r3 * 8) * (0.7 + d / 70)) * (1 - 0.4 * edge);
      const alpha = (1 - 0.7 * edge) * (0.62 + 0.38 * Math.exp(-d / 170));
      const yy = y + (r2 - 0.5) * gapY * 1.6;
      ctx.strokeStyle = rgba(pal.ivory, alpha);
      ctx.lineWidth = (1 + d / 105) * (0.55 + 0.6 * r1) * (1 - 0.3 * edge);
      ctx.beginPath();
      ctx.moveTo(moon.x + offset - len / 2, yy);
      ctx.lineTo(moon.x + offset + len / 2, yy);
      ctx.stroke();
    }
    y += gapY;
  }
  // stray glints out in the pool
  for (let i = 0; i < 150; i++) {
    const shimmer = Math.floor(t * 2 + hash(i, 1) * 5);
    const d = Math.pow(hash(i, 2 + shimmer), 1.6) * (h - hy);
    const spread = (hash(i, 3) - 0.5) * 2;
    const x = moon.x + spread * (70 + d * 1.5);
    const len = 2 + d / 28;
    ctx.strokeStyle = rgba(pal.ivory, 0.3 * (1 - Math.abs(spread) * 0.6));
    ctx.lineWidth = 0.8 + d / 260;
    ctx.beginPath();
    ctx.moveTo(x - len, hy + 2 + d);
    ctx.lineTo(x + len, hy + 2 + d);
    ctx.stroke();
  }
  ctx.restore();

  // the horizon: a bright seam under the moon, dying away to either side
  const seam = ctx.createLinearGradient(moon.x - 330, 0, moon.x + 330, 0);
  seam.addColorStop(0, rgba(pal.ivory, 0));
  seam.addColorStop(0.5, rgba(pal.ivory, 0.75));
  seam.addColorStop(1, rgba(pal.ivory, 0));
  ctx.fillStyle = seam;
  ctx.fillRect(moon.x - 330, hy - 0.5, 660, 1);
}

// Sky: deep indigo, a few stars, the huge low moon and thin cloud bars drawn across her.
export function drawSky(ctx, camera, scene, theme) {
  const pal = theme.palette;
  const { w } = camera.view;
  const hy = camera.horizonY;
  const moon = moonOnScreen(camera, scene);

  const sky = ctx.createLinearGradient(0, 0, 0, hy);
  sky.addColorStop(0, pal.ink);
  sky.addColorStop(0.55, pal.night);
  sky.addColorStop(1, pal.lit);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, hy + 1);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, hy);
  ctx.clip();

  for (let i = 0; i < 70; i++) {
    const star = camera.skyPoint(camera.lookDeg - 60 + hash(i, 11) * 120, 1.5 + hash(i, 12) * 14);
    const nearMoon = Math.hypot(star.x - moon.x, star.y - moon.y) / (moon.r * 3.2);
    if (nearMoon < 1) continue;
    const twinkle = 0.45 + 0.4 * hash(i, 13) + 0.15 * Math.sin(scene.t * 2 + i);
    ctx.fillStyle = rgba(pal.ivory, twinkle);
    const size = hash(i, 14) > 0.85 ? 1.6 : 1;
    ctx.fillRect(Math.round(star.x), Math.round(star.y), size, size);
  }

  const halo = ctx.createRadialGradient(moon.x, moon.y, moon.r * 0.9, moon.x, moon.y, moon.r * 4.2);
  halo.addColorStop(0, rgba(pal.ivory, 0.34));
  halo.addColorStop(0.25, rgba(pal.ivory, 0.13));
  halo.addColorStop(1, rgba(pal.ivory, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(moon.x - moon.r * 4.2, moon.y - moon.r * 4.2, moon.r * 8.4, moon.r * 8.4);

  ctx.fillStyle = pal.ivory;
  ctx.beginPath();
  ctx.arc(moon.x, moon.y, moon.r, 0, Math.PI * 2);
  ctx.fill();
  // her seas, barely there
  ctx.save();
  ctx.clip();
  ctx.fillStyle = rgba(pal.lit, 0.11);
  for (const [dx, dy, rr] of [[-0.35, -0.3, 0.3], [0.2, -0.45, 0.22], [0.42, 0.05, 0.26], [-0.1, 0.2, 0.2], [-0.5, 0.25, 0.16]]) {
    ctx.beginPath();
    ctx.arc(moon.x + dx * moon.r, moon.y + dy * moon.r, rr * moon.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // cloud bars: black lenses with an ivory upper edge, lying across the moon's upper half
  const bars = [[-2.6, 5.1, 9.5, 0.34], [3.4, 6.6, 8, 0.3], [-9, 2.3, 7, 0.3], [9.5, 3.4, 10, 0.36], [-15, 6.2, 9, 0.4], [17, 8.5, 12, 0.5], [1, 10.5, 14, 0.4]];
  for (const [dBearing, alt, spanDeg, thickDeg] of bars) {
    const c = camera.skyPoint(scene.moon.bearingDeg + dBearing, alt);
    if (!c.visible) continue;
    const half = camera.pixelsForAngle(spanDeg) / 2;
    const thick = Math.max(1.6, camera.pixelsForAngle(thickDeg));
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, half, thick, 0, 0, Math.PI * 2);
    ctx.fill();
    const lit = Math.max(0, 1 - Math.abs(c.x - moon.x) / (moon.r * 5));
    ctx.strokeStyle = rgba(pal.ivory, 0.25 + 0.6 * lit);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, half, thick, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  }
  ctx.restore();
}

// Where the moon stands on screen this frame.
export function moonOnScreen(camera, scene) {
  const p = camera.skyPoint(scene.moon.bearingDeg, scene.moon.altDeg);
  return { x: p.x, y: p.y, r: camera.pixelsForAngle(scene.moon.radiusDeg), visible: p.visible };
}

// The chart, read by lantern, lying on the water: graticule with degree labels, rhumb lines and a
// compass rose, soundings, the dashed course, the reef, the sea's name.
export function drawChartMarks(ctx, camera, scene, theme) {
  const pal = theme.palette;
  const { w, h } = camera.view;
  const hy = camera.horizonY;
  const grat = scene.chart.graticule;
  const step = grat.stepM;
  const reachM = 900;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, hy + 1, w, h - hy);
  ctx.clip();
  ctx.lineCap = 'butt';

  // which stretch of sea is in view
  const corners = [camera.unproject(0, h), camera.unproject(w, h), camera.unproject(0, hy + 14), camera.unproject(w, hy + 14)];
  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  const x0 = Math.floor(Math.min(...xs) / step) * step;
  const x1 = Math.ceil(Math.max(...xs) / step) * step;
  const y0 = Math.floor(Math.min(...ys) / step) * step;
  const y1 = Math.ceil(Math.max(...ys) / step) * step;

  const strokeWorldLine = (ax, ay, bx, by, alpha, width, major) => {
    const n = 26;
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const k = Math.pow(i / n, 1.6);
      const p = camera.project(ax + (bx - ax) * k, ay + (by - ay) * k, 0);
      if (prev && prev.visible && p.visible) {
        const fade = Math.max(0, 1 - p.depth / (major ? reachM : reachM * 0.45));
        if (fade > 0.02) {
          ctx.strokeStyle = rgba(pal.ivory, alpha * fade);
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
      }
      prev = p;
    }
  };

  const nearY = Math.max(...ys);
  const farY = Math.min(...ys);
  const camSideY = Math.abs(nearY - camera.pos[1]) < Math.abs(farY - camera.pos[1]) ? nearY : farY;
  const awayY = camSideY === nearY ? farY : nearY;
  for (let x = x0; x <= x1; x += step) {
    const major = Math.round(x / step) % 2 === 0;
    strokeWorldLine(x, camSideY, x, awayY, major ? 0.3 : 0.13, major ? 0.9 : 0.6, major);
  }
  const camSideX = Math.abs(x0 - camera.pos[0]) < Math.abs(x1 - camera.pos[0]) ? x0 : x1;
  const midX = camera.pos[0];
  for (let y = y0; y <= y1; y += step) {
    const major = Math.round(y / step) % 2 === 0;
    strokeWorldLine(midX, y, x0, y, major ? 0.3 : 0.13, major ? 0.9 : 0.6, major);
    strokeWorldLine(midX, y, x1, y, major ? 0.3 : 0.13, major ? 0.9 : 0.6, major);
  }
  void camSideX;

  // rhumb lines from the rose, then the rose itself
  const rose = scene.chart.rose;
  for (let i = 0; i < 16; i++) {
    const b = i * 22.5 * RAD;
    strokeWorldLine(rose.x, rose.y, rose.x + Math.sin(b) * 800, rose.y + Math.cos(b) * 800, i % 4 === 0 ? 0.2 : 0.11, 0.6, true);
  }
  drawCompassRose(ctx, camera, rose, pal);

  // soundings in fathoms on a jittered grid
  ctx.font = font('text', 10, 400, true);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cell = 37;
  for (let gx = Math.floor(Math.min(...xs) / cell); gx <= Math.ceil(Math.max(...xs) / cell); gx++) {
    for (let gy = Math.floor(Math.min(...ys) / cell); gy <= Math.ceil(Math.max(...ys) / cell); gy++) {
      if (hash(gx, gy) < 0.42) continue;
      const wx = (gx + hash(gx, gy + 40) * 0.8) * cell;
      const wy = (gy + hash(gx + 40, gy) * 0.8) * cell;
      const p = camera.project(wx, wy, 0);
      if (!p.visible || p.depth > 330 || p.y < hy + 22) continue;
      const fathoms = Math.max(2, Math.round(11 + 6 * Math.sin(wx * 0.013) + 5 * Math.cos(wy * 0.017)));
      ctx.fillStyle = rgba(pal.ivory, 0.55 * Math.max(0.3, 1 - p.depth / 380));
      ctx.fillText(String(fathoms), Math.round(p.x), Math.round(p.y));
    }
  }

  // degree labels where the major parallels and meridians leave the open water
  ctx.font = font('text', 10, 400);
  ctx.fillStyle = rgba(pal.ivory, 0.92);
  const degMin = (deg, min, mark) => {
    const total = Math.round(deg * 60 + min);
    return `${Math.floor(total / 60)}°${String(total % 60).padStart(2, '0')}′${mark}`;
  };
  const labelCol = 12;                      // parallels are named where they meet the frame's left edge
  let lastY = 1e9;
  for (let y = y1; y >= y0; y -= step * 2) {
    const sy = rowOfNorthing(camera, labelCol, y);
    if (sy === null || sy < hy + 30 || sy > h - 24 || lastY - sy < 24) continue;
    lastY = sy;
    ctx.textAlign = 'left';
    ctx.fillText(degMin(grat.latDeg, grat.latMin + y / (step * 2), 'N'), labelCol, Math.round(sy) - 5);
  }
  const labelRow = h - 40;                  // meridians are named along the bottom of the open water
  for (let x = x0; x <= x1; x += step * 2) {
    const sx = columnOfEasting(camera, labelRow, x);
    if (sx === null || sx < theme.layout.leftW + 26 || sx > w - theme.layout.rightW - 40) continue;
    ctx.textAlign = 'left';
    ctx.fillText(degMin(grat.lonDeg, grat.lonMin - x / (step * 2), 'W'), Math.round(sx) + 4, labelRow);
  }

  drawCourse(ctx, camera, scene, pal);
  drawReefs(ctx, camera, scene, pal);
  drawSeaName(ctx, camera, scene, pal);
  ctx.restore();
}

// Land on the horizon as black shapes, with harbour lanterns where there is a port.
export function drawLand(ctx, camera, scene, theme) {
  const pal = theme.palette;
  const hy = camera.horizonY;
  for (const land of scene.land) {
    if (land.kind === 'reef') continue;
    const { rangeM, bearingDeg } = camera.rangeAndBearing(land.x, land.y);
    const spread = Math.atan(land.radiusM / rangeM) / RAD;
    const left = camera.skyPoint(bearingDeg - spread, 0);
    const right = camera.skyPoint(bearingDeg + spread, 0);
    if (!left.visible || !right.visible) continue;
    const width = right.x - left.x;
    const height = Math.max(3, Math.min(13, (land.radiusM / rangeM) * camera.focal * 0.14));
    ctx.fillStyle = pal.void;
    ctx.beginPath();
    ctx.moveTo(left.x, hy + 0.6);
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const lump = Math.sin(k * Math.PI) * (0.55 + 0.3 * Math.sin(k * 7 + land.x) + 0.15 * Math.sin(k * 17 + land.y));
      ctx.lineTo(left.x + width * k, hy + 0.6 - height * Math.max(0.06, lump));
    }
    ctx.lineTo(right.x, hy + 0.6);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < (land.lights ?? 0); i++) {
      const lx = left.x + width * (0.3 + 0.2 * i);
      const ly = hy - 1.5 - (i % 2);
      ctx.fillStyle = rgba(pal.amber, 0.28);
      ctx.fillRect(lx - 2, ly - 2, 5, 5);
      ctx.fillStyle = pal.amber;
      ctx.fillRect(lx - 0.5, ly - 0.5, 2, 2);
      ctx.fillStyle = rgba(pal.amber, 0.5);
      ctx.fillRect(lx - 0.5, hy + 2, 2, 1);
      ctx.fillRect(lx, hy + 4.5, 2, 1);
    }
  }
}

// A pale, phosphorescent wake: two spreading arms of broken strokes and a churned trail between.
export function drawWake(ctx, camera, ship, theme, t = 0) {
  const pal = theme.palette;
  const cls = SHIP_CLASSES[ship.cls] ?? SHIP_CLASSES.brigantine;
  const start = camera.project(ship.x, ship.y, 0);
  if (!start.visible || start.scale < 0.9) return;
  const h = ship.headingDeg * RAD;
  const fwd = [Math.sin(h), Math.cos(h)];
  const stb = [Math.cos(h), -Math.sin(h)];
  const half = cls.hull.len / 2;
  const length = 9 + ship.speedKn * 9;
  ctx.save();
  ctx.lineCap = 'round';
  const pt = (astern, across) => camera.project(ship.x - fwd[0] * astern + stb[0] * across, ship.y - fwd[1] * astern + stb[1] * across, 0);

  // soft glow under everything
  ctx.fillStyle = rgba(pal.ivory, 0.07);
  ctx.beginPath();
  const edgeA = [];
  const edgeB = [];
  for (let i = 0; i <= 12; i++) {
    const a = half * 0.7 + (length * i) / 12;
    const spreadM = cls.hull.beam * 0.5 + (a - half * 0.7) * 0.2;
    edgeA.push(pt(a, spreadM));
    edgeB.push(pt(a, -spreadM));
  }
  [...edgeA, ...edgeB.reverse()].forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();

  // the two arms, from the bow wave aft
  for (const side of [-1, 1]) {
    for (let i = 0; i < 26; i++) {
      const a0 = -half * 0.75 + (i / 26) * (length + half * 1.6) + hash(i, side + 5) * 2;
      const drift = ((t * 3) % 4) * 0.5;
      const a = a0 + drift;
      const spreadM = cls.hull.beam * 0.52 + Math.max(0, a + half * 0.75) * 0.21;
      const len = 2.2 + hash(i, side + 9) * 3.5;
      const p0 = pt(a, side * spreadM);
      const p1 = pt(a + len, side * (spreadM + len * 0.21));
      const fade = Math.max(0, 1 - (a + half) / (length + half * 1.6));
      ctx.strokeStyle = rgba(pal.ivory, 0.2 + 0.7 * fade);
      ctx.lineWidth = Math.max(0.8, p0.scale * (0.2 + 0.25 * fade));
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }
  // churned water astern
  for (let i = 0; i < 46; i++) {
    const a = half * 0.8 + Math.pow(hash(i, 21), 1.2) * length * 0.9 + ((t * 4) % 3);
    const widthM = cls.hull.beam * 0.3 + (a - half) * 0.13;
    const across = (hash(i, 22) - 0.5) * 2 * widthM;
    const p = pt(a, across);
    const len = (1 + hash(i, 23) * 2.4) * p.scale;
    ctx.strokeStyle = rgba(pal.ivory, 0.6 * Math.max(0.1, 1 - (a - half) / length));
    ctx.lineWidth = Math.max(0.8, p.scale * 0.22);
    ctx.beginPath();
    ctx.moveTo(p.x - len / 2, p.y);
    ctx.lineTo(p.x + len / 2, p.y);
    ctx.stroke();
  }
  ctx.restore();
}

// Long swell lines catching silver, brighter the nearer they run to the moon's road.
function drawSwell(ctx, camera, scene, pal, moon) {
  const swell = scene.swell;
  const from = swell.fromDeg * RAD;
  const toward = [-Math.sin(from), -Math.cos(from)];
  const crest = [Math.cos(from), -Math.sin(from)];
  const spacing = 23;
  const phase = ((scene.t / swell.periodS) % 1) * spacing;
  const cx = camera.pos[0] + camera.fwd[0] * 300;
  const cy = camera.pos[1] + camera.fwd[1] * 300;
  ctx.save();
  ctx.lineCap = 'round';
  for (let k = -26; k <= 26; k++) {
    const ox = cx + toward[0] * (k * spacing + phase);
    const oy = cy + toward[1] * (k * spacing + phase);
    let prev = null;
    for (let i = -40; i <= 40; i++) {
      const sM = i * 13;
      const wobble = Math.sin(sM * 0.021 + k * 1.7) * 3;
      const p = camera.project(ox + crest[0] * sM + toward[0] * wobble, oy + crest[1] * sM + toward[1] * wobble, 0);
      const keep = hash(k * 3 + 100, i) > 0.42;
      if (prev && prev.visible && p.visible && keep && p.depth < 700) {
        const near = Math.exp(-Math.pow((p.x - moon.x) / 250, 2));
        const alpha = (0.07 + 0.3 * near) * Math.max(0.15, 1 - p.depth / 700);
        ctx.strokeStyle = rgba(pal.ivory, alpha);
        ctx.lineWidth = Math.max(0.7, Math.min(2.2, p.scale * 0.3));
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.strokeStyle = rgba(pal.void, 0.35 * Math.max(0.15, 1 - p.depth / 500));
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y + ctx.lineWidth * 1.3);
        ctx.lineTo(p.x, p.y + ctx.lineWidth * 1.3);
        ctx.stroke();
      }
      prev = p;
    }
  }
  ctx.restore();
}

function drawCompassRose(ctx, camera, rose, pal) {
  const ring = (radius, alpha, width) => {
    ctx.strokeStyle = rgba(pal.ivory, alpha);
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const p = camera.project(rose.x + Math.sin(a) * radius, rose.y + Math.cos(a) * radius, 0);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  };
  const r = rose.radiusM;
  ring(r, 0.75, 1.1);
  ring(r * 0.86, 0.4, 0.7);
  ring(r * 0.3, 0.5, 0.7);
  const at = (deg, radius) => camera.project(rose.x + Math.sin(deg * RAD) * radius, rose.y + Math.cos(deg * RAD) * radius, 0);
  for (let i = 0; i < 32; i++) {
    const a = at(i * 11.25, r * 0.86);
    const b = at(i * 11.25, r * (i % 2 ? 0.93 : 1));
    ctx.strokeStyle = rgba(pal.ivory, 0.6);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // eight points: each a kite, one half filled
  for (let i = 0; i < 8; i++) {
    const deg = i * 45;
    const reach = i % 2 ? r * 0.56 : r * 0.84;
    const tip = at(deg, reach);
    const l = at(deg - 45, r * 0.13);
    const rr = at(deg + 45, r * 0.13);
    const c = at(0, 0);
    ctx.fillStyle = i === 0 ? pal.amber : rgba(pal.ivory, 0.85);
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(l.x, l.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = i === 0 ? pal.amber : rgba(pal.ivory, 0.85);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(rr.x, rr.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(l.x, l.y);
    ctx.stroke();
  }
  const north = at(0, r * 1.2);
  ctx.font = font('display', 13);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = pal.amber;
  ctx.fillText('N', north.x, north.y + 1);
}

// The dashed course from the ship to the port she is bound for.
function drawCourse(ctx, camera, scene, pal) {
  const ship = scene.ships.find((s) => s.id === scene.playerId);
  const port = scene.chart.ports.find((p) => p.name === scene.chart.course.toPort);
  if (!ship || !port) return;
  const tx = ship.x + (port.col - scene.chart.playerCol) * scene.chart.cellM;
  const ty = ship.y + (scene.chart.playerRow - port.row) * scene.chart.cellM;
  const dist = Math.hypot(tx - ship.x, ty - ship.y);
  const dir = [(tx - ship.x) / dist, (ty - ship.y) / dist];
  ctx.lineCap = 'butt';
  for (let m = 26; m < Math.min(dist, 1600);) {
    const dash = 7 + m * 0.035;
    const a = camera.project(ship.x + dir[0] * m, ship.y + dir[1] * m, 0);
    const b = camera.project(ship.x + dir[0] * (m + dash), ship.y + dir[1] * (m + dash), 0);
    if (a.visible && b.visible) {
      ctx.strokeStyle = rgba(pal.amber, Math.max(0.35, 0.95 - m / 2200));
      ctx.lineWidth = Math.max(1, Math.min(2, a.scale * 0.32));
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    m += dash * 1.9;
  }
}

function drawReefs(ctx, camera, scene, pal) {
  for (const land of scene.land) {
    if (land.kind !== 'reef') continue;
    const c = camera.project(land.x, land.y, 0);
    if (!c.visible) continue;
    // danger line: dotted vermilion round the shoal
    ctx.fillStyle = rgba(pal.vermilion, 0.9);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const rr = land.radiusM * (1.25 + 0.12 * Math.sin(a * 3 + 1));
      const p = camera.project(land.x + Math.sin(a) * rr, land.y + Math.cos(a) * rr, 0);
      ctx.fillRect(p.x - 0.7, p.y - 0.6, 1.6, 1.2);
    }
    // breakers and rocks
    for (let i = 0; i < 9; i++) {
      const a = hash(i, 71) * Math.PI * 2;
      const rr = land.radiusM * Math.sqrt(hash(i, 72)) * 0.95;
      const p = camera.project(land.x + Math.sin(a) * rr, land.y + Math.cos(a) * rr, 0);
      const sz = Math.max(1.6, p.scale * 1.3);
      ctx.strokeStyle = rgba(pal.ivory, 0.85);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(p.x - sz, p.y);
      ctx.lineTo(p.x + sz, p.y);
      ctx.moveTo(p.x, p.y - sz * 0.7);
      ctx.lineTo(p.x, p.y + sz * 0.7);
      ctx.stroke();
    }
    ctx.font = font('text', 10, 400, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rgba(pal.ivory, 0.9);
    const title = land.name.toLowerCase().replace(/(^|\s)([a-z])/g, (m, gap, ch) => gap + ch.toUpperCase());
    ctx.fillText(title, c.x, c.y + land.radiusM * c.scale * 0.55 + 12);
  }
}

// The sea's name, lettered flat on the water, each letter in its own perspective.
function drawSeaName(ctx, camera, scene, pal) {
  const at = scene.chart.nameAt;
  if (!at) return;
  const letters = scene.seaName.split('');
  const size = at.letterM;
  const gap = size * 1.25;
  const startAlong = -((letters.length - 1) * gap) / 2;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = rgba(pal.ivory, 0.5);
  letters.forEach((ch, i) => {
    if (ch === ' ') return;
    const along = startAlong + i * gap;
    const wx = at.x + camera.right[0] * along;
    const wy = at.y + camera.right[1] * along;
    const o = camera.project(wx, wy, 0);
    const ex = camera.project(wx + camera.right[0], wy + camera.right[1], 0);
    const ny = camera.project(wx - camera.fwd[0], wy - camera.fwd[1], 0);
    if (!o.visible) return;
    ctx.save();
    ctx.transform(ex.x - o.x, ex.y - o.y, ny.x - o.x, ny.y - o.y, o.x, o.y);   // one metre east-ish, one metre toward us
    ctx.font = font('display', size);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });
  ctx.restore();
}

// The screen row where the parallel at northing `y` crosses screen column `sx` (null if out of view).
function rowOfNorthing(camera, sx, y) {
  const { h } = camera.view;
  const at = (sy) => camera.unproject(sx, sy)?.y;
  let lo = camera.horizonY + 2;
  let hi = h;
  const a = at(lo);
  const b = at(hi);
  if (a === undefined || b === undefined || (y - a) * (y - b) > 0) return null;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if ((at(mid) - y) * (a - y) > 0) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// The screen column where the meridian at easting `x` crosses screen row `sy` (null if out of view).
function columnOfEasting(camera, sy, x) {
  const { w } = camera.view;
  const at = (sx) => camera.unproject(sx, sy)?.x;
  let lo = 0;
  let hi = w;
  const a = at(lo);
  const b = at(hi);
  if (a === undefined || b === undefined || (x - a) * (x - b) > 0) return null;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if ((at(mid) - x) * (a - x) > 0) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// A steady pseudo-random number in 0..1 from two integers.
export function hash(a, b) {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
