// Ships as small 3D models (hull stations, masts, yards, bellied sails, flags) pushed through the camera,
// so one routine draws any class at any heading and heel. Sails brace to the wind that is blowing.

import { rad, hash, compassVector } from './camera.js';
import { mix, rgba } from './theme.js';

// Draw one ship. `sea` carries what the weather and the chart scale do to her: { wind, t, shipScale,
// horizonContactM, contactMinPx }. Returns her screen bounds so tags can be hung near her.
export function drawShip(ctx, camera, ship, theme, sea = {}) {
  const cls = SHIP_CLASSES[ship.cls];
  const pose = poseShip(camera, ship, cls, sea);
  if (!pose) return null;
  const paint = shipPaint(theme, ship, pose);
  const trim = sailTrim(ship, sea.wind);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (pose.contact) {           // hull-down: the sea hides everything below the horizon line
    ctx.beginPath();
    ctx.rect(0, 0, camera.view.w, camera.horizonY + 0.5);
    ctx.clip();
  }
  drawHull(ctx, pose, cls, ship, paint);
  const rig = rigItems(ctx, pose, cls, ship, trim, paint);
  rig.sort((a, b) => b.depth - a.depth);
  for (const item of rig) item.draw();
  if (!pose.contact) drawBowSpray(ctx, pose, cls, ship, trim, paint);
  ctx.restore();
  return pose.bounds;
}

// Every class differs at a glance: number and rake of masts, sail plan, hull length, sheer, castles.
// Lengths in metres. A mast: `at` along the hull (0 stern .. 1 bow), height `h`, rake aft in degrees.
export const SHIP_CLASSES = {
  cutter: {
    label: 'Cutter', note: 'one mast, vast gaff main', len: 20, beam: 6.4, free: 2.1, sheerFwd: 0.9, sheerAft: 0.5, poop: 0, fcsl: 0,
    sprit: 12, guns: 4, decks: 0, jibs: 2,
    masts: [ { at: 0.62, h: 27, rake: 3, sails: [ { k: 'gaff', y0: 0.09, y1: 0.58, boom: 16, gaff: 10, peak: 40 }, { k: 'gafftop' } ] } ],
  },
  lugger: {
    label: 'Lugger', note: 'three raked lugsails', len: 23, beam: 6.2, free: 1.8, sheerFwd: 1.1, sheerAft: 0.6, poop: 0, fcsl: 0,
    sprit: 8, guns: 5, decks: 0, jibs: 1,
    masts: [
      { at: 0.86, h: 17, rake: -3, sails: [ { k: 'lug', y0: 0.12, y1: 0.74, foot: 8, fore: 2.4, yard: 8.5, peak: 34 } ] },
      { at: 0.50, h: 23, rake: 7, sails: [ { k: 'lug', y0: 0.10, y1: 0.76, foot: 10, fore: 3, yard: 11, peak: 36 } ] },
      { at: 0.05, h: 14, rake: 12, sails: [ { k: 'lug', y0: 0.14, y1: 0.72, foot: 6.5, fore: 1.6, yard: 6, peak: 38 } ] },
    ],
  },
  brigantine: {
    label: 'Brigantine', note: 'square fore, gaff main', len: 31, beam: 8.2, free: 3.0, sheerFwd: 1.3, sheerAft: 1.0, poop: 0.9, fcsl: 0,
    sprit: 13, guns: 7, decks: 1, jibs: 3,
    masts: [
      { at: 0.71, h: 28, rake: 2, sails: squareStack(3, 7.8) },
      { at: 0.33, h: 31, rake: 5, sails: [ { k: 'gaff', y0: 0.10, y1: 0.58, boom: 14, gaff: 9, peak: 36 }, { k: 'gafftop' } ] },
    ],
  },
  whaler: {
    label: 'Whaling bark', note: 'bluff, stumpy, boats on davits', len: 33, beam: 9.6, free: 4.7, sheerFwd: 0.8, sheerAft: 0.6, poop: 0.8, fcsl: 0.8,
    sprit: 9, guns: 3, decks: 0, jibs: 2, bluff: true, boats: 3,
    masts: [
      { at: 0.80, h: 22, rake: 1, sails: squareStack(2, 7.4) },
      { at: 0.53, h: 24, rake: 2, sails: squareStack(2, 7.8) },
      { at: 0.20, h: 19, rake: 3, sails: [ { k: 'gaff', y0: 0.12, y1: 0.60, boom: 9.5, gaff: 6.5, peak: 34 } ] },
    ],
  },
  frigate: {
    label: 'Frigate', note: 'three tall masts, one gun deck', len: 46, beam: 11.5, free: 4.4, sheerFwd: 1.2, sheerAft: 1.4, poop: 1.1, fcsl: 0.5,
    sprit: 16, guns: 13, decks: 1, jibs: 3,
    masts: [
      { at: 0.81, h: 34, rake: 1, sails: squareStack(3, 9.4) },
      { at: 0.51, h: 39, rake: 2, sails: squareStack(4, 10.4) },
      { at: 0.19, h: 30, rake: 4, sails: [ { k: 'gaff', y0: 0.10, y1: 0.38, boom: 11, gaff: 8, peak: 32 }, ...squareStack(3, 7.6).slice(1) ] },
    ],
  },
  twodecker: {
    label: 'Two-decker', note: 'high stern, two gun decks, royals', len: 54, beam: 15, free: 7.4, sheerFwd: 1.6, sheerAft: 2.2, poop: 3.4, fcsl: 1.4,
    sprit: 18, guns: 15, decks: 2, jibs: 3,
    masts: [
      { at: 0.82, h: 41, rake: 1, sails: squareStack(4, 11.5) },
      { at: 0.52, h: 46, rake: 2, sails: squareStack(4, 12.6) },
      { at: 0.19, h: 36, rake: 3, sails: [ { k: 'gaff', y0: 0.10, y1: 0.36, boom: 12, gaff: 9, peak: 30 }, ...squareStack(4, 9).slice(1) ] },
    ],
  },
};

// A mast's square sails from the deck up: course, topsail, topgallant, royal.
function squareStack(count, halfWidth) {
  const bands = [ [0.10, 0.39, 1.0, 0.95], [0.415, 0.69, 0.93, 0.70], [0.715, 0.875, 0.68, 0.52], [0.895, 0.985, 0.50, 0.38] ];
  const stretch = count >= 4 ? 1 : count === 3 ? 1.07 : 1.38;
  return bands.slice(0, count).map(([y0, y1, w0, w1]) => (
    { k: 'sq', y0: 0.10 + (y0 - 0.10) * stretch, y1: 0.10 + (y1 - 0.10) * stretch, w0: halfWidth * w0, w1: halfWidth * w1 }));
}

// ---- pose: ship-local metres (u forward, v starboard, w up) -> screen ---------------------------------

function poseShip(camera, ship, cls, sea) {
  const k = sea.shipScale ?? 1;
  const t = sea.t ?? 0;
  const fwd = compassVector(ship.headingDeg), stbd = compassVector(ship.headingDeg + 90);
  const heel = rad(ship.heelDeg ?? 0) + 0.02 * Math.sin(t * 0.9 + ship.x * 0.013);
  const ch = Math.cos(heel), sh = Math.sin(heel);
  const pitch = 0.018 * Math.sin(t * 0.75 + ship.y * 0.011);
  const heave = 0.35 * Math.sin(t * 0.9 + ship.x * 0.02 + 1);
  const offset = (u, v, w) => {
    const w1 = w + u * pitch;
    const v2 = v * ch + w1 * sh, w2 = w1 * ch - v * sh;
    return [u * fwd[0] + v2 * stbd[0], u * fwd[1] + v2 * stbd[1], w2];
  };
  const line = camera.sight(ship.x, ship.y);
  const contact = line.rangeM > (sea.horizonContactM ?? Infinity);
  const eyeGround = camera.towardEye(ship.x, ship.y);
  const bounds = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, cx: 0, cy: 0, contact };
  const note = (p) => {
    if (p[0] < bounds.x0) bounds.x0 = p[0];
    if (p[0] > bounds.x1) bounds.x1 = p[0];
    if (p[1] < bounds.y0) bounds.y0 = p[1];
    if (p[1] > bounds.y1) bounds.y1 = p[1];
    return p;
  };
  let place, ppm, eye3;          // place: an offset from her waterline centre, in model metres, world axes -> screen
  if (!contact) {
    const base = camera.project(ship.x, ship.y, 0);
    if (!base) return null;
    ppm = base.scale * k;
    bounds.cx = base.x; bounds.cy = base.y;
    place = (o) => {
      const s = camera.project(ship.x + o[0] * k, ship.y + o[1] * k, (o[2] + heave) * k);
      return note(s ? [s.x, s.y] : [base.x, base.y]);
    };
    const e = [camera.eye[0] - ship.x, camera.eye[1] - ship.y, camera.eye[2]];
    const n = Math.hypot(e[0], e[1], e[2]);
    eye3 = [e[0] / n, e[1] / n, e[2] / n];
  } else {
    const x0 = camera.bearingX(line.bearingDeg);
    if (x0 == null) return null;
    const tall = cls.free + Math.max(...cls.masts.map((m) => m.h));
    ppm = Math.max(camera.focal / line.rangeM * k, (sea.contactMinPx ?? 40) / tall);
    const across = compassVector(line.bearingDeg + 90);
    const sink = cls.free * 0.5 * ppm;
    bounds.cx = x0; bounds.cy = camera.horizonY;
    place = (o) => note([x0 + (o[0] * across[0] + o[1] * across[1]) * ppm, camera.horizonY + sink - o[2] * ppm]);
    eye3 = [eyeGround[0], eyeGround[1], 0.04];
  }
  const depth = (u, v, w) => { const o = offset(u, v, w); return -(o[0] * eye3[0] + o[1] * eye3[1] + o[2] * eye3[2]); };
  const toScreen = (u, v, w) => place(offset(u, v, w));
  return { toScreen, place, offset, depth, eye3, ppm, contact, bounds, t, k };
}

// How the wind sets her sails: yards braced, booms eased to leeward.
function sailTrim(ship, wind) {
  const from = wind ? wind.fromDeg : ship.headingDeg + 180;
  let a = ((from - ship.headingDeg) % 360 + 540) % 360 - 180;      // wind angle off the bow, + = from starboard
  const side = a >= 0 ? 1 : -1;
  const off = Math.abs(a);
  const brace = rad(Math.min(52, (180 - off) * 0.55));
  const boom = rad(Math.max(6, Math.min(75, (off - 25) * 0.5)));
  return {
    side,
    yard: [Math.sin(brace) * side, Math.cos(brace), 0],            // toward the starboard yardarm
    belly: [Math.cos(brace), -Math.sin(brace) * side, 0],           // the way a square sail fills
    boomDir: [-Math.cos(boom), -side * Math.sin(boom), 0],          // from the mast out along the boom
    lee: [Math.sin(boom), -side * Math.cos(boom), 0],               // the way a fore-and-aft sail fills
    set: ship.sailSet ?? 1,
    windTo: compassVector(from + 180),
    knots: wind ? wind.knots : 10,
  };
}

function shipPaint(theme, ship, pose) {
  const c = theme.color;
  const L = lightVector(theme);
  const flag = ship.faction === 'player' ? c.sulphur : ship.faction === 'navy' ? c.rust : c.bone;
  if (pose.contact) {
    return { L, silhouette: true, hullDark: c.ink, hullLit: c.ink, deck: c.ink, sailLit: c.ink, sailShade: c.ink, spar: c.ink,
      stripe: null, port: c.ink, wale: null, flag, foam: c.bone, line: c.ink, glass: null };
  }
  const navy = ship.faction === 'navy';
  return {
    L, silhouette: false,
    hullDark: c.ink, hullLit: mix(c.deep, c.slate, 0.75), deck: mix(c.slate, c.boneShade, 0.55),
    sailLit: c.bone, sailShade: c.boneShade, spar: c.ink,
    stripe: navy ? mix(c.sulphur, c.ink, 0.28) : mix(c.mid, c.bone, 0.18), port: navy ? c.rust : c.ink,
    wale: ship.faction === 'player' ? c.sulphurPale : c.bone, flag, foam: c.bone, line: c.ink, glass: c.sulphur, fire: c.rust,
    seam: rgba(c.slate, 0.34), edge: rgba(c.ink, 0.75), hole: rgba(c.ink, 0.85),
  };
}

function lightVector(theme) {
  const b = compassVector(theme.light.fromDeg), e = rad(theme.light.elevationDeg);
  return [b[0] * Math.cos(e), b[1] * Math.cos(e), Math.sin(e)];
}

// ---- hull ------------------------------------------------------------------------------------------

const STATIONS = 12;

function hullStations(cls) {
  const out = [];
  for (let i = 0; i <= STATIONS; i++) {
    const s = i / STATIONS;
    const entry = cls.bluff ? 0.72 : 0.58;
    const run = Math.min(1, 0.60 + 1.5 * s);
    const bow = s <= entry ? 1 : Math.sqrt(Math.max(0, 1 - ((s - entry) / (1 - entry)) ** 2));
    const half = cls.beam / 2 * run * bow;
    let deck = cls.free + cls.sheerAft * Math.max(0, (0.32 - s) / 0.32) ** 2 + cls.sheerFwd * Math.max(0, (s - 0.68) / 0.32) ** 2;
    if (s < 0.24) deck += cls.poop;
    if (s > 0.84) deck += cls.fcsl;
    const u = (s - 0.5) * cls.len;
    const overhang = s > 0.84 ? (s - 0.84) / 0.16 * deck * 0.45 : s < 0.12 ? -(0.12 - s) / 0.12 * deck * 0.4 : 0;
    out.push({ s, u, uDeck: u + overhang, half: Math.max(half, 0.05), halfWater: Math.max(half * 0.86, 0.05), deck });
  }
  return out;
}

function deckHeightAt(cls, at) {
  const st = hullStations(cls);
  const f = Math.max(0, Math.min(STATIONS, at * STATIONS)), i = Math.min(STATIONS - 1, Math.floor(f));
  return st[i].deck + (st[i + 1].deck - st[i].deck) * (f - i);
}

function drawHull(ctx, pose, cls, ship, paint) {
  const st = hullStations(cls);
  const P = (u, v, w) => pose.toScreen(u, v, w);
  const faces = [];
  const sideNormal = (side) => pose.offset(0, side, 0.12);
  for (const side of [-1, 1]) {
    const n = sideNormal(side);
    const facing = n[0] * pose.eye3[0] + n[1] * pose.eye3[1] + n[2] * pose.eye3[2];
    const lit = Math.max(0, n[0] * paint.L[0] + n[1] * paint.L[1] + n[2] * paint.L[2]);
    faces.push({ side, facing, lit });
  }
  // deck first, then the transom and whichever sides face the eye
  ctx.beginPath();
  st.forEach((q, i) => { const p = P(q.uDeck, q.half, q.deck); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
  for (let i = STATIONS; i >= 0; i--) { const q = st[i]; const p = P(q.uDeck, -q.half, q.deck); ctx.lineTo(p[0], p[1]); }
  ctx.closePath();
  ctx.fillStyle = paint.deck;
  ctx.fill();

  if (cls.boats && !paint.silhouette) for (const f of faces) if (f.facing <= 0) drawBoats(ctx, pose, cls, st, f.side, paint);

  const stern = pose.offset(-1, 0, 0);
  const sternFacing = stern[0] * pose.eye3[0] + stern[1] * pose.eye3[1] > 0;
  const q0 = st[0];
  if (sternFacing) {
    const sternLit = Math.max(0, stern[0] * paint.L[0] + stern[1] * paint.L[1]);
    poly(ctx, [P(q0.u, -q0.halfWater, 0), P(q0.u, q0.halfWater, 0), P(q0.uDeck, q0.half, q0.deck), P(q0.uDeck, -q0.half, q0.deck)]);
    ctx.fillStyle = mix(paint.hullDark, paint.hullLit, 0.25 + 0.75 * sternLit);
    ctx.fill();
    if (paint.glass) {       // lit stern windows
      const y0 = q0.deck * 0.56, y1 = q0.deck * 0.80, uAt = (w) => q0.u + (q0.uDeck - q0.u) * (w / q0.deck);
      for (const c of [-0.62, -0.2, 0.22]) {
        const a = c * q0.half * 0.92, b = (c + 0.4) * q0.half * 0.92;
        poly(ctx, [P(uAt(y0), a, y0), P(uAt(y0), b, y0), P(uAt(y1), b, y1), P(uAt(y1), a, y1)]);
        ctx.fillStyle = paint.glass;
        ctx.fill();
      }
    }
  }
  for (const f of faces) {
    if (f.facing <= 0) continue;
    const side = f.side;
    ctx.beginPath();
    st.forEach((q, i) => { const p = P(q.u, side * q.halfWater, 0); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
    for (let i = STATIONS; i >= 0; i--) { const q = st[i]; const p = P(q.uDeck, side * q.half, q.deck); ctx.lineTo(p[0], p[1]); }
    ctx.closePath();
    ctx.fillStyle = mix(paint.hullDark, paint.hullLit, 0.2 + 0.8 * f.lit);
    ctx.fill();
    if (paint.silhouette) continue;

    // gun stripes with their ports, and the lit streak along the wale
    const along = (frac, i) => { const q = st[i]; const w = q.deck * frac; return P(q.u + (q.uDeck - q.u) * frac, side * (q.halfWater + (q.half - q.halfWater) * frac) * 1.01, w); };
    const bandsAt = cls.decks >= 2 ? [[0.30, 0.46], [0.56, 0.72]] : cls.decks === 1 ? [[0.42, 0.66]] : [];
    for (const [lo, hi] of bandsAt) {
      ctx.beginPath();
      for (let i = 1; i <= STATIONS - 1; i++) { const p = along(lo, i); if (i > 1) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
      for (let i = STATIONS - 1; i >= 1; i--) { const p = along(hi, i); ctx.lineTo(p[0], p[1]); }
      ctx.closePath();
      ctx.fillStyle = paint.stripe;
      ctx.globalAlpha = 0.35 + 0.65 * f.lit;
      ctx.fill();
      ctx.globalAlpha = 1;
      const guns = cls.guns;
      for (let g = 0; g < guns; g++) {
        const s = 0.14 + 0.70 * (g + 0.5) / guns, q = stationAt(st, s), mid = (lo + hi) / 2, hw = Math.min(0.9, cls.len * 0.5 / guns * 0.42);
        const pt = (du, fr) => { const w = q.deck * fr; return P(q.u + du, side * (q.halfWater + (q.half - q.halfWater) * fr) * 1.02, w); };
        poly(ctx, [pt(-hw, mid - 0.08), pt(hw, mid - 0.08), pt(hw, mid + 0.08), pt(-hw, mid + 0.08)]);
        ctx.fillStyle = paint.port;
        ctx.fill();
      }
    }
    ctx.beginPath();
    for (let i = 0; i <= STATIONS; i++) { const p = along(0.86, i); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
    ctx.strokeStyle = paint.wale;
    ctx.globalAlpha = 0.35 + 0.65 * f.lit;
    ctx.lineWidth = Math.max(0.8, pose.ppm * 0.22);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // foam where the hull meets the water
    ctx.beginPath();
    for (let i = 0; i <= STATIONS; i++) {
      const q = st[i];
      const p = P(q.u, side * (q.halfWater + 0.25 + 0.2 * Math.sin(i * 1.7 + pose.t * 3)), 0.05);
      if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
    }
    ctx.strokeStyle = paint.foam;
    ctx.lineWidth = Math.max(0.9, pose.ppm * 0.3);
    ctx.stroke();
    if (cls.boats) drawBoats(ctx, pose, cls, st, side, paint);
  }
  // a shot-torn hull shows it: splintered gaps along the rail
  if (!paint.silhouette && ship.struck) {
    const near = faces.find((f) => f.facing > 0) ?? faces[0];
    for (let h = 0; h < ship.struck.hits; h++) {
      const q = stationAt(st, 0.3 + 0.2 * h), p = P(q.u, near.side * q.half * 1.03, q.deck * 0.55);
      drawHit(ctx, p, pose.ppm, h + ship.struck.age * 7, paint);
    }
  }
}

function stationAt(st, s) {
  const f = Math.max(0, Math.min(STATIONS, s * STATIONS)), i = Math.min(STATIONS - 1, Math.floor(f)), m = f - i;
  const a = st[i], b = st[i + 1], lerp = (x, y) => x + (y - x) * m;
  return { u: lerp(a.u, b.u), uDeck: lerp(a.uDeck, b.uDeck), half: lerp(a.half, b.half), halfWater: lerp(a.halfWater, b.halfWater), deck: lerp(a.deck, b.deck) };
}

function drawBoats(ctx, pose, cls, st, side, paint) {
  for (let b = 0; b < cls.boats; b++) {
    const q = stationAt(st, 0.22 + 0.2 * b), v = side * (q.half + 0.9), w = q.deck + 0.4;
    poly(ctx, [pose.toScreen(q.u - 2.6, v, w + 0.9), pose.toScreen(q.u + 2.8, v, w + 1.0), pose.toScreen(q.u + 2.0, v, w - 0.2), pose.toScreen(q.u - 1.9, v, w - 0.2)]);
    ctx.fillStyle = paint.sailLit;
    ctx.fill();
    line(ctx, pose.toScreen(q.u - 1.6, v, w + 0.9), pose.toScreen(q.u - 1.6, v, w + 2.6), paint.line, Math.max(0.6, pose.ppm * 0.12));
    line(ctx, pose.toScreen(q.u + 1.8, v, w + 0.9), pose.toScreen(q.u + 1.8, v, w + 2.6), paint.line, Math.max(0.6, pose.ppm * 0.12));
  }
}

function drawHit(ctx, p, ppm, seed, paint) {
  const r = Math.max(4, ppm * 2.1);
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + seed, rr = r * (i % 2 ? 0.45 : 1 + 0.4 * hash(i, Math.floor(seed)));
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.8);
  }
  ctx.closePath();
  ctx.fillStyle = paint.fire;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = paint.glass;
  ctx.fill();
  ctx.fillStyle = paint.sailLit;          // splinters
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * hash(i, 7 + Math.floor(seed)), d = r * (1.3 + 1.6 * hash(i, 3 + Math.floor(seed)));
    ctx.fillRect(Math.cos(a) * d, Math.sin(a) * d - r * 0.3, Math.max(1, r * 0.22), Math.max(1, r * 0.22));
  }
  ctx.restore();
}

// ---- rig: masts, yards, sails, stays, flags, each sorted by depth ----------------------------------

function rigItems(g, pose, cls, ship, trim, paint) {
  const items = [];
  const P = (p) => pose.toScreen(p[0], p[1], p[2]);
  const sparWidth = Math.max(0.9, pose.ppm * 0.42);
  const stationsU = (at) => (at - 0.5) * cls.len;
  const masts = cls.masts.map((m) => {
    const deck = deckHeightAt(cls, m.at), u = stationsU(m.at), lean = Math.tan(rad(m.rake));
    const at = (frac) => [u - lean * m.h * frac, 0, deck + m.h * frac];
    return { ...m, station: m.at, u, deck, at };     // at(frac): the point that far up the mast
  });
  const bowDeck = deckHeightAt(cls, 0.97);
  const spritRoot = [cls.len * 0.44, 0, bowDeck + 0.4];
  const spritTip = [cls.len * 0.5 + cls.sprit * 0.94, 0, bowDeck + 0.4 + cls.sprit * 0.3];
  const fore = masts[0];
  const push = (depthPoint, draw) => items.push({ depth: pose.depth(depthPoint[0], depthPoint[1], depthPoint[2]), draw });

  // bowsprit and stays
  push(spritTip, () => line(g, P(spritRoot), P(spritTip), paint.spar, sparWidth));
  masts.forEach((m, i) => {
    const head = m.at(1), ahead = i === 0 ? spritTip : masts[i - 1].at(0.02);
    const half = stationAt(hullStations(cls), Math.max(0.02, m.station - 0.1)).half;
    push(m.at(0.5), () => {
      line(g, P(m.at(-0.02)), P(head), paint.spar, sparWidth);
      g.globalAlpha = paint.silhouette ? 0.9 : 0.5;
      const thin = Math.max(0.5, pose.ppm * 0.09);
      line(g, P(head), P(ahead), paint.line, thin);
      for (const side of [-1, 1]) {
        line(g, P(m.at(0.66)), P([m.u - 1.2, side * half, m.deck]), paint.line, thin);
        line(g, P(m.at(0.66)), P([m.u - 3.2, side * half, m.deck]), paint.line, thin);
        line(g, P(head), P([m.u - cls.len * 0.1, side * half, m.deck]), paint.line, thin);
      }
      g.globalAlpha = 1;
    });
  });

  // sails
  masts.forEach((m, mi) => {
    const squares = m.sails.filter((s) => s.k === 'sq');
    const setCount = Math.ceil(squares.length * trim.set - 1e-6);
    let sqIndex = 0, gaffPeak = null, throat = null;
    for (const s of m.sails) {
      if (s.k === 'sq') {
        const furled = sqIndex++ >= setCount;
        const top = m.at(s.y1), bot = m.at(s.y0);
        const ahead = 0.5;
        const corner = (c, half, side) => [c[0] + trim.yard[0] * half * side + trim.belly[0] * ahead, c[1] + trim.yard[1] * half * side + trim.belly[1] * ahead, c[2]];
        const grid = furled ? null : sailGrid(corner(top, s.w1, -1), corner(top, s.w1, 1), corner(bot, s.w0, -1), corner(bot, s.w0, 1),
          trim.belly, (s.w0 + s.w1) * 0.17, (s.y1 - s.y0) * m.h * 0.07, true);
        const mid = [(top[0] + bot[0]) / 2 + trim.belly[0] * 1.6, (top[1] + bot[1]) / 2 + trim.belly[1] * 1.6, (top[2] + bot[2]) / 2];
        push(mid, () => {
          if (grid) drawSail(g, pose, grid, paint, ship, mi * 10 + sqIndex);
          line(g, P(corner(top, s.w1 * 1.06, -1)), P(corner(top, s.w1 * 1.06, 1)), paint.spar, sparWidth * 0.8);
          if (furled) line(g, P(corner(top, s.w1 * 0.9, -1)), P(corner(top, s.w1 * 0.9, 1)), paint.sailShade, sparWidth * 1.3);
        });
      } else if (s.k === 'gaff' || s.k === 'lug') {
        const inPlane = (a, y) => { const c = m.at(y / m.h); return [c[0] + trim.boomDir[0] * a, c[1] + trim.boomDir[1] * a, c[2]]; };
        let tack, thr, peak, clew;
        if (s.k === 'gaff') {
          tack = inPlane(0.3, s.y0 * m.h); thr = inPlane(0.3, s.y1 * m.h);
          peak = inPlane(s.gaff * Math.cos(rad(s.peak)), s.y1 * m.h + s.gaff * Math.sin(rad(s.peak)));
          clew = inPlane(s.boom, s.y0 * m.h + 0.6);
        } else {
          tack = inPlane(-s.fore, s.y0 * m.h); thr = inPlane(-s.fore * 1.25, s.y1 * m.h - 0.8);
          peak = inPlane(-s.fore * 1.25 + s.yard * Math.cos(rad(s.peak)), s.y1 * m.h - 0.8 + s.yard * Math.sin(rad(s.peak)));
          clew = inPlane(s.foot, s.y0 * m.h + 0.8);
        }
        gaffPeak = peak; throat = thr;
        const grid = sailGrid(thr, peak, tack, clew, trim.lee, Math.hypot(clew[0] - tack[0], clew[1] - tack[1]) * 0.09, 0, false);
        const mid = [(thr[0] + clew[0]) / 2 + trim.lee[0], (thr[1] + clew[1]) / 2 + trim.lee[1], (thr[2] + clew[2]) / 2];
        push(mid, () => {
          drawSail(g, pose, grid, paint, ship, mi * 10 + 7);
          line(g, P(thr), P(peak), paint.spar, sparWidth * 0.8);
          if (s.k === 'gaff') line(g, P(tack), P(inPlane(s.boom * 1.04, s.y0 * m.h + 0.5)), paint.spar, sparWidth * 0.8);
        });
      } else if (s.k === 'gafftop' && gaffPeak) {
        const head = m.at(0.99), grid = sailGrid(head, head, throat, gaffPeak, trim.lee, 0.5, 0, false);
        const mid = [(head[0] + gaffPeak[0]) / 2, (head[1] + gaffPeak[1]) / 2, (head[2] + gaffPeak[2]) / 2];
        push(mid, () => drawSail(g, pose, grid, paint, ship, mi * 10 + 8));
      }
    }
  });

  // headsails
  for (let j = 0; j < cls.jibs; j++) {
    const f = (j + 1) / cls.jibs;
    const tack = lerp3(spritRoot, spritTip, 0.25 + 0.75 * f);
    const head = fore.at(0.5 + 0.46 * f);
    const foot = lerp3(tack, fore.at(0.06), 0.66);
    const clew = [foot[0] + trim.lee[0] * 1.6, foot[1] + trim.lee[1] * 1.6, foot[2] + 1.2 + j * 0.8];
    const grid = sailGrid(head, head, tack, clew, trim.lee, 0.9, 0, false);
    const mid = lerp3(tack, head, 0.45);
    push([mid[0] + trim.lee[0], mid[1] + trim.lee[1], mid[2]], () => drawSail(g, pose, grid, paint, ship, 90 + j));
  }

  // flags stream downwind: an ensign aft, a pennant at the main truck
  const main = masts.reduce((a, b) => (b.h > a.h ? b : a));
  const sternDeck = deckHeightAt(cls, 0.01);
  const staffFoot = [-cls.len * 0.5, 0, sternDeck], staffHead = [-cls.len * 0.5 - 0.8, 0, sternDeck + cls.len * 0.16 + 2];
  push(staffHead, () => {
    line(g, P(staffFoot), P(staffHead), paint.spar, Math.max(0.6, sparWidth * 0.5));
    drawFlag(g, pose, staffHead, trim, paint, cls.len * 0.2 + 2.2, cls.len * 0.075 + 1.5, 0);
  });
  push(main.at(1.05), () => {
    line(g, P(main.at(1)), P(main.at(1.07)), paint.spar, Math.max(0.6, sparWidth * 0.5));
    drawFlag(g, pose, main.at(1.07), trim, paint, cls.len * 0.24 + 3, 0.9, 1);
  });
  return items;
}

// A sail as a small grid of points: straight where it is bent to a spar, bellied where it is free.
function sailGrid(topA, topB, botA, botB, bellyDir, belly, roach, square) {
  const COLS = 6, ROWS = 4, grid = [];
  for (let r = 0; r <= ROWS; r++) {
    const t = r / ROWS, row = [];
    const a = lerp3(topA, botA, t), b = lerp3(topB, botB, t);
    const depthProfile = square ? 4 * t * (1 - t) * 0.6 + t * 0.55 : 0.35 + 0.65 * Math.sin(Math.PI * t);
    for (let c = 0; c <= COLS; c++) {
      const s = c / COLS, p = lerp3(a, b, s);
      const bulge = belly * Math.sin(Math.PI * s) * depthProfile;
      const lift = square && r === ROWS ? roach * Math.sin(Math.PI * s) : 0;
      row.push([p[0] + bellyDir[0] * bulge, p[1] + bellyDir[1] * bulge, p[2] + lift]);
    }
    grid.push(row);
  }
  return grid;
}

// Each cloth of the sail is one flat tone, lit by the storm light: shaded bellies and seams for free.
function drawSail(ctx, pose, grid, paint, ship, seed) {
  const rows = grid.length - 1, cols = grid[0].length - 1;
  const S = grid.map((row) => row.map((p) => pose.toScreen(p[0], p[1], p[2])));
  const outline = () => {
    ctx.beginPath();
    for (let c = 0; c <= cols; c++) { const p = S[0][c]; if (c) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
    for (let r = 1; r <= rows; r++) ctx.lineTo(S[r][cols][0], S[r][cols][1]);
    for (let c = cols - 1; c >= 0; c--) ctx.lineTo(S[rows][c][0], S[rows][c][1]);
    for (let r = rows - 1; r >= 1; r--) ctx.lineTo(S[r][0][0], S[r][0][1]);
    ctx.closePath();
  };
  if (paint.silhouette) { outline(); ctx.fillStyle = paint.sailLit; ctx.fill(); return; }
  const world = grid.map((row) => row.map((p) => pose.offset(p[0], p[1], p[2])));
  const mr = Math.floor(rows / 2);
  const tones = [];
  for (let c = 0; c < cols; c++) {
    const a = sub3(world[mr][c + 1], world[mr][c]), b = sub3(world[rows][c], world[0][c]);
    let n = cross3(a, b);
    const len = Math.hypot(n[0], n[1], n[2]) || 1;
    n = [n[0] / len, n[1] / len, n[2] / len];
    if (n[0] * pose.eye3[0] + n[1] * pose.eye3[1] + n[2] * pose.eye3[2] < 0) n = [-n[0], -n[1], -n[2]];
    const lit = Math.max(0, n[0] * paint.L[0] + n[1] * paint.L[1] + n[2] * paint.L[2]);
    tones.push(Math.max(0, Math.min(1, (lit - 0.28) * 1.9)));
  }
  const avg = tones.reduce((x, y) => x + y, 0) / cols;
  outline();
  ctx.fillStyle = mix(paint.sailShade, paint.sailLit, avg);
  ctx.fill();
  for (let c = 0; c < cols; c++) {
    ctx.beginPath();
    for (let r = 0; r <= rows; r++) { const p = S[r][c]; if (r) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
    for (let r = rows; r >= 0; r--) ctx.lineTo(S[r][c + 1][0], S[r][c + 1][1]);
    ctx.closePath();
    ctx.fillStyle = mix(paint.sailShade, paint.sailLit, tones[c]);
    ctx.fill();
  }
  // seams between the cloths, a reef band, and a crisp dark edge
  ctx.strokeStyle = paint.seam;
  ctx.lineWidth = Math.max(0.5, pose.ppm * 0.07);
  ctx.beginPath();
  for (let c = 1; c < cols; c++) {
    for (let r = 0; r <= rows; r++) { const p = S[r][c]; if (r) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
  }
  for (let c = 0; c <= cols; c++) { const p = S[1][c]; if (c) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
  ctx.stroke();
  outline();
  ctx.strokeStyle = paint.edge;
  ctx.lineWidth = Math.max(0.6, pose.ppm * 0.09);
  ctx.stroke();
  // shot holes where her canvas is torn
  const holes = Math.round((1 - (ship.canvas ?? 1)) * 8);
  ctx.fillStyle = paint.hole;
  for (let h = 0; h < holes; h++) {
    if (hash(seed, h) > 0.3) continue;
    const r = 1 + Math.floor(hash(seed + 3, h) * (rows - 1)), c = 1 + Math.floor(hash(seed + 5, h) * (cols - 1));
    const p = S[r][c], big = 0.6 + 1.1 * hash(seed + 9, h);
    ctx.beginPath();
    ctx.ellipse(p[0] + 3 * hash(h, seed), p[1] + 2 * hash(h + 2, seed), Math.max(0.9, pose.ppm * 0.3 * big), Math.max(1.2, pose.ppm * 0.62 * big), 0.4 + hash(h, seed + 1), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFlag(ctx, pose, hoist, trim, paint, length, height, pennant) {
  const base = pose.offset(hoist[0], hoist[1], hoist[2]);
  const P = (along, down) => {
    const wave = Math.sin(along * 0.9 - pose.t * 5) * 0.16 * along / length * (pennant ? 2.2 : 1) * height;
    // stream in world space: downwind, sagging a little, rippling
    const wx = base[0] + trim.windTo[0] * along, wy = base[1] + trim.windTo[1] * along, wz = base[2] - down - along * 0.1 + wave;
    return pose.place([wx, wy, wz]);
  };
  const N = 7;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const a = length * i / N; const p = P(a, 0); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
  for (let i = N; i >= 0; i--) { const a = length * i / N; const p = P(a, pennant ? height * (1 - i / N) : height); ctx.lineTo(p[0], p[1]); }
  ctx.closePath();
  ctx.fillStyle = paint.flag;
  ctx.fill();
  if (!pennant && !paint.silhouette) {
    ctx.strokeStyle = paint.edge;
    ctx.lineWidth = Math.max(0.5, pose.ppm * 0.07);
    ctx.stroke();
  }
}

// ---- spray -----------------------------------------------------------------------------------------

function drawBowSpray(ctx, pose, cls, ship, trim, paint) {
  const speed = ship.speedKn ?? 0;
  if (speed < 2) return;
  const force = Math.min(1.4, speed / 6) * (1 + Math.abs(ship.heelDeg ?? 0) / 30);
  const bow = cls.len * 0.5;
  ctx.fillStyle = paint.foam;
  const lee = -trim.side;
  for (let i = 0; i < 46; i++) {
    const cyc = (hash(i, 11) + pose.t * (0.5 + hash(i, 5))) % 1;
    const back = hash(i, 1) * cls.len * 0.34 * (0.3 + cyc);
    const out = lee * (0.4 + hash(i, 2) * 4.2 * cyc * force) + (hash(i, 9) - 0.5) * 2.4;
    const up = (0.3 + hash(i, 3) * 4.6 * force) * Math.sin(Math.PI * Math.min(1, cyc * 1.15));
    const p = pose.toScreen(bow - back, out, up);
    const r = Math.max(0.7, pose.ppm * (0.16 + 0.38 * hash(i, 4)) * (1.2 - cyc));
    ctx.globalAlpha = 0.95 - 0.5 * cyc;
    ctx.beginPath();
    ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // the bow wave itself: a bone-white moustache at the stem
  for (const side of [-1, 1]) {
    ctx.beginPath();
    const pts = [[bow + 0.4, 0, 0], [bow - 2, side * 2.2, 1.5 * force], [bow - cls.len * 0.16, side * (cls.beam * 0.5 + 1.4), 0.1], [bow - cls.len * 0.1, side * (cls.beam * 0.34), 0]];
    pts.forEach((q, i) => { const p = pose.toScreen(q[0], q[1], q[2]); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
    ctx.closePath();
    ctx.fill();
  }
}

// ---- small helpers ----------------------------------------------------------------------------------

function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
  ctx.closePath();
}

function line(ctx, a, b, color, width) {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
