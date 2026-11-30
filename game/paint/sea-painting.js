// The sea as a black-figure painter would lay it down: clay ground, running-wave scrolls in receding
// registers, a firm horizon with its frieze, and the chart itself painted on the water in fine line.

import { thin, displayFont, textFont } from './palette.js';
import { bearingVector } from './lookout-camera.js';
import { SHIP_CLASSES } from './ship-silhouettes.js';
import { swellTravel, swellCrestAt } from '../sim/swell.js';

const RAD = Math.PI / 180;

// Everything under and behind the ships: sky, water, waves, chart marks, horizon and land.
export function drawSea(ctx, camera, scene, theme) {
  drawSky(ctx, camera, scene, theme);
  drawWater(ctx, camera, theme);
  drawSwellRidges(ctx, camera, scene, theme);
  drawWaveRegisters(ctx, camera, scene, theme);
  drawChartMarks(ctx, camera, scene, theme);
  drawHorizon(ctx, camera, theme);
  for (const land of scene.land) drawLand(ctx, camera, land, theme, scene.t);
  for (const d of scene.dolphins || []) drawDolphin(ctx, camera, d, theme, scene.t);
}

// The wake a ship leaves: added white on the clay, laid along the track she actually sailed, so a turn
// she made a few seconds ago still curves astern of her. It widens with age, the bow wave thrown aside.
export function drawWake(ctx, camera, ship, theme, t) {
  const cls = SHIP_CLASSES[ship.cls] || SHIP_CLASSES.sloop;
  const here = camera.project(ship.x, ship.y, 0);
  if (!here || here.along > camera.horizonM * 0.55) return;
  const k = camera.shipScale;
  const f = bearingVector(ship.headingDeg);
  const s = { x: f.y, y: -f.x };
  const half = (cls.length * k) / 2;
  const beam = (cls.beam * k) / 2;
  const reach = 70 + ship.speedKn * 34;
  const white = theme.color.white;

  const path = wakePath(ship, half * 0.9, reach);
  const left = [], right = [];
  for (let i = 0; i <= 14; i++) {
    const p = pointAlong(path, (i / 14) * reach);
    const w = beam * 0.75 + p.d * 0.2;
    left.push(camera.project(p.x - p.nx * w, p.y - p.ny * w, 0));
    right.push(camera.project(p.x + p.nx * w, p.y + p.ny * w, 0));
  }
  const band = [...left, ...right.slice().reverse()];
  if (band.every(Boolean)) {
    ctx.fillStyle = thin(white, 0.2);
    ctx.beginPath();
    band.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.fill();
  }
  // its two white edges, broken like brushwork, and the churn between them
  ctx.strokeStyle = white;
  ctx.lineCap = 'round';
  for (const edge of [left, right]) {
    for (let i = 0; i < edge.length - 1; i++) {
      const a = edge[i], b = edge[i + 1];
      if (!a || !b || (i + Math.floor(t * 2)) % 4 === 3) continue;
      ctx.lineWidth = Math.max(0.7, a.scale * 1.5 * (1 - i / 16));
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  const drift = (t * 9) % 13;
  for (let d = 6; d < reach * 0.8; d += 13) {
    const p = pointAlong(path, d + drift), q = pointAlong(path, d + drift + 5);
    const w = (beam * 0.75 + p.d * 0.2) * 0.62;
    const a = camera.project(p.x - p.nx * w, p.y - p.ny * w, 0), m = camera.project(q.x, q.y, 0), b = camera.project(p.x + p.nx * w, p.y + p.ny * w, 0);
    if (!a || !m || !b) continue;
    ctx.lineWidth = Math.max(0.6, a.scale * 0.9 * (1 - d / reach));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(m.x, m.y, b.x, b.y);
    ctx.stroke();
  }
  // the bow wave
  const at = (a, b) => camera.project(ship.x + f.x * a + s.x * b, ship.y + f.y * a + s.y * b, 0);
  for (const side of [-1, 1]) {
    const pts = [at(half * 0.98, side * beam * 0.1), at(half * 0.55, side * (beam + 3)), at(-half * 0.2, side * (beam + 9)), at(-half * 0.95, side * (beam + 17))];
    if (!pts.every(Boolean)) continue;
    ctx.lineWidth = Math.max(0.9, here.scale * 1.3);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.bezierCurveTo(pts[1].x, pts[1].y, pts[2].x, pts[2].y, pts[3].x, pts[3].y);
    ctx.stroke();
  }
}

// The line astern her wake follows: from her stern back through the track she sailed, run on straight
// astern where the track gives out.
function wakePath(ship, sternM, reach) {
  const f = bearingVector(ship.headingDeg);
  const pts = [{ x: ship.x - f.x * sternM, y: ship.y - f.y * sternM }];
  const track = ship.track || [];
  for (let i = track.length - 1; i >= 0; i--) {
    const p = track[i], last = pts[pts.length - 1];
    if (Math.hypot(p.x - ship.x, p.y - ship.y) < sternM) continue;
    if (Math.hypot(p.x - last.x, p.y - last.y) > 2) pts.push({ x: p.x, y: p.y });
  }
  let length = 0;
  for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  const a = pts[pts.length - 2], b = pts[pts.length - 1];
  const dir = a ? norm(b.x - a.x, b.y - a.y) : { x: -f.x, y: -f.y };
  if (length < reach + 30) pts.push({ x: b.x + dir.x * (reach + 30 - length), y: b.y + dir.y * (reach + 30 - length) });
  return pts;
}

// A point that far along the wake's line, with the unit normal across it (to the ship's starboard side).
function pointAlong(path, d) {
  let left = d;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= len || i === path.length - 1) {
      const u = len > 0 ? Math.min(1, left / len) : 0;
      const dir = norm(b.x - a.x, b.y - a.y);
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, nx: dir.y, ny: -dir.x, d };
    }
    left -= len;
  }
  return { ...path[0], nx: 0, ny: 0, d };
}

function norm(x, y) {
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}

// The swell itself, in light and shade: every crest a pale lit ridge with its shadowed back falling
// away behind it, so the sea reads as rolling water the ships climb and settle over.
function drawSwellRidges(ctx, camera, scene, theme) {
  const swell = scene.swell;
  if (!swell || !swell.lengthM) return;
  const k = camera.shipScale || 1;
  const travel = swellTravel(swell);
  const crest = { x: travel.y, y: -travel.x };
  const box = seaBounds(camera);
  const corners = [[box.x[0], box.y[0]], [box.x[1], box.y[0]], [box.x[0], box.y[1]], [box.x[1], box.y[1]]];
  const sAll = corners.map(([x, y]) => x * travel.x + y * travel.y), uAll = corners.map(([x, y]) => x * crest.x + y * crest.y);
  const L = swell.lengthM * k;
  const n0 = Math.floor((Math.min(...sAll) - swellCrestAt(swell, 0, scene.t, k)) / L) - 1;
  const n1 = Math.ceil((Math.max(...sAll) - swellCrestAt(swell, 0, scene.t, k)) / L) + 1;
  const uMin = Math.min(...uAll), uMax = Math.max(...uAll);
  const du = (uMax - uMin) / 90;
  const line = (sAt) => { const pts = []; for (let u = uMin; u <= uMax + 1; u += du) pts.push(seaPoint(camera, travel.x * sAt + crest.x * u, travel.y * sAt + crest.y * u)); return pts; };
  const strength = Math.min(1, swell.heightM / 2);
  for (let n = n0; n <= n1; n++) {
    const c = swellCrestAt(swell, n, scene.t, k);
    const ridge = line(c), lee = line(c + L * 0.42), lit = line(c - L * 0.18);
    // the shadowed back slope, deepest just behind the crest
    bandFill(ctx, ridge, lee, thin(theme.color.glaze, 0.17 * strength), camera);
    // the lit face climbing to the crest
    bandFill(ctx, lit, ridge, thin(theme.color.slip, 0.34 * strength), camera);
    for (let i = 0; i < ridge.length - 1; i++) {
      const a = ridge[i], b = ridge[i + 1];
      if (!a || !b) continue;
      const near = Math.max(0, 1 - a.along / (camera.horizonM * 0.8));
      if (near <= 0 || speckle(n, i) < 0.12) continue;
      ctx.strokeStyle = thin(theme.color.white, 0.32 * near * strength);
      ctx.lineWidth = Math.max(0.6, a.scale * 2.4);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
}

// Fill between two sea lines, segment by segment, fading toward the horizon.
function bandFill(ctx, a, b, colour, camera) {
  ctx.fillStyle = colour;
  for (let i = 0; i < a.length - 1; i++) {
    const p = [a[i], a[i + 1], b[i + 1], b[i]];
    if (p.some((q) => !q)) continue;
    ctx.globalAlpha = Math.max(0, 1 - p[0].along / (camera.horizonM * 0.85));
    if (ctx.globalAlpha <= 0) continue;
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    for (let j = 1; j < 4; j++) ctx.lineTo(p[j].x, p[j].y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- sky and horizon --------------------------------------------------------------------------

function drawSky(ctx, camera, scene, theme) {
  const { frame, horizonY } = camera;
  ctx.fillStyle = theme.color.slip;
  ctx.fillRect(0, 0, frame.w, horizonY + 1);
  // wheel lines: the faint rings a potter's wheel leaves in the slip
  ctx.strokeStyle = thin(theme.color.clay, 0.5);
  ctx.lineWidth = 1;
  for (const y of [horizonY - 6, horizonY - 15, horizonY - 30, horizonY - 54, horizonY - 90]) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(frame.w, y + 0.5);
    ctx.stroke();
  }
  const sky = scene.sky;
  if (!sky) return;
  const far = camera.horizonM;
  const aloft = (bearingDeg, altDeg) => {
    const v = bearingVector(bearingDeg);
    return camera.project(camera.eye.x + v.x * far, camera.eye.y + v.y * far, Math.tan(altDeg * RAD) * far);
  };
  const sun = aloft(sky.sunBearingDeg, sky.sunAltDeg);
  if (sun) {
    ctx.fillStyle = theme.color.glaze;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 10, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + scene.t * 0.02;
      const r0 = 13, r1 = i % 2 ? 17 : 20;
      ctx.beginPath();
      ctx.moveTo(sun.x + Math.cos(a - 0.09) * r0, sun.y + Math.sin(a - 0.09) * r0);
      ctx.lineTo(sun.x + Math.cos(a) * r1, sun.y + Math.sin(a) * r1);
      ctx.lineTo(sun.x + Math.cos(a + 0.09) * r0, sun.y + Math.sin(a + 0.09) * r0);
      ctx.fill();
    }
    ctx.strokeStyle = theme.color.slip;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 6.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = theme.color.glaze;
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  (sky.birds || []).forEach((b, i) => {
    const p = aloft(b.bearingDeg, b.altDeg);
    if (!p) return;
    const flap = Math.sin(scene.t * 5 + i * 1.7) * 1.4;
    const w = b.span || 5;
    ctx.beginPath();
    ctx.moveTo(p.x - w, p.y - 1.5 + flap);
    ctx.quadraticCurveTo(p.x - w * 0.4, p.y - 3.4, p.x, p.y);
    ctx.quadraticCurveTo(p.x + w * 0.4, p.y - 3.4, p.x + w, p.y - 1.5 + flap);
    ctx.stroke();
  });
}

function drawWater(ctx, camera, theme) {
  const { frame, horizonY } = camera;
  ctx.fillStyle = theme.color.clay;
  ctx.fillRect(0, horizonY, frame.w, frame.h - horizonY);
  // lit toward the horizon with the paler slip, burnished darker toward the viewer
  const lit = ctx.createLinearGradient(0, horizonY, 0, frame.h);
  lit.addColorStop(0, thin(theme.color.slip, 0.85));
  lit.addColorStop(0.3, thin(theme.color.slip, 0.25));
  lit.addColorStop(0.62, thin(theme.color.slip, 0));
  ctx.fillStyle = lit;
  ctx.fillRect(0, horizonY, frame.w, frame.h - horizonY);
  const deep = ctx.createLinearGradient(0, frame.h * 0.62, 0, frame.h);
  deep.addColorStop(0, thin(theme.color.glaze, 0));
  deep.addColorStop(1, thin(theme.color.glaze, 0.26));
  ctx.fillStyle = deep;
  ctx.fillRect(0, frame.h * 0.62, frame.w, frame.h * 0.38);
}

function drawHorizon(ctx, camera, theme) {
  const { frame, horizonY } = camera;
  const glaze = theme.color.glaze;
  const top = Math.round(horizonY);
  ctx.fillStyle = theme.color.clay;
  ctx.fillRect(0, top, frame.w, 9);
  ctx.fillStyle = glaze;
  ctx.fillRect(0, top - 1, frame.w, 2.2);
  ctx.fillRect(0, top + 8.4, frame.w, 1);
  // the running-wave frieze under the horizon line
  ctx.strokeStyle = glaze;
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  const unit = 10, base = top + 7.4, h = 5.2;
  for (let x = -4; x < frame.w + unit; x += unit) {
    ctx.moveTo(x, base);
    ctx.bezierCurveTo(x + 3, base, x + 5.2, base - 1, x + 5.8, base - h * 0.7);
    ctx.bezierCurveTo(x + 6.2, base - h * 1.05, x + 3.4, base - h * 1.05, x + 3.2, base - h * 0.62);
    ctx.moveTo(x + 5.9, base - h * 0.74);
    ctx.bezierCurveTo(x + 7.6, base - h * 0.7, x + 8.2, base, x + unit, base);
  }
  ctx.stroke();
}

// ---- the water's own look ---------------------------------------------------------------------

// Running-wave scrolls laid along the swell's crests. Rows and scrolls are anchored to the sea in
// power-of-two spacings, so they hold still as the camera turns and thin out toward the horizon.
function drawWaveRegisters(ctx, camera, scene, theme) {
  const { frame, horizonY } = camera;
  const travel = bearingVector(scene.swell.fromDeg + 180);
  const crest = { x: travel.y, y: -travel.x };
  const base = 3.5;
  const maxLevel = 11;
  const drift = (scene.t * 1.4) % (base * 2 ** maxLevel);
  const y0 = Math.ceil(horizonY) + 10;
  const yEnd = frame.h + 24;

  // per screen row: metres of sea per pixel of depth, and the row spacing level that suits it
  const metresPerPx = [], level = [];
  for (let y = y0; y <= yEnd; y++) {
    const near = camera.seaAt(frame.w / 2, y), farther = camera.seaAt(frame.w / 2, y - 1);
    const m = near && farther ? Math.max(0.05, farther.along - near.along) : 1e6;
    const f = (y - horizonY) / (frame.h - horizonY);
    const want = 3.4 + 19 * Math.pow(Math.min(1, f), 1.15);
    metresPerPx[y] = m;
    level[y] = Math.max(0, Math.ceil(Math.log2((want * m) / base)));
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const glaze = theme.color.glaze;
  for (let k = 0; k <= maxLevel; k++) {
    let yTop = -1;
    for (let y = y0; y <= yEnd; y++) if (level[y] <= k) { yTop = y; break; }
    if (yTop < 0) continue;
    const corners = [camera.seaAt(-60, yTop), camera.seaAt(frame.w + 60, yTop), camera.seaAt(-60, yEnd), camera.seaAt(frame.w + 60, yEnd)];
    if (corners.some((c) => !c)) continue;
    const sAll = corners.map((c) => c.x * travel.x + c.y * travel.y);
    const uAll = corners.map((c) => c.x * crest.x + c.y * crest.y);
    const step = base * 2 ** k;
    const uMin = Math.min(...uAll), uMax = Math.max(...uAll);
    const nMin = Math.ceil((Math.min(...sAll) - drift) / step), nMax = Math.floor((Math.max(...sAll) - drift) / step);
    for (let n = nMin; n <= nMax; n++) {
      if (k < maxLevel && n % 2 === 0) continue;                // even rows belong to a coarser level
      const s = n * step + drift;
      let u = uMin;
      let guard = 0;
      while (u < uMax && guard++ < 4000) {
        const p = camera.project(travel.x * s + crest.x * u, travel.y * s + crest.y * u, 0);
        if (!p || p.y > yEnd || p.y < y0 || p.x < -70 || p.x > frame.w + 70) { u += step; continue; }
        const yi = Math.round(p.y);
        const lv = level[yi];
        if (lv === undefined || lv > k) { u += step; continue; }
        const f = (p.y - horizonY) / (frame.h - horizonY);
        const wantWide = 8 + 17 * f;
        const wave = base * 2 ** Math.round(Math.log2(wantWide / (p.scale * base)));
        const ui = Math.ceil(u / wave - 1e-6);
        u = ui * wave;
        const a = camera.project(travel.x * s + crest.x * u, travel.y * s + crest.y * u, 0);
        const b = camera.project(travel.x * s + crest.x * (u + wave), travel.y * s + crest.y * (u + wave), 0);
        u += wave;
        if (!a || !b) continue;
        if (speckle(n, ui) < 0.14) continue;                    // the painter lifts the brush now and then
        const high = Math.min(10, ((base * 2 ** lv) / metresPerPx[yi]) * 0.44);
        drawScroll(ctx, a, b, high, glaze);
      }
    }
  }
}

// One wave of the running scroll between two points of a crest row.
function drawScroll(ctx, a, b, h, glaze) {
  if (b.x < a.x) { const swap = a; a = b; b = swap; }           // crests always curl the same way up
  const dx = b.x - a.x, dy = b.y - a.y;
  const w = Math.hypot(dx, dy);
  if (w < 1.5) return;
  const ux = dx / w, uy = dy / w;
  const X = (x, y) => a.x + ux * x * w + uy * y * h;
  const Y = (x, y) => a.y + uy * x * w - ux * y * h;
  ctx.strokeStyle = thin(glaze, Math.min(0.92, 0.42 + h * 0.055));
  ctx.lineWidth = Math.max(0.6, Math.min(1.7, 0.5 + h * 0.11));
  ctx.beginPath();
  if (h < 1.7) {
    ctx.moveTo(X(0.08, 0), Y(0.08, 0));
    ctx.lineTo(X(0.72, 0), Y(0.72, 0));
  } else if (h < 4.4) {
    ctx.moveTo(X(0, 0), Y(0, 0));
    ctx.quadraticCurveTo(X(0.55, 1.5), Y(0.55, 1.5), X(0.9, 0), Y(0.9, 0));
  } else {
    ctx.moveTo(X(0, 0), Y(0, 0));
    ctx.bezierCurveTo(X(0.3, 0), Y(0.3, 0), X(0.5, 0.2), Y(0.5, 0.2), X(0.56, 0.72), Y(0.56, 0.72));
    ctx.bezierCurveTo(X(0.6, 1.14), Y(0.6, 1.14), X(0.33, 1.16), Y(0.33, 1.16), X(0.3, 0.8), Y(0.3, 0.8));
    ctx.bezierCurveTo(X(0.28, 0.54), Y(0.28, 0.54), X(0.44, 0.5), Y(0.44, 0.5), X(0.45, 0.7), Y(0.45, 0.7));
    ctx.moveTo(X(0.57, 0.8), Y(0.57, 0.8));
    ctx.bezierCurveTo(X(0.72, 0.74), Y(0.72, 0.74), X(0.8, 0), Y(0.8, 0), X(1, 0), Y(1, 0));
  }
  ctx.stroke();
}

function speckle(a, b) {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

// ---- the chart painted on the water -----------------------------------------------------------

function drawChartMarks(ctx, camera, scene, theme) {
  const marks = scene.chartMarks;
  if (!marks) return;
  const glaze = theme.color.glaze;
  const grid = marks.graticuleMin * marks.minuteM;
  const box = seaBounds(camera);

  // graticule: meridians and parallels, every fifth one firmer
  for (const axis of ['x', 'y']) {
    const lo = Math.floor(box[axis][0] / grid), hi = Math.ceil(box[axis][1] / grid);
    const other = axis === 'x' ? 'y' : 'x';
    for (let i = lo; i <= hi; i++) {
      const firm = i % 5 === 0;
      const pts = [];
      for (let v = box[other][0]; v <= box[other][1]; v += 50) {
        pts.push(axis === 'x' ? seaPoint(camera, i * grid, v) : seaPoint(camera, v, i * grid));
      }
      strokeRun(ctx, pts, thin(glaze, firm ? 0.62 : 0.34), firm ? 1 : 0.7);
    }
  }

  // degree labels where the lines cross, lying on the water and turned to face the viewer
  const x0 = Math.floor(box.x[0] / grid), x1 = Math.ceil(box.x[1] / grid);
  const yLo = Math.floor(box.y[0] / grid), yHi = Math.ceil(box.y[1] / grid);
  for (let i = x0; i <= x1; i++) {
    for (let j = yLo; j <= yHi; j++) {
      const p = camera.project(i * grid, j * grid, 0);
      if (!p || p.along > 950 || p.x < -20 || p.x > camera.frame.w + 20) continue;
      const lon = (i + j) % 2 === 0;
      const minutes = lon ? marks.originLonDeg * 60 + (i * grid) / marks.minuteM : marks.originLatDeg * 60 + (j * grid) / marks.minuteM;
      const text = `${Math.floor(minutes / 60)}°${String(Math.round(minutes % 60)).padStart(2, '0')}′${lon ? 'E' : 'N'}`;
      seaText(ctx, camera, text, i * grid, j * grid, { size: 15, colour: thin(glaze, 0.78), dx: 4, dy: -4, weight: 700 });
    }
  }

  // soundings in fathoms, scattered between the lines
  const sound = 104;
  for (let i = Math.floor(box.x[0] / sound); i <= box.x[1] / sound; i++) {
    for (let j = Math.floor(box.y[0] / sound); j <= box.y[1] / sound; j++) {
      const r = speckle(i * 3.1, j * 7.7);
      if (r > 0.42) continue;
      const x = (i + 0.3 + speckle(i, j) * 0.5) * sound, y = (j + 0.25 + speckle(j, i) * 0.5) * sound;
      const p = camera.project(x, y, 0);
      if (!p || p.along > 760) continue;
      const shoal = Math.min(...scene.land.map((l) => Math.max(0, Math.hypot(l.x - x, l.y - y) - l.radiusM)));
      const depth = Math.max(2, Math.round(Math.min(8 + r * 90, shoal / 14)));
      seaText(ctx, camera, String(depth), x, y, { size: 12.5, colour: thin(glaze, 0.6), weight: 600 });
    }
  }

  drawRhumbsAndRose(ctx, camera, marks.rose, theme);
  drawCourse(ctx, camera, scene, theme);
}

function drawRhumbsAndRose(ctx, camera, rose, theme) {
  const glaze = theme.color.glaze;
  const at = (deg, r) => seaPoint(camera, rose.x + Math.sin(deg * RAD) * r, rose.y + Math.cos(deg * RAD) * r);
  // rhumb lines: sixteen winds ruled out from the rose across the whole sea
  for (let i = 0; i < 16; i++) {
    const pts = [];
    for (let r = rose.radiusM * 1.25; r < 1900; r += 60) pts.push(at(i * 22.5, r));
    strokeRun(ctx, pts, thin(glaze, i % 4 === 0 ? 0.4 : 0.22), 0.7);
  }
  const R = rose.radiusM;
  const ring = (r) => { const pts = []; for (let d = 0; d <= 360; d += 7.5) pts.push(at(d, r)); return pts; };
  const centre = seaPoint(camera, rose.x, rose.y);
  if (!centre) return;
  ctx.fillStyle = thin(theme.color.slip, 0.55);
  fillRun(ctx, ring(R));
  strokeRun(ctx, ring(R), glaze, 1.4);
  strokeRun(ctx, ring(R * 0.86), glaze, 0.7);
  for (let d = 0; d < 360; d += 11.25) strokeRun(ctx, [at(d, R * 0.86), at(d, R * (d % 45 === 0 ? 1 : 0.93))], glaze, 0.7);
  // eight points, each half glaze and half clay
  for (let i = 0; i < 8; i++) {
    const d = i * 45;
    const tip = at(d, i % 2 ? R * 0.56 : R * 0.84);
    const l = at(d - 45, R * 0.16), r = at(d + 45, R * 0.16);
    ctx.fillStyle = glaze;
    fillRun(ctx, [centre, l, tip]);
    ctx.fillStyle = theme.color.clay;
    fillRun(ctx, [centre, r, tip]);
    strokeRun(ctx, [centre, l, tip, r, centre], glaze, 0.7);
  }
  // north: a purple-red spearhead and the letter
  ctx.fillStyle = theme.color.purple;
  fillRun(ctx, [at(0, R * 1.32), at(-9, R * 1.04), at(9, R * 1.04)]);
  seaText(ctx, camera, 'N', rose.x, rose.y + R * 1.42, { size: 20, colour: glaze, weight: 700, centre: true, display: true });
}

function drawCourse(ctx, camera, scene, theme) {
  const course = scene.chartMarks.course;
  const me = scene.ships.find((s) => s.id === scene.playerId);
  if (!course || !me) return;
  const dx = course.toX - me.x, dy = course.toY - me.y;
  const far = Math.hypot(dx, dy);
  const ux = dx / far, uy = dy / far;
  ctx.strokeStyle = theme.color.glaze;
  ctx.lineCap = 'butt';
  const start = 96;
  for (let d = start + ((scene.t * 6) % 46); d < far - 40; d += 46) {
    const a = camera.project(me.x + ux * d, me.y + uy * d, 0), b = camera.project(me.x + ux * (d + 26), me.y + uy * (d + 26), 0);
    if (!a || !b || a.along > camera.horizonM * 0.97) continue;
    ctx.lineWidth = Math.max(0.8, Math.min(2.6, a.scale * 2.3));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  const lx = me.x + ux * 205, ly = me.y + uy * 205;
  seaText(ctx, camera, course.label, lx, ly, { size: 13, colour: theme.color.glaze, weight: 700, dx: 9, dy: 3 });
}

// Text lying on the water, turned to face the viewer whatever the camera's bearing.
function seaText(ctx, camera, text, x, y, o) {
  const p = camera.project(x, y, 0);
  const r = camera.project(x + camera.aside.x, y + camera.aside.y, 0);
  const d = camera.project(x - camera.ahead.x, y - camera.ahead.y, 0);
  if (!p || !r || !d || p.along > camera.horizonM * 0.9) return;
  if ((d.y - p.y) * o.size < 4.2) return;                       // too far to read: leave it out
  ctx.save();
  ctx.transform(r.x - p.x, r.y - p.y, d.x - p.x, d.y - p.y, p.x, p.y);
  ctx.font = o.display ? displayFont(o.size, o.weight || 700) : textFont(o.size, o.weight || 600);
  ctx.fillStyle = o.colour;
  ctx.textAlign = o.centre ? 'center' : 'left';
  ctx.textBaseline = o.centre ? 'middle' : 'alphabetic';
  ctx.fillText(text, o.dx || 0, o.dy || 0);
  ctx.restore();
}

// ---- land, reefs, dolphins --------------------------------------------------------------------

function drawLand(ctx, camera, land, theme, t) {
  const c = camera.project(land.x, land.y, 0);
  if (!c) return;
  const glaze = theme.color.glaze;
  const across = (a, z) => camera.project(land.x + camera.aside.x * a, land.y + camera.aside.y * a, z);
  const R = land.radiusM;

  if (land.kind === 'reef') {
    // surf rings in white, rocks in glaze, and the chart's cross marks
    ctx.strokeStyle = theme.color.white;
    ctx.lineWidth = 1.2;
    for (const r of [R * 1.05, R * 0.7]) {
      for (let d = 0; d < 360; d += 30) {
        const pts = [];
        for (let e = d; e <= d + 19; e += 6) pts.push(seaPoint(camera, land.x + Math.sin(e * RAD + t * 0.2) * r, land.y + Math.cos(e * RAD + t * 0.2) * r * 0.8));
        strokeRun(ctx, pts, theme.color.white, 1.2);
      }
    }
    ctx.fillStyle = glaze;
    for (let i = 0; i < 6; i++) {
      const a = (speckle(i, 3) - 0.5) * R * 1.5, b = (speckle(i, 9) - 0.5) * R * 0.9;
      const w = R * (0.1 + speckle(i, 5) * 0.14), h = R * (0.1 + speckle(i, 7) * 0.22);
      const base = (da) => camera.project(land.x + camera.aside.x * (a + da) + camera.ahead.x * b, land.y + camera.aside.y * (a + da) + camera.ahead.y * b, 0);
      const l = base(-w), r = base(w);
      const top = camera.project(land.x + camera.aside.x * (a + w * 0.2) + camera.ahead.x * b, land.y + camera.aside.y * (a + w * 0.2) + camera.ahead.y * b, h);
      fillRun(ctx, [l, top, r]);
    }
    seaText(ctx, camera, land.name, land.x - camera.aside.x * R * 0.9 - camera.ahead.x * R * 1.5, land.y - camera.aside.y * R * 0.9 - camera.ahead.y * R * 1.5,
      { size: 17, colour: glaze, weight: 700, display: true });
    return;
  }

  // islands and ports: a glaze skyline standing on the sea
  const pts = [across(-R, 0)];
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const hump = Math.sin(Math.PI * f) ** 0.7;
    const h = R * (0.1 + 0.16 * hump + 0.1 * speckle(land.x + i, 2) * hump) * (land.kind === 'port' ? 0.8 : 1);
    pts.push(across(-R + 2 * R * f, h));
  }
  pts.push(across(R, 0));
  ctx.fillStyle = glaze;
  fillRun(ctx, pts);
  if (land.kind === 'port') {
    // a harbour town: a columned hall, a watchtower with its beacon, and the mole
    const s = c.scale;
    const block = (a, w, h) => fillRun(ctx, [across(a, 0), across(a, h), across(a + w, h), across(a + w, 0)]);
    const top = R * 0.2;
    block(-R * 0.34, R * 0.3, top + R * 0.2);
    fillRun(ctx, [across(-R * 0.38, top + R * 0.2), across(-R * 0.19, top + R * 0.31), across(0, top + R * 0.2)]);
    block(R * 0.2, R * 0.07, top + R * 0.36);
    block(R * 0.42, R * 0.16, top + R * 0.12);
    ctx.fillStyle = theme.color.purple;
    const beacon = across(R * 0.235, top + R * 0.42);
    if (beacon) { ctx.beginPath(); ctx.arc(beacon.x, beacon.y, Math.max(1.6, s * 9), 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = theme.color.slip;
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 5; i++) {
      const a = -R * 0.31 + i * R * 0.06;
      const lo = across(a, top + R * 0.03), hi = across(a, top + R * 0.17);
      if (lo && hi) { ctx.beginPath(); ctx.moveTo(lo.x, lo.y); ctx.lineTo(hi.x, hi.y); ctx.stroke(); }
    }
  }
  const crown = across(0, R * 0.36);
  if (crown && land.name) {
    ctx.font = displayFont(10, 700);
    ctx.fillStyle = glaze;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(land.name, crown.x, Math.min(crown.y - 4, camera.horizonY - 18));
  }
}

function drawDolphin(ctx, camera, d, theme, t) {
  const p = camera.project(d.x, d.y, 0);
  if (!p) return;
  const v = bearingVector(d.headingDeg);
  const q = camera.project(d.x + v.x * 10, d.y + v.y * 10, 0);
  if (!q) return;
  const flip = q.x >= p.x ? 1 : -1;
  const phase = (d.phase + t * 0.35) % 1;
  const size = p.scale * camera.shipScale * 2.6;
  const leap = Math.sin(Math.PI * phase);
  ctx.save();
  ctx.translate(p.x + flip * (phase - 0.5) * size * 2.4, p.y - leap * size * 0.9);
  ctx.scale(flip * size, size);
  ctx.rotate((phase - 0.5) * 1.3);
  ctx.fillStyle = theme.color.glaze;
  ctx.beginPath();
  ctx.moveTo(-1.05, 0.2);
  ctx.quadraticCurveTo(-0.1, -0.95, 0.95, 0.02);
  ctx.lineTo(1.2, 0.16);
  ctx.quadraticCurveTo(0.35, -0.12, -0.7, 0.34);
  ctx.lineTo(-1.2, 0.72);
  ctx.lineTo(-0.98, 0.3);
  ctx.lineTo(-1.36, 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-0.12, -0.5);
  ctx.lineTo(-0.42, -0.92);
  ctx.lineTo(0.2, -0.42);
  ctx.fill();
  ctx.fillStyle = theme.color.clay;
  ctx.beginPath();
  ctx.arc(0.62, -0.12, 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // the white rings where it left and will meet the water
  ctx.strokeStyle = theme.color.white;
  ctx.lineWidth = 1;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(p.x + flip * side * size * 1.15, p.y + 1, size * 0.5, size * 0.16, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
}

// ---- helpers ----------------------------------------------------------------------------------

// A sea point on screen, or null when it is behind the camera or beyond the horizon.
function seaPoint(camera, x, y) {
  const p = camera.project(x, y, 0);
  return p && p.along < camera.horizonM * 0.985 && p.depth > 30 ? p : null;
}

// The east-north box of sea the camera can see.
function seaBounds(camera) {
  const { frame, eye, ahead, aside, horizonM, focal } = camera;
  const wide = (horizonM * frame.w * 0.56) / focal;
  const pts = [camera.seaAt(-80, frame.h + 40), camera.seaAt(frame.w + 80, frame.h + 40),
    { x: eye.x + ahead.x * horizonM - aside.x * wide, y: eye.y + ahead.y * horizonM - aside.y * wide },
    { x: eye.x + ahead.x * horizonM + aside.x * wide, y: eye.y + ahead.y * horizonM + aside.y * wide }].filter(Boolean);
  return {
    x: [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x))],
    y: [Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))],
  };
}

// Stroke a list of screen points, lifting the pen over any that are null.
function strokeRun(ctx, pts, colour, width) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  let down = false;
  for (const p of pts) {
    if (!p) { down = false; continue; }
    if (down) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
    down = true;
  }
  ctx.stroke();
}

function fillRun(ctx, pts) {
  if (pts.some((p) => !p)) return;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
}
