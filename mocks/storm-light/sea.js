// The storm sky, the horizon, and the sea's own look: long painted swell bands in perspective, a broken
// path of sulphur light, foam blown downwind, and the chart printed on the water in fine brass lines.

import { traceOnSea, compassVector, rad, hash } from './camera.js';
import { rgba, mix, textFont, displayFont } from './theme.js';
import { SHIP_CLASSES } from './ships.js';

// Everything that lies under the ships, back to front.
export function drawSea(ctx, camera, scene, theme) {
  drawSky(ctx, camera, scene, theme);
  drawWater(ctx, camera, theme);
  drawSwell(ctx, camera, scene, theme);
  drawLightPath(ctx, camera, scene, theme);
  drawFarLand(ctx, camera, scene, theme);
  drawChartMarks(ctx, camera, scene, theme);
  drawWhitecaps(ctx, camera, scene, theme);
  drawReefs(ctx, camera, scene, theme);
}

// ---- the sea's own look -----------------------------------------------------------------------------

// Swell as flat painted ribbons lying on the water: a lighter back and a darker trough for every wave,
// marching toward the horizon in true perspective and rolling with time.
function drawSwell(ctx, camera, scene, theme) {
  const c = theme.color;
  const travel = compassVector(scene.swell.fromDeg + 180), crest = compassVector(scene.swell.fromDeg + 90);
  const wavelength = 1.56 * scene.swell.periodS ** 2;
  const phase = (scene.t / scene.swell.periodS) % 1;
  const eyeAlong = camera.eye[0] * travel[0] + camera.eye[1] * travel[1];
  const eyeAcross = camera.eye[0] * crest[0] + camera.eye[1] * crest[1];
  const reach = 2400;
  const k0 = Math.floor((eyeAlong - reach) / wavelength), k1 = Math.ceil((eyeAlong + reach) / wavelength);
  const wobble = (s, k) => 7 * Math.sin(s / 95 + k * 1.7) + 3.5 * Math.sin(s / 41 + k * 0.6) + 2 * Math.sin(s / 17 + k * 2.3);
  const at = (d, s, k) => [travel[0] * (d + wobble(s, k)) + crest[0] * s, travel[1] * (d + wobble(s, k)) + crest[1] * s];

  const ribbon = (k, d0, d1, pinch) => {
    const top = [], bottom = [];
    ctx.beginPath();
    const flush = () => {
      if (top.length > 1) {
        ctx.moveTo(top[0].x, top[0].y);
        for (const p of top) ctx.lineTo(p.x, p.y);
        for (let i = bottom.length - 1; i >= 0; i--) ctx.lineTo(bottom[i].x, bottom[i].y);
        ctx.closePath();
      }
      top.length = 0; bottom.length = 0;
    };
    for (let s = eyeAcross - 2600; s <= eyeAcross + 2600; s += 45) {
      const squeeze = 0.5 + 0.5 * Math.sin(s / 130 + k * 2.1) * pinch;     // the band swells and thins like a brush stroke
      const mid = (d0 + d1) / 2, half = (d1 - d0) / 2 * (0.55 + 0.45 * squeeze);
      const a = at(mid - half, s, k), b = at(mid + half, s, k);
      const pa = camera.project(a[0], a[1], 0), pb = camera.project(b[0], b[1], 0);
      if (!pa || !pb) { flush(); continue; }
      top.push(pb); bottom.push(pa);
    }
    flush();
  };

  for (let k = k0; k <= k1; k++) {
    const d = (k + phase) * wavelength;
    const far = Math.abs(d - eyeAlong) / reach;
    if (far > 1) continue;
    const fade = Math.max(0, 1 - far * far);
    ribbon(k, d + 0.08 * wavelength, d + 0.44 * wavelength, 1);
    ctx.fillStyle = rgba(c.haze, 0.30 * fade);
    ctx.fill();
    ribbon(k, d + 0.56 * wavelength, d + 0.95 * wavelength, 1);
    ctx.fillStyle = rgba(c.ink, 0.36 * fade);
    ctx.fill();
    ribbon(k, d + 0.40 * wavelength, d + 0.455 * wavelength, 0.6);     // a lit lip on the back of each swell
    ctx.fillStyle = rgba(c.bone, 0.16 * fade * fade);
    ctx.fill();
    if (far < 0.26) drawFoamLace(ctx, camera, at, k, d + 0.47 * wavelength, eyeAcross, theme, scene.t);
  }
}

// Broken threads of foam trailing down the face of the near swells.
function drawFoamLace(ctx, camera, at, k, d, eyeAcross, theme, t) {
  ctx.strokeStyle = rgba(theme.color.bone, 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -26; i < 26; i++) {
    if (hash(i, k) > 0.42) continue;
    const s0 = eyeAcross + i * 28 + hash(k, i) * 20, len = 10 + hash(i + 9, k) * 26;
    const pts = [];
    for (let j = 0; j <= 4; j++) {
      const s = s0 + len * j / 4;
      const p = at(d + 3 * Math.sin(j * 2.1 + i + t * 0.8) + hash(i, k + 5) * 9, s, k);
      pts.push(p);
    }
    traceOnSea(ctx, camera, pts);
  }
  ctx.stroke();
}

// The yellow break laid on the water as a broken path of horizontal strokes, widening toward the eye.
function drawLightPath(ctx, camera, scene, theme) {
  const c = theme.color, H = camera.horizonY, bottom = camera.view.h;
  const bx = camera.bearingX(scene.sky.breakDeg);
  if (bx == null) return;
  let row = 0;
  for (let y = H + 1.2; y < bottom; row++) {
    const down = y - H;
    const spread = 34 + down * 0.36;
    const strength = 0.92 * Math.exp(-down / 120) + 0.10;
    const strokes = 4 + Math.floor(hash(row, 1) * 3);
    for (let i = 0; i < strokes; i++) {
      const lean = hash(row, i + 2) + hash(row, i + 20) - 1;
      const drift = Math.sin(scene.t * 0.9 + row * 0.7 + i) * 1.5;
      const len = (4 + 30 * hash(row, i + 40)) * (0.45 + down / 170) * (1 - 0.55 * Math.abs(lean));
      const thick = Math.max(1, 1 + down / 150);
      ctx.fillStyle = rgba(down < 16 ? c.sulphurPale : c.sulphur, strength * (0.55 + 0.45 * hash(row, i + 60)));
      ctx.fillRect(bx + lean * spread - len / 2 + drift, y, len, thick);
    }
    y += 1.7 + down * 0.036;
  }
}

// Whitecaps: bone flecks with a torn tail of spindrift blown downwind.
function drawWhitecaps(ctx, camera, scene, theme) {
  const cell = 46, box = camera.seaBounds(900);
  const windTo = compassVector(scene.wind.fromDeg + 180);
  ctx.fillStyle = theme.color.bone;
  for (let i = Math.floor(box.x0 / cell); i <= Math.ceil(box.x1 / cell); i++) {
    for (let j = Math.floor(box.y0 / cell); j <= Math.ceil(box.y1 / cell); j++) {
      if (hash(i, j) > 0.30) continue;
      const x = (i + hash(i, j + 50)) * cell, y = (j + hash(i + 50, j)) * cell;
      const p = camera.project(x, y, 0);
      if (!p || p.depth > 900 || p.y > camera.view.h + 10 || p.x < -20 || p.x > camera.view.w + 20) continue;
      const life = 0.5 + 0.5 * Math.sin(scene.t * 0.7 + hash(i, j + 9) * 6.283);
      if (life < 0.25) continue;
      const w = (2.2 + 3.4 * hash(i + 3, j)) * p.scale * life, h = Math.max(0.9, w * 0.2);
      const tail = camera.project(x + windTo[0] * 7, y + windTo[1] * 7, 0.6);
      ctx.globalAlpha = 0.55 + 0.4 * life;
      ctx.beginPath();
      ctx.moveTo(p.x - w, p.y + h * 0.4);
      ctx.quadraticCurveTo(p.x, p.y - h * 2.2, p.x + w, p.y + h * 0.4);
      ctx.quadraticCurveTo(p.x, p.y - h * 0.3, p.x - w, p.y + h * 0.4);
      ctx.fill();
      if (tail && w > 2.5) {
        const dx = tail.x - p.x, dy = tail.y - p.y;
        for (let q = 1; q <= 3; q++) ctx.fillRect(p.x + dx * q * 0.36 + (hash(i, q) - 0.5) * 3, p.y - h + dy * q * 0.36, Math.max(1, 2.2 - q * 0.5), 1);
      }
    }
  }
  ctx.globalAlpha = 1;
}

// The flat ground tone of the sea, lightest under the horizon where the break shines on it.
function drawWater(ctx, camera, theme) {
  const c = theme.color, H = camera.horizonY, bottom = camera.view.h;
  const g = ctx.createLinearGradient(0, H, 0, bottom);
  g.addColorStop(0, mix(c.mid, c.haze, 0.5));
  g.addColorStop(0.03, c.mid);
  g.addColorStop(0.16, mix(c.slate, c.mid, 0.45));
  g.addColorStop(0.5, c.slate);
  g.addColorStop(1, mix(c.deep, c.slate, 0.55));
  ctx.fillStyle = g;
  ctx.fillRect(0, H, camera.view.w, bottom - H);
  ctx.fillStyle = c.ink;
  ctx.fillRect(0, H - 0.6, camera.view.w, 1.2);
}

// ---- the sky ----------------------------------------------------------------------------------------

// Heavy layered cloud in dark slate, one long break of sulphur light low along the horizon,
// rays fanning up from it and rain curtains slanting down across it.
function drawSky(ctx, camera, scene, theme) {
  const c = theme.color, W = camera.view.w, H = camera.horizonY, sky = scene.sky;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, c.ink);
  base.addColorStop(0.6, c.deep);
  base.addColorStop(1, mix(c.deep, c.slate, 0.7));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  const bx = camera.bearingX(sky.breakDeg) ?? W / 2;
  const xl = camera.bearingX(sky.breakDeg - sky.breakSpanDeg / 2) ?? bx - W * 1.6;
  const xr = camera.bearingX(sky.breakDeg + sky.breakSpanDeg / 2) ?? bx + W * 1.6;
  const tall = H * 0.30;
  const lift = (x) => {
    const u = x < bx ? (bx - x) / (bx - xl) : (x - bx) / (xr - bx);
    return u >= 1 ? 0 : tall * Math.sqrt(1 - u * u);
  };

  // the break itself
  const glow = ctx.createLinearGradient(0, H - tall, 0, H);
  glow.addColorStop(0, mix(c.slate, c.sulphur, 0.35));
  glow.addColorStop(0.45, c.sulphur);
  glow.addColorStop(1, c.sulphurPale);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.moveTo(xl, H);
  for (let x = Math.max(xl, -10); x <= Math.min(xr, W + 10); x += 6) ctx.lineTo(x, H - lift(x) + 2.5 * Math.sin(x / 19) + 2 * hash(Math.floor(x / 12), 3));
  ctx.lineTo(xr, H);
  ctx.closePath();
  ctx.fill();

  // rays fanning up into the cloud
  for (let i = 0; i < 7; i++) {
    const tilt = -1.05 + i * 0.36 + 0.1 * hash(i, 8), width = 0.05 + 0.05 * hash(i, 4);
    const far = H * 1.6;
    ctx.beginPath();
    ctx.moveTo(bx - 6, H - 4);
    ctx.lineTo(bx + Math.tan(tilt - width) * far, H - far);
    ctx.lineTo(bx + Math.tan(tilt + width) * far, H - far);
    ctx.lineTo(bx + 6, H - 4);
    ctx.closePath();
    ctx.fillStyle = rgba(c.sulphur, 0.07 + 0.05 * hash(i, 2));
    ctx.fill();
  }

  // cloud decks, darkest highest; each a flat shape with a torn lower edge
  const decks = [ { y: 0.30, tone: mix(c.ink, c.deep, 0.4), swing: 9 }, { y: 0.50, tone: c.deep, swing: 8 }, { y: 0.66, tone: mix(c.deep, c.slate, 0.42), swing: 6 } ];
  decks.forEach((d, n) => {
    const edge = (x) => H * d.y + d.swing * Math.sin(x / 67 + n * 2.1 + scene.t * 0.02) + d.swing * 0.5 * Math.sin(x / 23 + n) + 3 * hash(Math.floor(x / 16), n);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let x = 0; x <= W + 8; x += 8) ctx.lineTo(x, Math.min(edge(x), H - lift(x) - 3 + 4 * hash(Math.floor(x / 16), n + 7)));
    ctx.lineTo(W, 0);
    ctx.closePath();
    ctx.fillStyle = d.tone;
    ctx.fill();
  });
  // the lid of cloud that closes the break at both ends, with its underside rim lit
  ctx.beginPath();
  ctx.moveTo(0, 0);
  const rim = [];
  for (let x = -8; x <= W + 8; x += 6) { const y = H - lift(x) + 2.5 * Math.sin(x / 19) + 2 * hash(Math.floor(x / 12), 3); rim.push([x, y]); ctx.lineTo(x, Math.min(y, H * 0.82 + 3 * Math.sin(x / 31))); }
  ctx.lineTo(W, 0);
  ctx.closePath();
  ctx.fillStyle = mix(c.deep, c.slate, 0.55);
  ctx.fill();
  // dry-brushed bars of stratus across the break
  for (let i = 0; i < 46; i++) {
    const x = hash(i, 31) * W, up = lift(x);
    if (up < 5) continue;
    const y = H - up * (0.38 + 0.6 * hash(i, 32)), len = 14 + 60 * hash(i, 33);
    ctx.fillStyle = rgba(i % 3 ? c.deep : c.slate, 0.8);
    ctx.fillRect(x - len / 2, y, len, 1 + Math.round(hash(i, 34) * 1.4));
  }
  ctx.strokeStyle = rgba(c.sulphur, 0.55);
  ctx.lineWidth = 1;
  ctx.beginPath();
  rim.forEach((p, i) => { const y = Math.min(p[1], H * 0.82 + 3 * Math.sin(p[0] / 31)); if (i) ctx.lineTo(p[0], y + 0.5); else ctx.moveTo(p[0], y + 0.5); });
  ctx.stroke();

  // rain curtains, slanting downwind
  const windTo = scene.wind.fromDeg + 180;
  const slant = Math.sin(rad(windTo - camera.lookDeg)) * 22;
  for (const r of sky.rain) {
    const x = camera.bearingX(r.bearingDeg);
    if (x == null) continue;
    const half = r.widthDeg * camera.focal * Math.PI / 360, top = H * 0.36;
    const veil = ctx.createLinearGradient(0, top, 0, H);
    veil.addColorStop(0, rgba(c.deep, 0));
    veil.addColorStop(0.5, rgba(c.deep, 0.62));
    veil.addColorStop(1, rgba(c.deep, 0.8));
    ctx.fillStyle = veil;
    ctx.beginPath();
    ctx.moveTo(x - half - slant, top);
    ctx.lineTo(x + half - slant, top);
    ctx.lineTo(x + half * 0.8, H);
    ctx.lineTo(x - half * 0.8, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(c.mid, 0.5);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let u = -half; u <= half; u += 3.5) { ctx.moveTo(x + u - slant, top + 6 * hash(Math.floor(u), 5)); ctx.lineTo(x + u * 0.8, H); }
    ctx.stroke();
  }
  ctx.restore();
}

// ---- land -------------------------------------------------------------------------------------------

// Coast beyond the horizon range stands on the horizon line as a dark silhouette.
function drawFarLand(ctx, camera, scene, theme) {
  const c = theme.color, H = camera.horizonY;
  for (const land of scene.land) {
    if (land.kind === 'reef') continue;
    const line = camera.sight(land.x, land.y), x = camera.bearingX(line.bearingDeg);
    if (x == null) continue;
    const half = land.radiusM / line.rangeM * camera.focal, high = Math.max(5, half * (land.kind === 'port' ? 0.2 : 0.3));
    const seed = Math.floor(land.x + land.y);
    ctx.beginPath();
    ctx.moveTo(x - half, H);
    for (let i = 0; i <= 24; i++) {
      const u = i / 24 * 2 - 1;
      const hill = Math.pow(1 - u * u, 0.6) * (0.62 + 0.3 * Math.sin(u * 4 + seed) + 0.12 * Math.sin(u * 11 + seed * 2));
      ctx.lineTo(x + u * half, H - high * Math.max(0.05, hill));
    }
    ctx.lineTo(x + half, H);
    ctx.closePath();
    ctx.fillStyle = c.deep;
    ctx.fill();
    if (land.kind === 'port') {      // a light tower and a few lit windows mark a port
      ctx.fillStyle = c.deep;
      ctx.fillRect(x + half * 0.34, H - high - 7, 2.4, 9);
      ctx.fillStyle = c.sulphurPale;
      ctx.fillRect(x + half * 0.34, H - high - 7, 2.4, 2);
      for (let i = 0; i < 5; i++) ctx.fillRect(x - half * 0.5 + i * half * 0.17, H - 2.6 - (i % 2), 1.4, 1.4);
    }
    ctx.font = textFont(10);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = rgba(c.bone, 0.9);
    ctx.fillText(land.name, x, H - high - (land.kind === 'port' ? 11 : 5));
  }
}

// Reefs near enough to wreck her: dark rock, bone surf, and the chart's rust danger ring.
function drawReefs(ctx, camera, scene, theme) {
  const c = theme.color;
  for (const land of scene.land) {
    if (land.kind !== 'reef') continue;
    const centre = camera.project(land.x, land.y, 0);
    if (!centre) continue;
    const ring = [];
    for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; ring.push([land.x + Math.cos(a) * land.radiusM, land.y + Math.sin(a) * land.radiusM]); }
    ctx.beginPath();
    traceOnSea(ctx, camera, ring);
    ctx.fillStyle = rgba(c.ink, 0.28);
    ctx.fill();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = c.rust;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 7; i++) {
      const a = hash(i, 71) * 6.283, d = land.radiusM * 0.72 * Math.sqrt(hash(i, 72));
      const p = camera.project(land.x + Math.cos(a) * d, land.y + Math.sin(a) * d, 0);
      if (!p) continue;
      const w = (5 + 6 * hash(i, 73)) * p.scale, h = w * (0.5 + 0.5 * hash(i, 74));
      ctx.fillStyle = c.bone;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 1, w * 1.25, Math.max(1.2, w * 0.3), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.ink;
      ctx.beginPath();
      ctx.moveTo(p.x - w, p.y);
      ctx.lineTo(p.x - w * 0.3, p.y - h);
      ctx.lineTo(p.x + w * 0.4, p.y - h * 0.7);
      ctx.lineTo(p.x + w, p.y);
      ctx.closePath();
      ctx.fill();
    }
    const top = camera.project(land.x, land.y, 0);
    ctx.font = textFont(10, 700);
    ctx.textAlign = 'center';
    ctx.fillStyle = c.bone;
    ctx.fillText(land.name, top.x, top.y + land.radiusM * top.scale * 0.55 + 12);
  }
}

// ---- the chart printed on the water ------------------------------------------------------------------

// Graticule with degree labels, soundings, a compass rose with rhumb lines, and the dashed course line.
export function drawChartMarks(ctx, camera, scene, theme) {
  const c = theme.color, marks = scene.chartMarks, grid = marks.gridM;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, camera.horizonY + 1, camera.view.w, camera.view.h);
  ctx.clip();

  const lines = (step, reach, alpha, width) => {
    const box = camera.seaBounds(reach);
    ctx.beginPath();
    for (let i = Math.floor(box.x0 / step); i <= Math.ceil(box.x1 / step); i++) {
      const pts = [];
      for (let y = box.y0; y <= box.y1 + 20; y += 20) pts.push([i * step, y]);
      traceOnSea(ctx, camera, pts);
    }
    for (let j = Math.floor(box.y0 / step); j <= Math.ceil(box.y1 / step); j++) {
      const pts = [];
      for (let x = box.x0; x <= box.x1 + 20; x += 20) pts.push([x, j * step]);
      traceOnSea(ctx, camera, pts);
    }
    ctx.strokeStyle = rgba(c.sulphur, alpha);
    ctx.lineWidth = width;
    ctx.stroke();
  };
  lines(grid * 4, 2600, 0.26, 0.8);
  lines(grid, 560, 0.34, 0.8);

  // degree labels where the lines leave the frame on the left and along the bottom
  ctx.font = textFont(10);
  ctx.fillStyle = rgba(c.sulphur, 0.95);
  ctx.textBaseline = 'alphabetic';
  const minutes = (total, hemi) => `${Math.floor(total / 60)}°${String(Math.round(total % 60)).padStart(2, '0')}′${hemi}`;
  const box = camera.seaBounds(700);
  const keep = marks.labelBand ?? { leftX: 6, y0: camera.horizonY + 30, y1: camera.view.h * 0.6, bottomY: camera.view.h - 22, x0: camera.view.w * 0.27, x1: camera.view.w * 0.74 };
  const crossings = (pointAt, lo, hi) => {
    let prev = null;
    for (let s = lo; s <= hi; s += 12) {
      const w = pointAt(s), p = camera.project(w[0], w[1], 0);
      if (prev && p) {
        if ((prev.x - keep.leftX) * (p.x - keep.leftX) <= 0 && p.y > keep.y0 && p.y < keep.y1) return { x: keep.leftX, y: p.y, edge: 'left' };
        if ((prev.y - keep.bottomY) * (p.y - keep.bottomY) <= 0 && p.x > keep.x0 && p.x < keep.x1) return { x: p.x, y: keep.bottomY, edge: 'bottom' };
      }
      prev = p;
    }
    return null;
  };
  for (let j = Math.floor(box.y0 / grid); j <= Math.ceil(box.y1 / grid); j++) {
    const hit = crossings((s) => [s, j * grid], box.x0, box.x1);
    if (!hit) continue;
    ctx.textAlign = hit.edge === 'left' ? 'left' : 'center';
    ctx.fillText(minutes(marks.latDeg * 60 + marks.latMin + j, 'N'), hit.x, hit.y - 3);
  }
  for (let i = Math.floor(box.x0 / grid); i <= Math.ceil(box.x1 / grid); i++) {
    const hit = crossings((s) => [i * grid, s], box.y0, box.y1);
    if (!hit) continue;
    ctx.textAlign = hit.edge === 'left' ? 'left' : 'center';
    ctx.fillText(minutes(marks.lonDeg * 60 + marks.lonMin - i, 'W'), hit.x, hit.y - 3);
  }

  // soundings in fathoms, shoaling toward the reefs
  const cell = 96, near = camera.seaBounds(620);
  ctx.textAlign = 'center';
  ctx.font = textFont(10);
  for (let i = Math.floor(near.x0 / cell); i <= Math.ceil(near.x1 / cell); i++) {
    for (let j = Math.floor(near.y0 / cell); j <= Math.ceil(near.y1 / cell); j++) {
      if (hash(i, j + 200) > 0.62) continue;
      const x = (i + 0.2 + 0.6 * hash(i + 7, j)) * cell, y = (j + 0.2 + 0.6 * hash(i, j + 7)) * cell;
      const p = camera.project(x, y, 0);
      if (!p || p.depth > 640) continue;
      let fathoms = 16 + Math.floor(hash(i, j + 300) * 38);
      for (const land of scene.land) {
        const d = Math.hypot(x - land.x, y - land.y) - land.radiusM;
        if (land.kind === 'reef' && d < 160) fathoms = Math.max(2, Math.round(2 + d / 14));
      }
      ctx.fillStyle = rgba(c.sulphur, 0.78);
      ctx.fillText(String(fathoms), p.x, p.y + 3);
    }
  }

  drawCompassRose(ctx, camera, marks.rose, theme);
  drawCourseLine(ctx, camera, scene, theme);
  ctx.restore();
}

function drawCompassRose(ctx, camera, rose, theme) {
  const c = theme.color, R = rose.radiusM;
  const at = (bearing, r) => { const v = compassVector(bearing); return [rose.x + v[0] * r, rose.y + v[1] * r]; };
  const circle = (r) => { const pts = []; for (let b = 0; b <= 360; b += 10) pts.push(at(b, r)); return pts; };
  // rhumb lines
  ctx.beginPath();
  for (let b = 0; b < 360; b += 22.5) traceOnSea(ctx, camera, [at(b, R * 1.05), at(b, R * (b % 45 === 0 ? 5.2 : 3.2))]);
  ctx.strokeStyle = rgba(c.sulphur, 0.3);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.beginPath();
  traceOnSea(ctx, camera, circle(R));
  traceOnSea(ctx, camera, circle(R * 0.78));
  ctx.strokeStyle = rgba(c.sulphur, 0.95);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.beginPath();
  for (let b = 0; b < 360; b += 11.25) traceOnSea(ctx, camera, [at(b, R * 0.78), at(b, R * (b % 45 === 0 ? 1 : 0.88))]);
  ctx.stroke();
  // the star: each point half filled, as engraved
  for (let i = 0; i < 8; i++) {
    const b = i * 45, tip = at(b, R * (i % 2 ? 0.52 : 0.98 * (i === 0 ? 1.28 : 1)));
    const left = at(b - 22.5, R * 0.17), right = at(b + 22.5, R * 0.17);
    for (const [half, fill] of [[left, i % 2 ? 0.25 : 0.95], [right, 0.14]]) {
      ctx.beginPath();
      traceOnSea(ctx, camera, [[rose.x, rose.y], half, tip]);
      ctx.closePath();
      ctx.fillStyle = rgba(c.sulphur, fill);
      ctx.fill();
      ctx.strokeStyle = rgba(c.sulphur, 0.95);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
  const n = camera.project(...at(0, R * 1.62), 0);
  if (n) {
    ctx.font = displayFont(13);
    ctx.textAlign = 'center';
    ctx.fillStyle = c.sulphur;
    ctx.fillText('N', n.x, n.y + 4);
  }
}

// The course laid off to the port she is making for: a dashed brass line running out ahead.
function drawCourseLine(ctx, camera, scene, theme) {
  const c = theme.color, chart = scene.chart;
  const port = chart.ports.find((p) => p.name === chart.course.toPort);
  const player = scene.ships.find((s) => s.id === scene.playerId);
  if (!port || !player) return;
  const east = port.col - chart.playerCol, north = chart.playerRow - port.row;
  const bearing = (Math.atan2(east, north) * 180 / Math.PI + 360) % 360;
  const v = compassVector(bearing);
  const pts = [];
  for (let d = 40; d <= 1500; d += 30) pts.push([player.x + v[0] * d, player.y + v[1] * d]);
  ctx.beginPath();
  traceOnSea(ctx, camera, pts);
  ctx.setLineDash([7, 5]);
  ctx.strokeStyle = c.sulphur;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);
  const mark = camera.project(player.x + v[0] * 300, player.y + v[1] * 300, 0);
  if (mark) {
    const leagues = Math.hypot(east, north) * chart.cellM / 5556;
    ctx.font = textFont(10, 700);
    ctx.textAlign = 'right';
    ctx.fillStyle = c.sulphur;
    ctx.fillText(`COURSE ${Math.round(bearing)}°  ${port.name} ${leagues.toFixed(1)} lg`, mark.x - 8, mark.y - 6);
  }
}

// ---- wakes ------------------------------------------------------------------------------------------

// A churned ribbon astern and the two arms of the bow wave, fading as they spread.
export function drawWake(ctx, camera, ship, scene, theme) {
  const c = theme.color, cls = SHIP_CLASSES[ship.cls], k = scene.shipScale ?? 1;
  if (camera.sight(ship.x, ship.y).rangeM > (scene.horizonContactM ?? Infinity)) return;
  const fwd = compassVector(ship.headingDeg), side = compassVector(ship.headingDeg + 90);
  const len = cls.len * k, beam = cls.beam * k, run = len * (0.5 + ship.speedKn * 0.22);
  const at = (back, out) => [ship.x - fwd[0] * back + side[0] * out, ship.y - fwd[1] * back + side[1] * out];
  const steps = 9;
  for (let i = 0; i < steps; i++) {
    const a = len * 0.42 + run * i / steps, b = len * 0.42 + run * (i + 1) / steps;
    const wa = beam * (0.34 + 0.5 * i / steps), wb = beam * (0.34 + 0.5 * (i + 1) / steps);
    const sway = (d) => Math.sin(d / 14 + scene.t * 1.4) * 1.6;
    ctx.beginPath();
    traceOnSea(ctx, camera, [at(a, -wa + sway(a)), at(b, -wb + sway(b)), at(b, wb + sway(b)), at(a, wa + sway(a))]);
    ctx.closePath();
    ctx.fillStyle = rgba(mix(c.mid, c.bone, 0.5), 0.62 * (1 - i / steps));
    ctx.fill();
  }
  ctx.strokeStyle = c.bone;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const a = -len * 0.34 + (run + len * 0.6) * i / 12, b = a + (run + len) / 12 * 0.62;
      const out = (d) => s * (beam * 0.5 + (d + len * 0.34) * 0.3);
      ctx.globalAlpha = 0.8 * (1 - i / 12);
      ctx.lineWidth = Math.max(1, 2.2 - i * 0.12);
      ctx.beginPath();
      traceOnSea(ctx, camera, [at(a, out(a)), at((a + b) / 2, out((a + b) / 2) + s * 0.8), at(b, out(b))]);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = c.bone;
  for (let i = 0; i < 40; i++) {
    const back = len * 0.42 + run * hash(i, 91) * 0.8, p = camera.project(...at(back, (hash(i, 92) - 0.5) * beam * 0.9), 0);
    if (!p) continue;
    ctx.globalAlpha = 0.75 * (1 - (back - len * 0.42) / run);
    ctx.fillRect(p.x, p.y, Math.max(1, 3.4 * hash(i, 93) * p.scale), 1);
  }
  ctx.globalAlpha = 1;
}
