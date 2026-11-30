// Ships as black-figure silhouettes: simple 3D models (hull stations, masts, yards, sails as curved
// patches, flag) pushed through the camera, so any class can be drawn at any heading and heel.

import { shipOnSwell } from '../sim/swell.js';
import { thin, factionMark } from './palette.js';

const RAD = Math.PI / 180;

// Draw one ship. `sea` carries what the ship feels: { wind, t } and, optionally, silhouette: true|false.
export function drawShip(ctx, camera, ship, theme, sea = {}) {
  const cls = SHIP_CLASSES[ship.cls] || SHIP_CLASSES.sloop;
  const here = camera.project(ship.x, ship.y, 0);
  if (!here) return;
  const wind = sea.wind || { fromDeg: ship.headingDeg - 90 };
  const t = sea.t || 0;
  const px = here.scale * camera.shipScale;                 // screen pixels per metre of ship
  const far = here.along > camera.horizonM * 0.55;
  const silhouette = sea.silhouette === undefined ? far : sea.silhouette;
  // She rides the swell: the crests passing under her lift and pitch her, and never turn her head.
  const ride = sea.swell ? shipOnSwell(sea.swell, ship, cls.length, t, camera.shipScale) : null;
  const place = shipFrame(ship, camera.shipScale, t, ride);
  const to = (p) => { const w = place(p[0], p[1], p[2]); return camera.project(w[0], w[1], w[2]); };
  const view = sidesSeen(camera, ship);
  const rig = trimFor(wind, ship);
  const pen = { ctx, to, px, theme, silhouette, mark: factionMark(ship.faction), t, ship, cls };

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (here.along > camera.horizonM * 0.9) {                 // hull-down: the sea hides what is below the horizon
    ctx.beginPath();
    ctx.rect(0, 0, camera.frame.w, camera.horizonY + 1);
    ctx.clip();
  }
  drawHull(pen, view);
  const parts = riggingParts(pen, rig, wind, place, camera);
  parts.sort((a, b) => b.along - a.along);
  for (const part of parts) part.draw();
  ctx.restore();
}

// The classes: every one a different shape. Lengths in metres; station = [along hull -0.5..0.5,
// half-beam 0..1, rail height]; mast x is a fraction of length from midships; sail heights are
// fractions of the mast.
export const SHIP_CLASSES = {
  sloop: {
    label: 'SLOOP', note: 'one mast, gaff and jibs', length: 21, beam: 6.6, waterline: 0.82, gunsPerSide: 4,
    stations: [[-0.5, 0.55, 3.4], [-0.38, 0.86, 3.1], [-0.1, 1, 2.6], [0.2, 0.92, 2.6], [0.38, 0.6, 2.9], [0.5, 0.05, 3.5]],
    bowsprit: { length: 9, rise: 0.22 },
    masts: [
      { x: 0.12, height: 25, rake: 0.05, sails: [
        { kind: 'gaff', boomZ: 0.2, gaffZ: 0.68, boom: 14, gaff: 8.5 },
        { kind: 'square', hi: 0.97, lo: 0.75, head: 5.5, foot: 8, set: 0.6 } ] },
    ],
    jibs: [{ out: 1, hi: 0.9 }, { out: 0.5, hi: 0.66 }],
  },
  brigantine: {
    label: 'BRIGANTINE', note: 'square fore, gaff main', length: 30, beam: 8.6, waterline: 0.82, gunsPerSide: 7, sternWindows: 3,
    stations: [[-0.5, 0.6, 5.0], [-0.4, 0.88, 4.7], [-0.22, 1, 3.7], [0.1, 1, 3.4], [0.3, 0.86, 3.6], [0.42, 0.55, 4.0], [0.5, 0.05, 4.6]],
    bowsprit: { length: 12, rise: 0.26 },
    masts: [
      { x: 0.2, height: 27, rake: 0.03, sails: [
        { kind: 'square', hi: 0.5, lo: 0.21, head: 13.5, foot: 14.5 },
        { kind: 'square', hi: 0.78, lo: 0.52, head: 10, foot: 13 },
        { kind: 'square', hi: 0.97, lo: 0.8, head: 7, foot: 9.6, set: 0.9 } ] },
      { x: -0.17, height: 30, rake: 0.05, sails: [
        { kind: 'gaff', boomZ: 0.2, gaffZ: 0.56, boom: 16, gaff: 9.5 },
        { kind: 'square', hi: 0.85, lo: 0.6, head: 8.5, foot: 11.5, emblem: true },
        { kind: 'square', hi: 0.99, lo: 0.87, head: 6, foot: 8, set: 0.9 } ] },
    ],
    jibs: [{ out: 1, hi: 0.86 }, { out: 0.55, hi: 0.62 }],
  },
  xebec: {
    label: 'XEBEC', note: 'three raked lateens, long beak', length: 32, beam: 7.4, waterline: 0.8, gunsPerSide: 8,
    stations: [[-0.57, 0.3, 5.4], [-0.5, 0.62, 4.7], [-0.36, 0.9, 3.4], [-0.1, 1, 2.7], [0.2, 0.9, 2.6], [0.38, 0.55, 2.9], [0.5, 0.05, 3.3]],
    bowsprit: { length: 8.5, rise: 0.08 },
    masts: [
      { x: 0.3, height: 17, rake: -0.16, sails: [{ kind: 'lateen', yard: 25 }] },
      { x: 0.0, height: 21, rake: -0.03, sails: [{ kind: 'lateen', yard: 29 }] },
      { x: -0.32, height: 14.5, rake: 0.04, sails: [{ kind: 'lateen', yard: 17 }] },
    ],
    jibs: [],
  },
  frigate: {
    label: 'FRIGATE', note: 'three masts, full square rig', length: 44, beam: 11, waterline: 0.84, gunsPerSide: 13, sternWindows: 5,
    stations: [[-0.5, 0.66, 6.2], [-0.42, 0.9, 6.0], [-0.25, 1, 5.0], [0.1, 1, 4.7], [0.32, 0.88, 4.9], [0.44, 0.55, 5.3], [0.5, 0.05, 5.9]],
    bowsprit: { length: 16, rise: 0.3 },
    masts: [
      { x: 0.27, height: 34, rake: 0.02, sails: [
        { kind: 'square', hi: 0.46, lo: 0.19, head: 18, foot: 19 },
        { kind: 'square', hi: 0.72, lo: 0.48, head: 13.5, foot: 17.5 },
        { kind: 'square', hi: 0.9, lo: 0.74, head: 9.5, foot: 13, set: 0.9 } ] },
      { x: -0.03, height: 38, rake: 0.03, sails: [
        { kind: 'square', hi: 0.45, lo: 0.17, head: 19.5, foot: 20.5 },
        { kind: 'square', hi: 0.7, lo: 0.47, head: 14.5, foot: 19 },
        { kind: 'square', hi: 0.87, lo: 0.72, head: 10.5, foot: 14, set: 0.9 },
        { kind: 'square', hi: 0.99, lo: 0.89, head: 7, foot: 10, set: 0.95 } ] },
      { x: -0.31, height: 29, rake: 0.05, sails: [
        { kind: 'gaff', boomZ: 0.25, gaffZ: 0.52, boom: 13, gaff: 9 },
        { kind: 'square', hi: 0.78, lo: 0.56, head: 9, foot: 12 },
        { kind: 'square', hi: 0.96, lo: 0.8, head: 6.5, foot: 8.8, set: 0.9 } ] },
    ],
    jibs: [{ out: 1, hi: 0.84 }, { out: 0.66, hi: 0.66 }, { out: 0.33, hi: 0.48 }],
  },
  galleon: {
    label: 'GALLEON', note: 'high castles, four masts', length: 40, beam: 12.5, waterline: 0.78, gunsPerSide: 11, gunRows: 2, sternWindows: 4,
    stations: [[-0.5, 0.55, 12.6], [-0.44, 0.8, 12.3], [-0.3, 0.95, 10.4], [-0.29, 0.97, 8.3], [-0.14, 1, 8.0], [-0.13, 1, 5.4],
      [0.2, 1, 5.2], [0.21, 0.96, 7.7], [0.36, 0.7, 8.0], [0.44, 0.4, 6.0], [0.5, 0.05, 5.6]],
    bowsprit: { length: 14, rise: 0.5 },
    masts: [
      { x: 0.3, height: 30, rake: -0.02, sails: [
        { kind: 'square', hi: 0.55, lo: 0.32, head: 14, foot: 15 },
        { kind: 'square', hi: 0.9, lo: 0.59, head: 8.5, foot: 13 } ] },
      { x: 0.02, height: 37, rake: 0.01, sails: [
        { kind: 'square', hi: 0.52, lo: 0.24, head: 17, foot: 18 },
        { kind: 'square', hi: 0.88, lo: 0.56, head: 10, foot: 16 } ] },
      { x: -0.25, height: 27, rake: 0.05, sails: [{ kind: 'lateen', yard: 20 }] },
      { x: -0.42, height: 22, rake: 0.08, sails: [{ kind: 'lateen', yard: 13 }] },
    ],
    jibs: [],
  },
  galley: {
    label: 'WAR GALLEY', note: 'ram, oars, one great sail', length: 40, beam: 6.4, waterline: 0.86, gunsPerSide: 2, oars: 13, ram: 6, sternpost: 7,
    stations: [[-0.5, 0.5, 5.6], [-0.44, 0.8, 4.2], [-0.36, 0.95, 2.6], [0.3, 0.95, 2.4], [0.42, 0.6, 2.8], [0.5, 0.05, 3.7]],
    bowsprit: null,
    masts: [
      { x: 0.08, height: 19, rake: 0, sails: [{ kind: 'square', hi: 0.95, lo: 0.3, head: 17, foot: 16 }] },
    ],
    jibs: [],
  },
};

// A point of the ship (metres: x forward, y to starboard, z up) as a world point, heel included.
export function shipPoint(ship, camera, x, y, z) {
  return shipFrame(ship, camera.shipScale, 0)(x, y, z);
}

// Where the ship's highest masthead falls on the screen (for name tags).
export function mastheadOnScreen(ship, camera) {
  const cls = SHIP_CLASSES[ship.cls] || SHIP_CLASSES.sloop;
  const tall = cls.masts.reduce((a, m) => (m.height > a.height ? m : a), cls.masts[0]);
  const w = shipPoint(ship, camera, tall.x * cls.length - tall.rake * tall.height, 0, tall.height);
  return camera.project(w[0], w[1], w[2]);
}

// ---- frame and trim ---------------------------------------------------------------------------

function shipFrame(ship, k, t, ride) {
  const h = ship.headingDeg * RAD;
  const heel = ((ship.heelDeg || 0) + (ride ? ride.rollDeg : 0)) * RAD + (ride ? 0 : Math.sin(t * 0.8 + ship.x * 0.01) * 0.012);
  const fx = Math.sin(h), fy = Math.cos(h);
  const sx = Math.cos(h), sy = -Math.sin(h);
  const ch = Math.cos(heel), sh = Math.sin(heel);
  const bob = ride ? ride.heaveM : Math.sin(t * 0.9 + ship.y * 0.013) * 0.22;
  const pitch = ride ? ride.slope : 0;
  return (x, y, z) => {
    const y2 = y * ch + z * sh;
    const z2 = -y * sh + z * ch;
    return [ship.x + (x * fx + y2 * sx) * k, ship.y + (x * fy + y2 * sy) * k, (z2 + bob + x * pitch - (ship.sinkM || 0) - x * (ship.sinkTrim || 0)) * k];
  };
}

function angleBetween(a, b) {
  return ((a - b + 540) % 360) - 180;
}

// How the yards are braced and the sheets eased for this wind: the sails always fill.
function trimFor(wind, ship) {
  const off = angleBetween(wind.fromDeg, ship.headingDeg);            // + = wind over the starboard side
  const mag = Math.abs(off);
  return {
    lee: off >= 0 ? -1 : 1,                                           // y sign of the leeward side
    brace: Math.sign(off || 1) * Math.min(58, (180 - mag) * 0.45) * RAD,
    sheet: Math.max(9, Math.min(76, (mag - 30) * 0.52)) * RAD,
    fill: 0.6 + 0.4 * Math.min(1, (ship.sailSet === undefined ? 1 : ship.sailSet) + 0.2),
  };
}

function sidesSeen(camera, ship) {
  const h = ship.headingDeg * RAD;
  const ex = camera.eye.x - ship.x, ey = camera.eye.y - ship.y;
  return {
    side: ex * Math.cos(h) - ey * Math.sin(h) >= 0 ? 1 : -1,          // +1: we look at her starboard side
    stern: ex * Math.sin(h) + ey * Math.cos(h) < 0,
  };
}

function stationsOf(cls) {
  if (!cls.cache) {
    cls.cache = cls.stations.map(([x, half, rail]) => ({ x: x * cls.length, half: half * cls.beam / 2, rail }));
    cls.waist = Math.min(...cls.cache.map((s) => s.rail));
  }
  return cls.cache;
}

function hullAt(cls, x) {
  const st = stationsOf(cls);
  if (x <= st[0].x) return st[0];
  for (let i = 1; i < st.length; i++) {
    if (x <= st[i].x) {
      const a = st[i - 1], b = st[i];
      const f = (x - a.x) / Math.max(1e-6, b.x - a.x);
      return { x, half: a.half + (b.half - a.half) * f, rail: a.rail + (b.rail - a.rail) * f };
    }
  }
  return st[st.length - 1];
}

// A point on the hull's skin at height z.
function skin(cls, x, side, z) {
  const s = hullAt(cls, x);
  const w = cls.waterline + (1 - cls.waterline) * Math.min(1, z / s.rail);
  return [x, side * s.half * w, z];
}

// ---- hull -------------------------------------------------------------------------------------

function drawHull(pen, view) {
  const { ctx, to, px, theme, silhouette, cls } = pen;
  const st = stationsOf(cls);
  const glaze = theme.color.glaze;
  const half = cls.length / 2;
  ctx.fillStyle = glaze;
  ctx.strokeStyle = glaze;
  ctx.lineWidth = 0.8;

  for (const side of [1, -1]) {
    for (let i = 0; i < st.length - 1; i++) {
      const a = st[i], b = st[i + 1];
      fillPoly(ctx, [to([a.x, side * a.half, a.rail]), to([b.x, side * b.half, b.rail]),
        to([b.x, side * b.half * cls.waterline, 0]), to([a.x, side * a.half * cls.waterline, 0])], true);
    }
  }
  const s0 = st[0];
  fillPoly(ctx, [to([s0.x, s0.half, s0.rail]), to([s0.x, -s0.half, s0.rail]),
    to([s0.x, -s0.half * cls.waterline, 0]), to([s0.x, s0.half * cls.waterline, 0])], true);
  fillPoly(ctx, [...st.map((s) => to([s.x, s.half, s.rail])), ...st.slice().reverse().map((s) => to([s.x, -s.half, s.rail]))], true);

  const bowRail = st[st.length - 1].rail;
  const spar = Math.max(1.1, Math.min(3, px * 0.42));
  if (cls.bowsprit) {
    line(ctx, to([half - 1, 0, bowRail]), to([half + cls.bowsprit.length, 0, bowRail + cls.bowsprit.length * cls.bowsprit.rise]), glaze, spar);
  }
  if (cls.ram) {
    fillPoly(ctx, [to([half - 2, 0, 1.6]), to([half + cls.ram, 0, 0.2]), to([half - 3, 0, 0])], true);
  }
  if (cls.sternpost) {
    const z = st[0].rail, h = cls.sternpost;
    const pts = [[-half, 0, z - 1], [-half - 1.8, 0, z + h * 0.55], [-half - 0.2, 0, z + h], [-half + 2.6, 0, z + h * 0.92], [-half + 3.4, 0, z + h * 0.62]].map(to);
    polyline(ctx, pts, glaze, spar * 1.2);
  }
  if (cls.oars) drawOars(pen);
  if (silhouette) return;

  // Incised detail: the clay showing through the glaze on the side we see.
  const clay = theme.color.clay;
  const fine = Math.max(0.6, Math.min(1.1, px * 0.16));
  const side = view.side;
  const xs = [];
  for (let i = 0; i <= 14; i++) xs.push(st[0].x + ((st[st.length - 1].x - st[0].x) * i) / 14);
  for (const zf of [0.4, 0.78]) {
    polyline(ctx, xs.map((x) => to(skin(cls, x, side, hullAt(cls, x).rail * zf))), thin(clay, 0.9), fine);
  }
  polyline(ctx, st.map((s) => to([s.x, side * s.half, s.rail])), clay, fine);
  polyline(ctx, st.map((s) => to([s.x, -side * s.half, s.rail])), thin(clay, 0.75), fine);

  const rows = cls.gunRows || 1;
  const port = 0.62;
  ctx.fillStyle = clay;
  for (let r = 0; r < rows; r++) {
    const z = cls.waist * 0.5 + r * 2.1;
    for (let g = 0; g < cls.gunsPerSide; g++) {
      const x = cls.length * (-0.36 + (0.66 * (g + 0.5)) / cls.gunsPerSide) + (r ? 0.9 : 0);
      if (hullAt(cls, x).rail < z + 1) continue;
      fillPoly(ctx, [to(skin(cls, x - port, side, z + port)), to(skin(cls, x + port, side, z + port)),
        to(skin(cls, x + port, side, z - port)), to(skin(cls, x - port, side, z - port))], false);
    }
  }
  if (view.stern && cls.sternWindows) {
    const n = cls.sternWindows, zTop = s0.rail * 0.82, zBot = s0.rail * 0.58;
    for (let i = 0; i < n; i++) {
      const y0 = s0.half * 0.8 * (-1 + (2 * (i + 0.15)) / n), y1 = s0.half * 0.8 * (-1 + (2 * (i + 0.85)) / n);
      fillPoly(ctx, [to([s0.x, y0, zTop]), to([s0.x, y1, zTop]), to([s0.x, y1, zBot]), to([s0.x, y0, zBot])], false);
    }
    polyline(ctx, [to([s0.x, -s0.half * 0.9, s0.rail * 0.45]), to([s0.x, s0.half * 0.9, s0.rail * 0.45])], clay, fine);
  }
  drawBowEye(pen, side);

  // The water breaking white along the side we see.
  const foam = xs.map((x, i) => to(skin(cls, x, side, 0.1 + 0.25 * Math.sin(i * 1.7 + pen.t * 3))));
  polyline(ctx, foam, theme.color.white, Math.max(1, Math.min(2.4, px * 0.4)));
}

// The painted eye every hull of this sea carries at the bow.
function drawBowEye(pen, side) {
  const { ctx, to, px, theme, cls } = pen;
  if (px < 2.4) return;
  const x = cls.length * 0.4;
  const z = hullAt(cls, x).rail * 0.66;
  const c = to(skin(cls, x, side, z));
  const ahead = to(skin(cls, x + 1.5, side, z));
  if (!c || !ahead) return;
  const ang = Math.atan2(ahead.y - c.y, ahead.x - c.x);
  const len = Math.hypot(ahead.x - c.x, ahead.y - c.y) * 0.75;
  if (len < 1.5) return;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(ang);
  ctx.fillStyle = theme.color.white;
  ctx.beginPath();
  ctx.ellipse(0, 0, len, Math.max(1.2, px * 0.5), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = theme.color.glaze;
  ctx.beginPath();
  ctx.arc(len * 0.15, 0, Math.max(0.7, px * 0.26), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawOars(pen) {
  const { ctx, to, px, theme, cls, t } = pen;
  const sweep = Math.sin(t * 2.2) * 1.6;
  ctx.strokeStyle = theme.color.glaze;
  ctx.lineWidth = Math.max(0.7, px * 0.14);
  ctx.beginPath();
  for (const side of [1, -1]) {
    for (let i = 0; i < cls.oars; i++) {
      const x = cls.length * (-0.3 + (0.56 * i) / (cls.oars - 1));
      const a = to([x, side * cls.beam * 0.46, 1.9]);
      const b = to([x - 2.2 + sweep, side * (cls.beam * 0.5 + 7.5), -0.2]);
      if (a && b) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    }
  }
  ctx.stroke();
}

// ---- masts, sails, flag -----------------------------------------------------------------------

function riggingParts(pen, rig, wind, place, camera) {
  const { ctx, to, px, theme, silhouette, cls, ship } = pen;
  const glaze = theme.color.glaze;
  const parts = [];
  const spar = Math.max(1.1, Math.min(3.2, px * 0.5));
  const sailSet = ship.sailSet === undefined ? 1 : ship.sailSet;
  const mastAt = (m, z) => [m.x * cls.length - m.rake * z, 0, z];

  cls.masts.forEach((m, mi) => {
    const foot = mastAt(m, hullAt(cls, m.x * cls.length).rail * 0.7);
    const head = mastAt(m, m.height);
    const mid = to(mastAt(m, m.height * 0.5));
    if (!mid) return;
    parts.push({ along: mid.along, draw: () => {
      line(ctx, to(foot), to(head), glaze, spar);
      if (!silhouette && px > 1.6) drawStays(pen, m, mi, mastAt);
    } });

    for (const s of m.sails) {
      if ((s.set || 0) > sailSet) continue;
      const surf = s.kind === 'square' ? squareSail(cls, m, s, rig)
        : s.kind === 'gaff' ? gaffSail(cls, m, s, rig)
        : lateenSail(cls, m, s, rig);
      const c = to(surf(0.5, 0.5));
      if (!c) continue;
      parts.push({ along: c.along + (s.kind === 'square' ? 0 : 0.01), draw: () => {
        drawSail(pen, surf, s);
        // Spars: the yard on a square sail, gaff and boom, or the long lateen yard.
        const a = to(surf(-0.04, 0)), b = to(surf(1.04, 0));
        line(ctx, a, b, glaze, spar * 0.8);
        if (s.kind === 'gaff') line(ctx, to(surf(0, 1)), to(surf(1.03, 1)), glaze, spar * 0.8);
      } });
    }
  });

  (cls.jibs || []).forEach((j) => {
    const surf = jibSail(cls, j, rig);
    const c = to(surf(0.5, 0.4));
    if (c) parts.push({ along: c.along, draw: () => drawSail(pen, surf, { kind: 'jib' }) });
  });

  // The flag streams downwind from the tallest masthead.
  const tall = cls.masts.reduce((a, m) => (m.height > a.height ? m : a), cls.masts[0]);
  const top = to(mastAt(tall, tall.height));
  if (top) parts.push({ along: top.along - 0.5, draw: () => drawFlag(pen, place(...mastAt(tall, tall.height + 0.6)), wind, camera) });
  return parts;
}

function drawStays(pen, m, mi, mastAt) {
  const { ctx, to, theme, cls } = pen;
  const x = m.x * cls.length;
  const h = hullAt(cls, x - 2.5);
  ctx.strokeStyle = thin(theme.color.glaze, 0.8);
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (const side of [1, -1]) {
    for (const back of [1.2, 3.4]) {
      const a = to(mastAt(m, m.height * 0.74)), b = to([x - back, side * h.half, h.rail]);
      if (a && b) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    }
  }
  const next = cls.masts[mi - 1];
  const bow = cls.bowsprit
    ? [cls.length / 2 + cls.bowsprit.length, 0, hullAt(cls, cls.length / 2).rail + cls.bowsprit.length * cls.bowsprit.rise]
    : [cls.length / 2, 0, hullAt(cls, cls.length / 2).rail];
  const a = to(mastAt(m, m.height * 0.96));
  const b = to(next ? mastAt(next, next.height * 0.45) : bow);
  if (a && b) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
  ctx.stroke();
}

// A square sail on its yard, braced round the mast, bellying downwind.
function squareSail(cls, m, s, rig) {
  const d = [Math.sin(rig.brace), Math.cos(rig.brace)];
  const n = [Math.cos(rig.brace), -Math.sin(rig.brace)];
  const zHi = s.hi * m.height, zLo = s.lo * m.height;
  const belly = ((s.head + s.foot) / 2) * 0.17 * rig.fill;
  return (u, v) => {
    const roach = v > 0.5 ? (zHi - zLo) * 0.09 * Math.sin(Math.PI * u) * (v - 0.5) * 2 : 0;
    const z = zHi + (zLo - zHi) * v + roach;
    const w = s.head + (s.foot - s.head) * v;
    const a = (u - 0.5) * w;
    const off = 0.5 + belly * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * Math.sin(Math.PI * (0.1 + 0.78 * v));
    return [m.x * cls.length - m.rake * z + d[0] * a + n[0] * off, d[1] * a + n[1] * off, z];
  };
}

// A gaff sail: boom and gaff swing to leeward from the mast.
function gaffSail(cls, m, s, rig) {
  const c = [-Math.cos(rig.sheet), rig.lee * Math.sin(rig.sheet)];
  const n = [Math.sin(rig.sheet), rig.lee * Math.cos(rig.sheet)];
  const zB = s.boomZ * m.height, zG = s.gaffZ * m.height;
  const peak = 0.62;
  const belly = s.boom * 0.11 * rig.fill;
  return (u, v) => {
    const topLen = s.gaff * Math.cos(peak) * u, topZ = zG + s.gaff * Math.sin(peak) * u;
    const botLen = s.boom * u, botZ = zB + s.boom * 0.06 * u;
    const len = topLen + (botLen - topLen) * v;
    const z = topZ + (botZ - topZ) * v;
    const mz = zG + (zB - zG) * v;
    const b = belly * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * Math.sin(Math.PI * (0.15 + 0.7 * v));
    return [m.x * cls.length - m.rake * mz + c[0] * len + n[0] * b, c[1] * len + n[1] * b, z];
  };
}

// A lateen: a triangle hung from one long yard slung across a short mast.
function lateenSail(cls, m, s, rig) {
  const sheet = rig.sheet * 0.85;
  const c = [-Math.cos(sheet), rig.lee * Math.sin(sheet)];
  const n = [Math.sin(sheet), rig.lee * Math.cos(sheet)];
  const zM = m.height * 0.92;
  const mx = m.x * cls.length - m.rake * zM;
  const pitch = 0.66;
  const fore = s.yard * 0.42, aft = s.yard * 0.58;
  const tack = [-fore * Math.cos(pitch), zM - fore * Math.sin(pitch)];
  const peak = [aft * Math.cos(pitch), zM + aft * Math.sin(pitch)];
  const clew = [aft * Math.cos(pitch) * 0.92, hullAt(cls, mx - aft * 0.5).rail + 2.2];
  const belly = s.yard * 0.07 * rig.fill;
  return (u, v) => {
    const yl = tack[0] + (peak[0] - tack[0]) * u, yz = tack[1] + (peak[1] - tack[1]) * u;
    const vv = Math.min(1, Math.max(0, v));
    const len = yl + (clew[0] - yl) * vv, z = yz + (clew[1] - yz) * vv;
    const b = belly * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * Math.sin(Math.PI * vv);
    return [mx + c[0] * len + n[0] * b, c[1] * len + n[1] * b, z];
  };
}

// A jib: from the bowsprit up the stay to the foremast head, sheeted to leeward.
function jibSail(cls, j, rig) {
  const fm = cls.masts[0];
  const bs = cls.bowsprit;
  const bowRail = hullAt(cls, cls.length / 2).rail;
  const tack = [cls.length / 2 + bs.length * j.out, 0, bowRail + bs.length * bs.rise * j.out + 0.3];
  const zH = j.hi * fm.height;
  const head = [fm.x * cls.length - fm.rake * zH + 0.6, 0, zH];
  const clew = [fm.x * cls.length + 1.5 + j.out * 3, rig.lee * (1.4 + j.out), hullAt(cls, fm.x * cls.length).rail + 2.4];
  const belly = bs.length * 0.09 * rig.fill;
  return (u, v) => {
    const lx = tack[0] + (head[0] - tack[0]) * u, lz = tack[2] + (head[2] - tack[2]) * u;
    const b = belly * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
    return [lx + (clew[0] - lx) * v, clew[1] * v + rig.lee * b, lz + (clew[2] - lz) * v];
  };
}

// Paint one sail patch: added white with black seams, or pure glaze when the ship is a far silhouette.
function drawSail(pen, surf, spec) {
  const { ctx, to, px, theme, silhouette, mark, ship } = pen;
  const N = 6;
  const rim = [];
  for (let i = 0; i <= N; i++) rim.push(surf(i / N, 0));
  for (let i = 1; i <= N; i++) rim.push(surf(1, i / N));
  for (let i = 1; i <= N; i++) rim.push(surf(1 - i / N, 1));
  for (let i = 1; i < N; i++) rim.push(surf(0, 1 - i / N));
  const pts = rim.map(to);
  if (pts.some((p) => !p)) return;
  const outline = new Path2D();
  pts.forEach((p, i) => (i ? outline.lineTo(p.x, p.y) : outline.moveTo(p.x, p.y)));
  outline.closePath();

  if (silhouette) {
    ctx.fillStyle = theme.color.glaze;
    ctx.fill(outline);
    return;
  }
  ctx.fillStyle = theme.color.white;
  ctx.fill(outline);

  if (mark.band && spec.kind !== 'jib') {                    // the enemy's purple-red band across every sail
    const band = [];
    for (let i = 0; i <= N; i++) band.push(to(surf(i / N, 0.34)));
    for (let i = N; i >= 0; i--) band.push(to(surf(i / N, 0.6)));
    ctx.fillStyle = mark.band;
    fillPoly(ctx, band, false);
  }

  const fine = Math.max(0.5, Math.min(0.9, px * 0.13));
  ctx.strokeStyle = thin(theme.color.glaze, 0.7);
  ctx.lineWidth = fine;
  ctx.beginPath();
  const seams = px > 3.2 ? [0.2, 0.4, 0.6, 0.8] : [0.33, 0.66];
  for (const u of seams) {
    for (let i = 0; i <= 4; i++) {
      const p = to(surf(u, (i / 4) * 0.97));
      if (p) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
    }
  }
  ctx.stroke();

  if (mark.emblem && spec.emblem) drawSailEye(pen, surf);
  if (ship.canvas !== undefined && ship.canvas < 0.8 && spec.kind !== 'jib') drawShotHoles(pen, surf);

  ctx.strokeStyle = theme.color.glaze;
  ctx.lineWidth = Math.max(0.8, Math.min(1.4, px * 0.22));
  ctx.stroke(outline);
}

// The player's badge: one black eye on the main topsail.
function drawSailEye(pen, surf) {
  const { ctx, to, theme } = pen;
  const c = to(surf(0.5, 0.5)), ex = to(surf(0.78, 0.5)), ey = to(surf(0.5, 0.86));
  if (!c || !ex || !ey) return;
  ctx.save();
  ctx.transform(ex.x - c.x, ex.y - c.y, ey.x - c.x, ey.y - c.y, c.x, c.y);
  ctx.fillStyle = theme.color.glaze;
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.quadraticCurveTo(0, -1.25, 1, 0);
  ctx.quadraticCurveTo(0, 1.25, -1, 0);
  ctx.fill();
  ctx.fillStyle = theme.color.white;
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.66, 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = theme.color.glaze;
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.3, 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShotHoles(pen, surf) {
  const { ctx, to, theme, px } = pen;
  const spots = [[0.3, 0.72], [0.66, 0.2], [0.52, 0.82]];
  ctx.fillStyle = theme.color.clay;
  ctx.strokeStyle = theme.color.glaze;
  ctx.lineWidth = 0.7;
  for (const [u, v] of spots) {
    const p = to(surf(u, v));
    if (!p) continue;
    const r = Math.max(1.4, px * 0.42);
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, rr = r * (0.6 + 0.5 * ((i * 37) % 5) / 4);
      if (i) ctx.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr); else ctx.moveTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawFlag(pen, at, wind, camera) {
  const { ctx, theme, px, mark, t, silhouette, ship } = pen;
  const k = camera.shipScale;
  const blow = (wind.fromDeg + 180) * RAD;
  const dx = Math.sin(blow), dy = Math.cos(blow);
  const long = ship.faction === 'player' ? 8.5 : 5.2;
  const deep = ship.faction === 'player' ? 1.5 : 2.6;
  const top = [], bottom = [];
  const n = 6;
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const wave = Math.sin(f * 5.2 - t * 7 + ship.x) * 0.55 * f;
    const x = at[0] + (dx * long * f - dy * wave) * k, y = at[1] + (dy * long * f + dx * wave) * k;
    const sag = f * f * 1.1;
    const taper = ship.faction === 'player' ? 1 - f * 0.85 : 1;
    top.push(camera.project(x, y, at[2] - sag * k));
    bottom.push(camera.project(x, y, at[2] - (sag + deep * taper) * k));
  }
  const pts = [...top, ...bottom.reverse()];
  if (pts.some((p) => !p)) return;
  ctx.fillStyle = silhouette && mark.flag === theme.color.white ? theme.color.glaze : mark.flag;
  fillPoly(ctx, pts, false);
  ctx.strokeStyle = theme.color.glaze;
  ctx.lineWidth = Math.max(0.6, Math.min(1, px * 0.16));
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.stroke();
}

// ---- small drawing helpers --------------------------------------------------------------------

function fillPoly(ctx, pts, seal) {
  if (pts.some((p) => !p)) return;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
  if (seal) ctx.stroke();
}

function line(ctx, a, b, colour, width) {
  if (!a || !b) return;
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function polyline(ctx, pts, colour, width) {
  if (pts.some((p) => !p)) return;
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
}
