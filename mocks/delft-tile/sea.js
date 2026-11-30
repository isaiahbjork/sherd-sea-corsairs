// The sea as a wall of tin-glazed tiles: glazed (charted) tiles carry cobalt wave brushwork, soundings and
// corner motifs; tiles never seen stay blank white. The tile joints are the chart's graticule.
// Also here: sky, horizon, land, the compass-rose tile, the course line and wakes.

import { wash, font, hash2 } from './theme.js';
import { compassVector } from './camera.js';

const RAD = Math.PI / 180;

/** Paint the whole sea plane, far to near: blank joints, glazed tiles, brushwork, chart marks. */
export function drawSea(ctx, camera, scene, theme) {
  const c = theme.color, tiles = scene.tiles, size = tiles.sizeM;
  ctx.fillStyle = c.glaze;
  ctx.fillRect(0, camera.horizonY, camera.view.w, camera.view.h - camera.horizonY);

  drawBlankJoints(ctx, camera, tiles, theme);

  const glazed = visibleGlazedTiles(camera, tiles);
  for (const t of glazed) {                                   // the wash: thin cobalt pooled on each tile
    ctx.beginPath();
    ctx.moveTo(t.q[0].x, t.q[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(t.q[i].x, t.q[i].y);
    ctx.closePath();
    ctx.fillStyle = wash(c.cobaltPale, 0.5 + 0.26 * t.h);
    ctx.fill();
  }
  drawWaveBrushwork(ctx, camera, scene, theme, glazed);
  for (const t of glazed) {                                   // the joints between glazed tiles
    ctx.beginPath();
    ctx.moveTo(t.q[0].x, t.q[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(t.q[i].x, t.q[i].y);
    ctx.closePath();
    ctx.strokeStyle = wash(c.glaze, 0.95);
    ctx.lineWidth = Math.min(1.8, Math.max(0.5, t.scale * 0.34));
    ctx.stroke();
    ctx.strokeStyle = wash(c.cobaltMid, 0.5);
    ctx.lineWidth = Math.min(0.8, Math.max(0.3, t.scale * 0.12));
    ctx.stroke();
  }
  for (const t of glazed) if (t.scale > 1.25) drawCornerMotifs(ctx, camera, t, size, theme);

  drawGraticule(ctx, camera, tiles, theme);
  drawSoundings(ctx, camera, scene, theme, glazed);
  drawRoseTile(ctx, camera, tiles.rose, theme);
  for (const land of scene.land) if (land.kind === 'reef') drawSandbank(ctx, camera, land, theme);
  drawCourseLine(ctx, camera, scene, theme);
  drawHorizon(ctx, camera, theme);
}

/** True when the tile (ix, iy) has been seen from the ship's track, with a ragged, tile-by-tile edge. */
export function isGlazed(tiles, ix, iy) {
  const s = tiles.sizeM, x = (ix + 0.5) * s, y = (iy + 0.5) * s;
  let best = Infinity;
  for (let i = 0; i < tiles.track.length - 1; i++) {
    const [ax, ay] = tiles.track[i], [bx, by] = tiles.track[i + 1];
    const dx = bx - ax, dy = by - ay;
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - ax - dx * k, y - ay - dy * k));
  }
  return best <= tiles.sightM * (0.8 + 0.34 * hash2(ix, iy));
}

/** Pale sky of glaze with brushed cobalt clouds and a few birds. */
export function drawSky(ctx, camera, scene, theme) {
  const c = theme.color, w = camera.view.w, hy = camera.horizonY;
  ctx.fillStyle = c.glaze;
  ctx.fillRect(0, 0, w, hy + 1);
  const g = ctx.createLinearGradient(0, 0, 0, hy);
  g.addColorStop(0, wash(c.cobaltPale, 0.5));
  g.addColorStop(0.75, wash(c.cobaltPale, 0.08));
  g.addColorStop(1, wash(c.cobaltPale, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, hy);

  const clouds = [[-30, 62, 1.1], [-17, 34, 0.8], [-6, 78, 0.9], [9, 30, 1.0], [19, 70, 1.2], [29, 40, 0.9], [38, 66, 1.0], [-44, 44, 1.0], [52, 30, 1.1]];
  const centreX = camera.project(camera.eye.x + camera.forward.x * 1e5, camera.eye.y + camera.forward.y * 1e5, 0).x;
  clouds.forEach(([bearing, lift, k], i) => {
    const drift = scene.t * 0.02;
    const x = centreX + camera.focal * Math.tan((bearing + drift) * RAD);
    paintCloud(ctx, x, hy - lift, 46 * k, theme, i);
  });
  ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1; ctx.lineCap = 'round';
  [[-13, 52], [-11.6, 57], [-10.6, 50], [23, 26], [24.4, 30], [13, 58]].forEach(([bearing, lift], i) => {
    const x = centreX + camera.focal * Math.tan(bearing * RAD), y = hy - lift + Math.sin(scene.t * 1.3 + i) * 1.2;
    const flap = 2.2 + Math.sin(scene.t * 6 + i * 2) * 0.9;
    ctx.beginPath();
    ctx.moveTo(x - 4, y - flap); ctx.quadraticCurveTo(x - 1.5, y - flap - 1, x, y); ctx.quadraticCurveTo(x + 1.5, y - flap - 1, x + 4, y - flap);
    ctx.stroke();
  });
}

/** Low coasts on the horizon: dunes, and for a port a church spire, gabled houses and a windmill. */
export function drawLand(ctx, camera, scene, theme) {
  const c = theme.color;
  for (const land of scene.land) {
    if (land.kind === 'reef') continue;
    const p = camera.project(land.x, land.y, 0);
    if (!p) continue;
    const half = Math.max(26, land.radiusM * p.scale * camera.farMagnify(p.scale * 2.2)), base = p.y, x0 = p.x - half;
    const top = (f) => base - (3.2 + 2.6 * Math.sin(f * 9.4 + land.x) + 1.6 * Math.sin(f * 23 + 1)) * Math.sin(Math.PI * f) ** 0.6;
    ctx.beginPath();
    ctx.moveTo(x0, base);
    for (let i = 0; i <= 40; i++) ctx.lineTo(x0 + (2 * half * i) / 40, top(i / 40));
    ctx.lineTo(x0 + 2 * half, base);
    ctx.closePath();
    ctx.fillStyle = wash(c.cobaltMid, 0.55); ctx.fill();
    ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.fillStyle = c.cobaltDeep;
    const at = (f) => [x0 + 2 * half * f, top(f)];
    if (land.kind === 'port') {
      const [sx, sy] = at(0.4);                                // church: nave and spire
      ctx.fillRect(sx - 4, sy - 5, 9, 6);
      ctx.beginPath(); ctx.moveTo(sx - 2.2, sy - 5); ctx.lineTo(sx, sy - 17); ctx.lineTo(sx + 2.2, sy - 5); ctx.fill();
      for (const f of [0.5, 0.56, 0.61, 0.3, 0.25]) {            // stepped gables
        const [hx, hyy] = at(f);
        ctx.fillRect(hx - 2.5, hyy - 4, 5, 5); ctx.fillRect(hx - 1.3, hyy - 6, 2.6, 2);
      }
      const [mx, my] = at(0.74);                               // windmill
      ctx.beginPath(); ctx.moveTo(mx - 3, my + 1); ctx.lineTo(mx - 1.6, my - 8); ctx.lineTo(mx + 1.6, my - 8); ctx.lineTo(mx + 3, my + 1); ctx.fill();
      ctx.lineWidth = 0.9; ctx.strokeStyle = c.cobaltDeep;
      const turn = scene.t * 0.5;
      for (let k = 0; k < 4; k++) {
        const a = turn + (k * Math.PI) / 2;
        ctx.beginPath(); ctx.moveTo(mx, my - 8.5); ctx.lineTo(mx + Math.cos(a) * 7.5, my - 8.5 + Math.sin(a) * 7.5); ctx.stroke();
      }
    } else {
      const [bx, by] = at(0.6);                                // a beacon on the island
      ctx.fillRect(bx - 0.8, by - 9, 1.6, 9); ctx.fillRect(bx - 2.2, by - 11, 4.4, 2.6);
    }
    ctx.font = font(10.5, theme.font.display, 400, true);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = c.cobaltDeep;
    ctx.fillText(titleCase(land.name), p.x, base + 12);
  }
}

/** Foam behind a ship under way: a white road with cobalt rims, widening and thinning astern. */
export function drawWake(ctx, camera, ship, theme, env) {
  const c = theme.color;
  const here = camera.project(ship.x, ship.y, 0);
  if (!here) return;
  const k = env.shipScale * camera.farMagnify(here.scale * env.shipScale);
  const len = env.hullLenM * k, f = compassVector(ship.headingDeg), r = compassVector(ship.headingDeg + 90);
  const reach = len * (1.4 + ship.speedKn * 0.42), n = 14;
  const edge = (i, side) => {
    const s = i / n, back = len * 0.42 + reach * s, half = len * (0.07 + 0.3 * s) * side;
    const wob = Math.sin(i * 1.9 + env.t * 2 + side) * len * 0.012;
    return camera.project(ship.x - f.x * back + r.x * (half + wob), ship.y - f.y * back + r.y * (half + wob), 0);
  };
  for (let i = 0; i < n; i++) {
    const a = edge(i, -1), b = edge(i, 1), d = edge(i + 1, 1), e = edge(i + 1, -1);
    if (!a || !b || !d || !e) continue;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.lineTo(e.x, e.y); ctx.closePath();
    ctx.fillStyle = wash(c.glaze, 0.92 * (1 - i / n) ** 0.8); ctx.fill();
  }
  if (here.scale * k < 1.6) return;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {                                // rims
    ctx.beginPath();
    for (let i = 0; i <= n; i++) { const p = edge(i, side * 1.06); if (p) i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
    ctx.strokeStyle = wash(c.cobaltDeep, 0.62); ctx.lineWidth = Math.max(0.7, here.scale * 0.25); ctx.stroke();
  }
  for (let i = 1; i < n * 3; i++) {                            // churned water: short cobalt commas across the road
    const s = i / (n * 3), back = len * 0.44 + reach * s * 0.9, half = len * (0.06 + 0.26 * s);
    const off = (hash2(i, 7) - 0.5) * 2 * half, w = half * (0.25 + 0.3 * hash2(i, 3));
    const a = camera.project(ship.x - f.x * back + r.x * (off - w), ship.y - f.y * back + r.y * (off - w), 0);
    const m = camera.project(ship.x - f.x * (back - len * 0.03) + r.x * off, ship.y - f.y * (back - len * 0.03) + r.y * off, 0);
    const b = camera.project(ship.x - f.x * back + r.x * (off + w), ship.y - f.y * back + r.y * (off + w), 0);
    if (!a || !b || !m) continue;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(m.x, m.y, b.x, b.y);
    ctx.strokeStyle = wash(i % 3 ? c.cobaltMid : c.cobaltDeep, 0.75 * (1 - s)); ctx.lineWidth = Math.max(0.6, m.scale * 0.2 * (1 - s * 0.5)); ctx.stroke();
  }
  for (const side of [-1, 1]) {                                // bow wave: white curls with a cobalt rim
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const s = i / 8, fwd = len * (0.5 - 0.62 * s), out = len * (0.03 + 0.16 * s ** 0.7) * side;
      const p = camera.project(ship.x + f.x * fwd + r.x * out, ship.y + f.y * fwd + r.y * out, 0);
      if (p) i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
    }
    ctx.strokeStyle = wash(c.glaze, 0.95); ctx.lineWidth = Math.max(1.2, here.scale * 0.75); ctx.stroke();
    ctx.strokeStyle = wash(c.cobaltDeep, 0.6); ctx.lineWidth = Math.max(0.5, here.scale * 0.16); ctx.stroke();
  }
}

// ---------------------------------------------------------------- tiles

/** Every glazed tile in view, far to near, with its four projected corners. */
function visibleGlazedTiles(camera, tiles) {
  const s = tiles.sizeM, reach = tiles.sightM * 1.2;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of tiles.track) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const out = [], w = camera.view.w, h = camera.view.h;
  for (let ix = Math.floor((x0 - reach) / s); ix <= Math.ceil((x1 + reach) / s); ix++) {
    for (let iy = Math.floor((y0 - reach) / s); iy <= Math.ceil((y1 + reach) / s); iy++) {
      if (!isGlazed(tiles, ix, iy)) continue;
      const q = [camera.project(ix * s, iy * s), camera.project((ix + 1) * s, iy * s), camera.project((ix + 1) * s, (iy + 1) * s), camera.project(ix * s, (iy + 1) * s)];
      if (q.some((p) => !p)) continue;
      const minX = Math.min(...q.map((p) => p.x)), maxX = Math.max(...q.map((p) => p.x));
      const minY = Math.min(...q.map((p) => p.y)), maxY = Math.max(...q.map((p) => p.y));
      if (maxX < -4 || minX > w + 4 || maxY < 0 || minY > h + 4) continue;
      const mid = camera.project((ix + 0.5) * s, (iy + 0.5) * s);
      out.push({ ix, iy, q, h: hash2(ix, iy), scale: mid.scale, depth: mid.depth });
    }
  }
  return out.sort((a, b) => b.depth - a.depth);
}

/** Wave brushwork: rows of thick-and-thin cobalt arcs with a white echo, drifting with the swell. */
function drawWaveBrushwork(ctx, camera, scene, theme, glazed) {
  const c = theme.color, s = scene.tiles.sizeM;
  const crest = compassVector(scene.swell.fromDeg + 90), run = compassVector(scene.swell.fromDeg + 180);
  const stepA = 11.5, stepB = 6.4, drift = (scene.t * 1.4) % stepB;
  ctx.lineCap = 'round';
  for (const t of glazed) {
    if (t.scale < 0.55) continue;
    const corners = [[t.ix * s, t.iy * s], [(t.ix + 1) * s, t.iy * s], [(t.ix + 1) * s, (t.iy + 1) * s], [t.ix * s, (t.iy + 1) * s]];
    const as = corners.map(([x, y]) => (x * crest.x + y * crest.y) / stepA), bs = corners.map(([x, y]) => (x * run.x + y * run.y - drift) / stepB);
    for (let b = Math.floor(Math.min(...bs)); b <= Math.ceil(Math.max(...bs)); b++) {
      if (t.scale < 1.1 && b % 2) continue;
      for (let a = Math.floor(Math.min(...as)) - 1; a <= Math.ceil(Math.max(...as)); a++) {
        const j1 = hash2(a, b), j2 = hash2(b, a + 91);
        const ca = (a + (b % 2 ? 0.5 : 0) + (j1 - 0.5) * 0.5) * stepA, cb = (b + (j2 - 0.5) * 0.5) * stepB + drift;
        const x = crest.x * ca + run.x * cb, y = crest.y * ca + run.y * cb;
        if (x < t.ix * s || x >= (t.ix + 1) * s || y < t.iy * s || y >= (t.iy + 1) * s) continue;
        const half = 3.3 + 2.6 * j2, arch = 1.1 + 1.2 * j1;
        const at = (u, lift) => camera.project(x + crest.x * u * half + run.x * (arch * (1 - u * u) + lift), y + crest.y * u * half + run.y * (arch * (1 - u * u) + lift), 0);
        const pts = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => at(u, 0));
        if (pts.some((p) => !p)) continue;
        const w = pts[2].scale * (0.42 + 0.3 * j1);
        ctx.strokeStyle = j1 > 0.7 ? c.cobaltDeep : wash(c.cobaltMid, 0.9);
        for (let i = 0; i < 5; i++) {                          // thick in the belly of the stroke, thin at the lift
          ctx.lineWidth = Math.max(0.35, w * [0.45, 0.9, 1, 0.7, 0.3][i]);
          ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[i + 1].x, pts[i + 1].y); ctx.stroke();
        }
        if (t.scale > 1.3 && j2 > 0.25) {                      // the white of the glaze left as foam under the crest
          const e0 = at(-0.7, -1.5), e1 = at(0, -1.25), e2 = at(0.75, -1.5);
          if (e0 && e1 && e2) {
            ctx.strokeStyle = wash(c.glaze, 0.95); ctx.lineWidth = Math.max(0.5, w * 0.7);
            ctx.beginPath(); ctx.moveTo(e0.x, e0.y); ctx.quadraticCurveTo(e1.x, e1.y, e2.x, e2.y); ctx.stroke();
          }
        }
      }
    }
  }
}

/** The corner motif of a Delft tile: a dot at each corner with three short legs into the tile. */
function drawCornerMotifs(ctx, camera, t, s, theme) {
  ctx.strokeStyle = theme.color.cobaltDeep; ctx.fillStyle = theme.color.cobaltDeep; ctx.lineCap = 'round';
  for (const [cx, cy, dx, dy] of [[0, 0, 1, 1], [1, 0, -1, 1], [1, 1, -1, -1], [0, 1, 1, -1]]) {
    const ox = (t.ix + cx) * s, oy = (t.iy + cy) * s, base = Math.atan2(dy, dx);
    const p = (ang, len) => camera.project(ox + Math.cos(ang) * len * s, oy + Math.sin(ang) * len * s, 0);
    const dot = [p(base - 0.78, 0.055), p(base, 0.075), p(base + 0.78, 0.055), p(base, 0)];
    if (dot.some((q) => !q)) continue;
    ctx.beginPath(); ctx.moveTo(dot[3].x, dot[3].y); ctx.lineTo(dot[0].x, dot[0].y); ctx.quadraticCurveTo(dot[1].x, dot[1].y, dot[2].x, dot[2].y); ctx.closePath(); ctx.fill();
    ctx.lineWidth = Math.max(0.45, t.scale * 0.2);
    for (const [turn, len] of [[0, 0.19], [-0.5, 0.14], [0.5, 0.14]]) {
      const a = p(base + turn, 0.09), b = p(base + turn, len);
      if (!a || !b) continue;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
}

/** Joints of the blank, unglazed tiles: faint cobalt hairlines that thin out toward the horizon. */
function drawBlankJoints(ctx, camera, tiles, theme) {
  const s = tiles.sizeM, eye = camera.eye, colour = theme.color.cobaltMid;
  const levels = [[1, 560, 0.34], [2, 1100, 0.3], [4, 2600, 0.26], [16, 9000, 0.22]];
  for (const [every, reach, alpha] of levels) {
    const i0 = Math.ceil((eye.x - reach) / (s * every)), i1 = Math.floor((eye.x + reach) / (s * every));
    for (let i = i0; i <= i1; i++) fadedSeaLine(ctx, camera, i * s * every, eye.y - reach, i * s * every, eye.y + reach, reach, colour, alpha);
    const j0 = Math.ceil((eye.y - reach) / (s * every)), j1 = Math.floor((eye.y + reach) / (s * every));
    for (let j = j0; j <= j1; j++) fadedSeaLine(ctx, camera, eye.x - reach, j * s * every, eye.x + reach, j * s * every, reach, colour, alpha);
  }
}

/** A line on the sea whose ink runs out with distance from the eye. */
function fadedSeaLine(ctx, camera, x1, y1, x2, y2, reach, colour, alpha) {
  const eye = camera.eye, dx = x2 - x1, dy = y2 - y1;
  const k = Math.max(0, Math.min(1, ((eye.x - x1) * dx + (eye.y - y1) * dy) / (dx * dx + dy * dy)));
  const mx = x1 + dx * k, my = y1 + dy * k;
  const ink = (x, y) => alpha * Math.max(0, 1 - Math.hypot(x - eye.x, y - eye.y) / reach);
  for (const [ax, ay, bx, by] of [[x1, y1, mx, my], [mx, my, x2, y2]]) {
    if (Math.hypot(bx - ax, by - ay) < 1) continue;
    const seg = camera.seaSegment(ax, ay, bx, by);
    if (!seg) continue;
    const [a, b] = seg;
    if (Math.max(a.y, b.y) < camera.horizonY || (a.x < 0 && b.x < 0) || (a.x > camera.view.w && b.x > camera.view.w)) continue;
    const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    g.addColorStop(0, wash(colour, ink(ax, ay))); g.addColorStop(1, wash(colour, ink(bx, by)));
    ctx.strokeStyle = g; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}

// ---------------------------------------------------------------- chart marks on the water

/** Every `majorEvery`-th joint is a graticule line, labelled in degrees and minutes laid flat on the sea. */
function drawGraticule(ctx, camera, tiles, theme) {
  const c = theme.color, s = tiles.sizeM, step = s * tiles.majorEvery, eye = camera.eye, reach = 1500;
  for (let i = Math.ceil((eye.x - reach) / step); i <= Math.floor((eye.x + reach) / step); i++)
    fadedSeaLine(ctx, camera, i * step, eye.y - reach, i * step, eye.y + reach, reach, c.cobaltDeep, 0.62);
  for (let j = Math.ceil((eye.y - reach) / step); j <= Math.floor((eye.y + reach) / step); j++)
    fadedSeaLine(ctx, camera, eye.x - reach, j * step, eye.x + reach, j * step, reach, c.cobaltDeep, 0.62);

  const minutes = (base, n) => { const total = base.deg * 60 + base.min + n; return `${Math.floor(total / 60)}°${String(((total % 60) + 60) % 60).padStart(2, '0')}′`; };
  const span = 420;
  for (let i = Math.ceil((eye.x - span) / s); i <= Math.floor((eye.x + span) / s); i++) {
    for (let j = Math.ceil((eye.y - span) / s); j <= Math.floor((eye.y + span) / s); j++) {
      const onLat = j % tiles.majorEvery === 0 && ((i % 4) + 4) % 4 === ((((j / tiles.majorEvery) % 2) + 2) % 2 ? 3 : 1);
      const onLon = i % tiles.majorEvery === 0 && ((j % 8) + 8) % 8 === ((((i / tiles.majorEvery) % 2) + 2) % 2 ? 6 : 2);
      if (onLat) seaText(ctx, camera, minutes(tiles.north, j / tiles.majorEvery) + 'N', (i + 0.5) * s, j * s, 0, 1.2, 9.5, theme, c.cobaltDeep);
      if (onLon) seaText(ctx, camera, minutes(tiles.east, i / tiles.majorEvery) + 'E', i * s, (j + 0.5) * s, 1.4, 0, 9.5, theme, c.cobaltDeep);
    }
  }
}

/** Lettering laid flat on the water, facing the reader, about `px` pixels tall where it lies. */
function seaText(ctx, camera, text, x, y, right, away, px, theme, colour, italic = false) {
  const o = camera.project(x, y, 0);
  if (!o || o.y < camera.horizonY + 6 || o.x < -60 || o.x > camera.view.w + 60 || o.y > camera.view.h + 20) return;
  const toward = camera.project(x - camera.forward.x, y - camera.forward.y, 0);
  if (!toward) return;
  const pxPerMetreTall = Math.hypot(toward.x - o.x, toward.y - o.y);
  const sizeM = Math.min(7.2, px / pxPerMetreTall);
  if (sizeM * pxPerMetreTall < 4.6) return;
  camera.onSea(ctx, x + camera.right.x * right - camera.forward.x * -away, y + camera.right.y * right - camera.forward.y * -away, camera.readingDeg, () => {
    ctx.font = font(sizeM, italic ? theme.font.display : theme.font.text, italic ? 400 : 700, italic);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = colour;
    ctx.fillText(text, 0, 0);
  });
}

/** Depth soundings in fathoms on some glazed tiles, shoaling toward the sandbanks. */
function drawSoundings(ctx, camera, scene, theme, glazed) {
  const s = scene.tiles.sizeM;
  for (const t of glazed) {
    if (hash2(t.ix + 40, t.iy - 17) > 0.3 || t.scale < 1.2) continue;
    const x = (t.ix + 0.3 + 0.4 * hash2(t.iy, t.ix)) * s, y = (t.iy + 0.5) * s;
    let shoal = 1;
    for (const land of scene.land) if (land.kind === 'reef') shoal = Math.min(shoal, Math.hypot(x - land.x, y - land.y) / (land.radiusM * 5));
    const fathoms = Math.max(1, Math.round((3 + 9 * hash2(t.ix * 3, t.iy * 5)) * Math.min(1, shoal)));
    seaText(ctx, camera, String(fathoms), x, y, 0, 0, 10.5, theme, theme.color.cobaltDeep, true);
  }
}

/** A compass rose painted on one tile, with rhumb lines running out over its neighbours. */
function drawRoseTile(ctx, camera, rose, theme) {
  const c = theme.color;
  const at = (bearing, r) => { const v = compassVector(bearing); return camera.project(rose.x + v.x * r, rose.y + v.y * r, 0); };
  if (!at(0, 0)) return;
  for (let k = 0; k < 16; k++) {                                // rhumb lines
    const v = compassVector(k * 22.5), far = rose.radiusM * (k % 2 ? 6 : 9.5);
    const seg = camera.seaSegment(rose.x + v.x * rose.radiusM * 1.1, rose.y + v.y * rose.radiusM * 1.1, rose.x + v.x * far, rose.y + v.y * far);
    if (!seg) continue;
    const g = ctx.createLinearGradient(seg[0].x, seg[0].y, seg[1].x, seg[1].y);
    g.addColorStop(0, wash(c.cobaltDeep, 0.6)); g.addColorStop(1, wash(c.cobaltDeep, 0));
    ctx.strokeStyle = g; ctx.lineWidth = k % 4 ? 0.6 : 0.9;
    ctx.beginPath(); ctx.moveTo(seg[0].x, seg[0].y); ctx.lineTo(seg[1].x, seg[1].y); ctx.stroke();
  }
  const ring = (r, fill, stroke, lw) => {
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) { const p = at(i * 7.5, r); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke();
  };
  ring(rose.radiusM, c.glaze, c.cobaltDeep, 1.4);
  ring(rose.radiusM * 0.86, null, c.cobaltMid, 0.7);
  ring(rose.radiusM * 0.36, wash(c.cobaltPale, 0.6), c.cobaltDeep, 0.6);
  const point = (bearing, len, width, colour) => {
    const tip = at(bearing, len), l = at(bearing - 90, width), r = at(bearing + 90, width), o = at(0, 0);
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(l.x, l.y); ctx.lineTo(o.x, o.y); ctx.closePath(); ctx.fillStyle = colour; ctx.fill();
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(r.x, r.y); ctx.lineTo(o.x, o.y); ctx.closePath(); ctx.fillStyle = c.glaze; ctx.fill();
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(l.x, l.y); ctx.lineTo(o.x, o.y); ctx.lineTo(r.x, r.y); ctx.closePath();
    ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 0.7; ctx.stroke();
  };
  for (let k = 0; k < 8; k++) point(22.5 + k * 45, rose.radiusM * 0.5, rose.radiusM * 0.07, c.cobaltPale);
  for (let k = 0; k < 4; k++) point(45 + k * 90, rose.radiusM * 0.66, rose.radiusM * 0.1, c.cobaltMid);
  for (let k = 0; k < 4; k++) point(k * 90, rose.radiusM * 0.84, rose.radiusM * 0.13, c.cobaltDeep);
  const north = compassVector(0);
  seaText(ctx, camera, 'N', rose.x + north.x * rose.radiusM * 1.08, rose.y + north.y * rose.radiusM * 1.08, 0, 0, 11, theme, c.cobaltDeep);
}

/** A drying sandbank as a chart draws it: a dotted contour, stippled sand, breakers on its edge. */
function drawSandbank(ctx, camera, land, theme) {
  const c = theme.color;
  const rim = (deg, k = 1) => {
    const r = land.radiusM * k * (0.72 + 0.2 * Math.sin(deg * RAD * 2 + 0.6) + 0.12 * Math.sin(deg * RAD * 5));
    return camera.project(land.x + Math.sin(deg * RAD) * r * 1.5, land.y + Math.cos(deg * RAD) * r * 0.8, 0);
  };
  const o = camera.project(land.x, land.y, 0);
  if (!o) return;
  const trace = (k) => { ctx.beginPath(); for (let d = 0; d <= 360; d += 10) { const p = rim(d, k); if (!p) return false; d ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.closePath(); return true; };
  if (!trace(1.35)) return;
  ctx.fillStyle = wash(c.cobaltPale, 0.55); ctx.fill();
  ctx.strokeStyle = wash(c.glaze, 0.95); ctx.lineWidth = 1.6; ctx.stroke();
  trace(1);
  ctx.fillStyle = c.glaze; ctx.fill();
  ctx.setLineDash([1.2, 2.4]); ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1.1; ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = c.cobaltDeep;
  for (let i = 0; i < 70; i++) {
    const p = rim(hash2(i, 5) * 360, Math.sqrt(hash2(i, 9)) * 0.9);
    if (p) ctx.fillRect(p.x, p.y, 0.9, 0.9);
  }
  ctx.font = font(10.5, theme.font.display, 400, true);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = c.cobaltDeep;
  ctx.fillText(`${titleCase(land.name)} · dries`, o.x, o.y + land.radiusM * o.scale * 0.42 + 13);
}

/** The dashed course line from the player's bow toward the port she is steering for. */
function drawCourseLine(ctx, camera, scene, theme) {
  const ch = scene.chart, port = ch.ports.find((p) => p.name === ch.course.toPort);
  const ship = scene.ships.find((sh) => sh.id === scene.playerId);
  if (!port || !ship) return;
  const dx = (port.col + 0.5 - ch.playerCol) * ch.cellM, dy = -(port.row + 0.5 - ch.playerRow) * ch.cellM, d = Math.hypot(dx, dy);
  const ux = dx / d, uy = dy / d;
  ctx.strokeStyle = theme.color.cobaltDeep; ctx.lineCap = 'butt';
  for (let m = 44; m < Math.min(d, 900); m += 15) {
    const seg = camera.seaSegment(ship.x + ux * m, ship.y + uy * m, ship.x + ux * (m + 8.5), ship.y + uy * (m + 8.5));
    if (!seg) continue;
    ctx.lineWidth = Math.max(0.7, Math.min(2.2, seg[0].scale * 0.5));
    ctx.beginPath(); ctx.moveTo(seg[0].x, seg[0].y); ctx.lineTo(seg[1].x, seg[1].y); ctx.stroke();
  }
}

/** A firm cobalt horizon: one loaded stroke and a thin echo under it. */
function drawHorizon(ctx, camera, theme) {
  const c = theme.color, y = camera.horizonY, w = camera.view.w;
  ctx.strokeStyle = c.cobaltDeep; ctx.lineWidth = 1.8; ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  ctx.strokeStyle = wash(c.cobaltMid, 0.55); ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(0, y + 3); ctx.lineTo(w, y + 3); ctx.stroke();
  const g = ctx.createLinearGradient(0, y, 0, y + 16);
  g.addColorStop(0, wash(c.cobaltPale, 0.5)); g.addColorStop(1, wash(c.cobaltPale, 0));
  ctx.fillStyle = g; ctx.fillRect(0, y + 1, w, 16);
}

/** A Delft cloud: a scalloped cobalt outline over a flat base, with wash pooled low in it. */
function paintCloud(ctx, x, y, width, theme, seed) {
  const c = theme.color, bumps = 4 + (seed % 2), w = width / bumps;
  ctx.beginPath();
  ctx.moveTo(x - width / 2, y);
  for (let i = 0; i < bumps; i++) {
    const bx = x - width / 2 + i * w, lift = w * (0.55 + 0.5 * Math.sin((i + 0.5) / bumps * Math.PI)) * (0.8 + 0.4 * hash2(seed, i));
    ctx.bezierCurveTo(bx + w * 0.05, y - lift, bx + w * 0.95, y - lift, bx + w, y - (i === bumps - 1 ? 0 : w * 0.12));
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(0, y - width * 0.3, 0, y);
  g.addColorStop(0, wash(c.glaze, 0.9)); g.addColorStop(1, wash(c.cobaltPale, 0.75));
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = wash(c.cobaltMid, 0.9); ctx.lineWidth = 1; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = wash(c.cobaltMid, 0.6); ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(x - width * 0.3, y + 3); ctx.lineTo(x + width * 0.36, y + 3); ctx.stroke();
}

function titleCase(name) {
  return name.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase());
}
