// The ships of the Tegelzee: six classes as simple 3D models (hull stations, masts, yards, sails as
// curved quads, flags), painted through the camera in cobalt brushwork so they turn to any heading.

import { factionInk, wash } from './theme.js';

const RAD = Math.PI / 180;

/** Paint one ship: reflection is separate (drawShipReflection); this is hull, rig, sails and flags. */
export function drawShip(ctx, camera, ship, theme, env = {}) {
  const pose = poseShip(camera, ship, env);
  if (!pose) return;
  const ink = factionInk(ship.faction, theme);
  const model = buildShip(SHIP_CLASSES[ship.cls], ink, theme.color.glaze, pose.trim, pose, ship, env);
  const place = (p, clamp) => pose.place(p, false, clamp);

  for (const item of model.hull) paintItem(ctx, item, place, pose);
  const rig = [];
  for (const item of model.rig) {
    const pts = projectAll(item.pts, place, item.clamp);
    if (!pts) continue;
    rig.push({ item, pts, depth: item.depthBias + pts.reduce((s, p) => s + p.depth, 0) / pts.length });
  }
  rig.sort((a, b) => b.depth - a.depth);
  for (const r of rig) paintProjected(ctx, r.item, r.pts, pose);
}

/** The classes, stern at t = 0 and stem at t = 1. Heights are metres above the waterline. */
export const SHIP_CLASSES = {
  smak: { label: 'Smak', role: 'coaster, one mast, leeboards',
    len: 17, beam: 6.2, free: 1.8, sternRise: 1.0, bowRise: 1.5, transom: 0.6, tumble: 0.05, bowPow: 3.4,
    stemRake: 1.0, sternOver: 0.6, bowsprit: { len: 7, riseDeg: 10 }, guns: 2, leeboards: true, headsails: 2,
    masts: [ { at: 0.60, h: 21, rake: 1, gaff: { boom: 12.5, gaff: 8, zBoom: 3.4, zGaff: 13.5 }, squares: [] } ] },
  jacht: { label: 'Jacht', role: 'fast yacht, two raked masts',
    len: 24, beam: 6.6, free: 2.0, sternRise: 2.4, bowRise: 1.2, transom: 0.55, tumble: 0.08, bowPow: 2.2,
    quarter: { to: 0.24, h: 1.0 }, stemRake: 2.6, sternOver: 1.4, bowsprit: { len: 8, riseDeg: 14 }, guns: 4, headsails: 2,
    masts: [
      { at: 0.70, h: 23, rake: 7, gaff: { boom: 9.5, gaff: 7, zBoom: 3.6, zGaff: 15 }, squares: [] },
      { at: 0.36, h: 27, rake: 10, gaff: { boom: 12.5, gaff: 8.5, zBoom: 4.2, zGaff: 17 }, squares: [ [0.70, 0.93, 8.5, 6] ] },
    ] },
  brigantijn: { label: 'Brigantijn', role: 'privateer, square fore and gaff main',
    len: 30, beam: 8.4, free: 2.6, sternRise: 1.9, bowRise: 1.5, transom: 0.62, tumble: 0.1, bowPow: 2.5,
    quarter: { to: 0.28, h: 1.2 }, stemRake: 2.6, sternOver: 1.6, bowsprit: { len: 11, riseDeg: 16 }, guns: 7, headsails: 2,
    masts: [
      { at: 0.68, h: 28, rake: 2, squares: [ [0.19, 0.44, 15.5, 14], [0.455, 0.75, 14, 10.5], [0.765, 0.96, 10.5, 7.5] ] },
      { at: 0.34, h: 31, rake: 5, gaff: { boom: 15.5, gaff: 10.5, zBoom: 4.8, zGaff: 17.5 }, squares: [ [0.66, 0.9, 11, 8] ] },
    ] },
  fluyt: { label: 'Fluyt', role: 'merchant, pear hull, narrow stern',
    len: 34, beam: 10.4, free: 3.2, sternRise: 4.4, bowRise: 1.6, transom: 0.3, tumble: 0.3, bowPow: 3.6,
    quarter: { to: 0.3, h: 1.3 }, poop: { to: 0.13, h: 1.3 }, stemRake: 1.4, sternOver: 2.4,
    bowsprit: { len: 9.5, riseDeg: 24 }, spritsail: true, guns: 3, headsails: 0,
    masts: [
      { at: 0.82, h: 24, rake: 0, squares: [ [0.24, 0.6, 14, 12.5], [0.62, 0.95, 12, 7.5] ] },
      { at: 0.52, h: 28, rake: 1, squares: [ [0.22, 0.58, 16.5, 15], [0.6, 0.95, 14, 8.5] ] },
      { at: 0.22, h: 19, rake: 3, lateen: { len: 17, zMid: 11 }, squares: [] },
    ] },
  fregat: { label: 'Fregat', role: 'warship, three tall masts, one gun deck',
    len: 39, beam: 9.6, free: 2.9, sternRise: 2.0, bowRise: 1.4, transom: 0.66, tumble: 0.12, bowPow: 2.4,
    quarter: { to: 0.3, h: 1.3 }, fore: { from: 0.84, h: 0.8 }, stemRake: 3.2, sternOver: 1.8,
    bowsprit: { len: 12.5, riseDeg: 20 }, spritsail: true, guns: 11, headsails: 1,
    masts: [
      { at: 0.80, h: 33, rake: 1, squares: [ [0.17, 0.42, 16.5, 15], [0.435, 0.73, 15, 10.5], [0.745, 0.96, 10.5, 7] ] },
      { at: 0.50, h: 37, rake: 2, squares: [ [0.16, 0.42, 18.5, 17], [0.435, 0.73, 17, 12], [0.745, 0.96, 12, 8] ] },
      { at: 0.19, h: 27, rake: 4, lateen: { len: 17, zMid: 12 }, squares: [ [0.66, 0.93, 10.5, 7] ] },
    ] },
  spiegelschip: { label: 'Spiegelschip', role: 'man-of-war, high flat stern, two gun decks',
    len: 46, beam: 12.8, free: 4.0, sternRise: 3.2, bowRise: 1.8, transom: 0.82, tumble: 0.17, bowPow: 2.9,
    quarter: { to: 0.36, h: 1.9 }, poop: { to: 0.17, h: 1.9 }, fore: { from: 0.8, h: 1.7 }, stemRake: 4.2, sternOver: 2.2,
    bowsprit: { len: 14, riseDeg: 26 }, spritsail: true, spritTop: true, guns: 12, gunRows: 2, headsails: 0, lantern: true,
    masts: [
      { at: 0.80, h: 36, rake: 0, squares: [ [0.2, 0.44, 19, 17.5], [0.455, 0.74, 17.5, 12.5], [0.755, 0.96, 12.5, 8.5] ] },
      { at: 0.50, h: 42, rake: 1, squares: [ [0.18, 0.43, 22, 20], [0.445, 0.74, 20, 14], [0.755, 0.96, 14, 9.5] ] },
      { at: 0.20, h: 31, rake: 3, lateen: { len: 21, zMid: 14 }, squares: [ [0.68, 0.94, 12, 8] ] },
    ] },
};

/** Masthead height above the sea in world metres, for placing tags over a ship. */
export function shipHeightM(ship, camera, env) {
  const pose = poseShip(camera, ship, env);
  const cls = SHIP_CLASSES[ship.cls];
  return (pose ? pose.k : 1) * Math.max(...cls.masts.map((m) => m.h));
}

/** The mirror image under a ship: deep pigment for the hull, a thin wash for the sails. */
export function drawShipReflection(ctx, camera, ship, theme, env = {}) {
  const pose = poseShip(camera, ship, env);
  if (!pose) return;
  const ink = factionInk(ship.faction, theme);
  const model = buildShip(SHIP_CLASSES[ship.cls], ink, theme.color.glaze, pose.trim, pose, ship, env);
  const place = (p) => pose.place(p, true, false);
  for (const item of [...model.rig, ...model.hull]) {
    if (!item.mirror) continue;
    const pts = projectAll(item.pts, place);
    if (!pts) continue;
    tracePath(ctx, pts, true);
    ctx.fillStyle = wash(item.mirror === 'hull' ? ink.deep : theme.color.cobaltMid, item.mirror === 'hull' ? 0.5 : 0.17);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- pose: model metres -> screen

function poseShip(camera, ship, env) {
  const here = camera.project(ship.x, ship.y, 0);
  if (!here) return null;
  const k = (env.shipScale ?? 1) * camera.farMagnify(here.scale * (env.shipScale ?? 1));
  const t = env.t ?? 0, swell = env.swell ?? { heightM: 1, periodS: 7 };
  const phase = (2 * Math.PI * t) / swell.periodS + ship.x * 0.013 + ship.y * 0.017;
  const bob = env.calm ? 0 : swell.heightM * 0.22 * Math.sin(phase);
  const pitch = env.calm ? 0 : 1.4 * RAD * Math.sin(phase + 1.3);
  const heel = (ship.heelDeg + (env.calm ? 0 : 1.2 * Math.sin(phase * 0.8 + 0.6))) * RAD;
  const h = ship.headingDeg * RAD;
  const fx = Math.sin(h), fy = Math.cos(h), sx = Math.cos(h), sy = -Math.sin(h);
  const ch = Math.cos(heel), sh = Math.sin(heel);
  const place = (p, mirror, clamp) => {
    const x = p[0] * ch + p[2] * sh;
    let z = -p[0] * sh + p[2] * ch + p[1] * pitch + bob / k;
    if (clamp && z < 0) z = 0;
    if (mirror) z = -0.72 * Math.max(z, 0);
    return camera.project(ship.x + (x * sx + p[1] * fx) * k, ship.y + (x * sy + p[1] * fy) * k, z * k);
  };
  const windFrom = env.windFromDeg ?? 0;
  let rel = (((windFrom - ship.headingDeg) % 360) + 540) % 360 - 180;     // + = wind over the starboard side
  const off = Math.abs(rel), side = rel >= 0 ? 1 : -1;
  const wt = (windFrom + 180) * RAD, wx = Math.sin(wt), wy = Math.cos(wt);
  const trim = {
    lee: -side,
    braceDeg: side * Math.min(58, (180 - off) * 0.42),
    sheetDeg: Math.min(80, Math.max(6, (off - 25) * 0.55)),
    windModel: [wx * sx + wy * sy, wx * fx + wy * fy],          // where the wind goes, in ship axes
    sailSet: ship.sailSet ?? 1, t,
  };
  const ppm = k * here.scale;                                    // screen pixels per model metre
  return { place, trim, k, ppm, detail: Math.min(1.25, Math.max(0.5, ppm / 5)), here };
}

function projectAll(pts, place, clamp) {
  const out = [];
  for (const p of pts) { const q = place(p, clamp); if (!q) return null; out.push(q); }
  return out;
}

function tracePath(ctx, pts, close) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  if (close) ctx.closePath();
}

function facesCamera(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p.x * q.y - q.x * p.y; }
  return a < 0;
}

function paintItem(ctx, item, place, pose) {
  const pts = projectAll(item.pts, place, item.clamp);
  if (pts) paintProjected(ctx, item, pts, pose);
}

function paintProjected(ctx, item, pts, pose) {
  if (item.minPpm && pose.ppm < item.minPpm) return;
  if (item.cull && !facesCamera(pts)) return;
  tracePath(ctx, pts, item.close);
  if (item.fill) for (const f of [].concat(item.fill)) { ctx.fillStyle = f; ctx.fill(); }
  if (item.stroke) {
    ctx.strokeStyle = item.stroke;
    ctx.lineWidth = item.lwM ? Math.max(item.lwMin ?? 0.7, item.lwM * pose.ppm) : (item.lw ?? 1) * pose.detail;
    ctx.lineJoin = 'round'; ctx.lineCap = item.cap ?? 'round';
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- the model

function buildShip(c, ink, glaze, trim, pose, ship, env) {
  const hull = [], rig = [];
  const poly = (list, pts, o) => list.push({ pts, close: true, depthBias: 0, ...o });
  const line = (list, pts, o) => list.push({ pts, close: false, depthBias: 0, ...o });
  const fine = pose.ppm > 2.2;                                   // near enough for seams, ports and shrouds

  // --- hull stations
  const ts = [0, 0.05, 0.11, 0.18, 0.26, 0.34, 0.42, 0.5, 0.58, 0.66, 0.74, 0.81, 0.87, 0.92, 0.96, 0.985, 1];
  for (const step of [c.quarter?.to, c.poop?.to, c.fore?.from]) if (step != null) ts.push(step - 0.003, step + 0.003);
  ts.sort((a, b) => a - b);
  const st = ts.map((t) => hullStation(c, t));
  const side = (s, sgn, key) => { const p = s[key]; return [p[0] * sgn, p[1], p[2]]; };

  // deck, then the steps between decks
  poly(hull, [...st.map((s) => side(s, 1, 'deck')), ...st.slice().reverse().map((s) => side(s, -1, 'deck'))],
    { fill: [glaze, ink.pale], stroke: ink.deep, lw: 0.6, cull: true });
  for (let i = 0; i < st.length - 1; i++) {
    const a = st[i], b = st[i + 1], dz = a.rail[2] - b.rail[2];
    if (Math.abs(dz) < 0.5 || Math.abs(a.t - b.t) > 0.01) continue;
    const lo = dz > 0 ? b : a, hi = dz > 0 ? a : b, y = lo.rail[1];
    const face = [[lo.rail[0], y, lo.rail[2] - 0.5], [-lo.rail[0], y, lo.rail[2] - 0.5], [-hi.rail[0], y, hi.rail[2]], [hi.rail[0], y, hi.rail[2]]];
    poly(hull, dz > 0 ? face : face.slice().reverse(), { fill: [glaze, ink.mid], stroke: ink.deep, lw: 0.7, cull: true });
  }

  // side planking: bilge and lower strake deep, upper strake mid, castles pale
  const strakes = [['keel', 'water', ink.deep], ['water', 'wale', ink.deep], ['wale', 'sheer', ink.solidMid], ['sheer', 'rail', null]];
  for (const sgn of [1, -1]) {
    for (let i = 0; i < st.length - 1; i++) {
      for (const [lo, hi, colour] of strakes) {
        const a0 = side(st[i], sgn, lo), a1 = side(st[i + 1], sgn, lo), b1 = side(st[i + 1], sgn, hi), b0 = side(st[i], sgn, hi);
        if (!colour && b0[2] - a0[2] < 0.2 && b1[2] - a1[2] < 0.2) continue;
        const fill = colour ? colour : [glaze, ink.pale];
        poly(hull, sgn > 0 ? [a0, a1, b1, b0] : [a1, a0, b0, b1],
          { fill, stroke: colour ?? ink.mid, lw: 0.5, cull: true, clamp: true, mirror: lo === 'keel' ? null : 'hull' });
      }
    }
  }
  // transom: the "spiegel", with its lights
  const s0 = st[0];
  poly(hull, [side(s0, -1, 'water'), side(s0, 1, 'water'), side(s0, 1, 'wale'), side(s0, 1, 'sheer'), side(s0, 1, 'rail'),
    side(s0, -1, 'rail'), side(s0, -1, 'sheer'), side(s0, -1, 'wale')],
    { fill: ink.solidMid, stroke: ink.deep, lw: 1, cull: true, clamp: true, mirror: 'hull' });
  if (fine) {
    const zLo = s0.wale[2] + 0.5, zHi = s0.rail[2] - 0.5, w = s0.rail[0] * 0.8;
    const yAt = (z) => s0.wale[1] + (s0.rail[1] - s0.wale[1]) * ((z - s0.wale[2]) / (s0.rail[2] - s0.wale[2])) - 0.05;
    poly(hull, [[-w, yAt(zLo), zLo], [w, yAt(zLo), zLo], [w, yAt(zHi), zHi], [-w, yAt(zHi), zHi]],
      { fill: glaze, stroke: ink.deep, lw: 0.7, cull: true });
    const n = c.transom > 0.7 ? 4 : c.transom > 0.5 ? 3 : 2, zm = (zLo + zHi) / 2, hh = (zHi - zLo) * 0.26;
    for (let i = 0; i < n; i++) {
      const x0 = -w * 0.78 + (i * 1.56 * w) / n + 0.1, x1 = x0 + (1.56 * w) / n - 0.25;
      poly(hull, [[x0, yAt(zm - hh), zm - hh], [x1, yAt(zm - hh), zm - hh], [x1, yAt(zm + hh), zm + hh], [x0, yAt(zm + hh), zm + hh]],
        { fill: ink.deep, cull: true });
    }
  }
  // wale and rail lines, gunports, leeboards: only on the side that faces us
  for (const sgn of [1, -1]) {
    const mid = st[Math.floor(st.length / 2)], next = st[Math.floor(st.length / 2) + 1];
    const probe = sgn > 0
      ? [side(mid, 1, 'water'), side(next, 1, 'water'), side(next, 1, 'rail'), side(mid, 1, 'rail')]
      : [side(next, -1, 'water'), side(mid, -1, 'water'), side(mid, -1, 'rail'), side(next, -1, 'rail')];
    const shown = projectAll(probe, (p) => pose.place(p, false, false));
    if (!shown || !facesCamera(shown)) continue;
    line(hull, st.map((s) => side(s, sgn, 'rail')), { stroke: ink.deep, lw: 1.1 });
    line(hull, st.map((s) => side(s, sgn, 'wale')), { stroke: glaze, lw: 1.0, minPpm: 1.4 });
    line(hull, st.map((s) => side(s, sgn, 'sheer')), { stroke: ink.deep, lw: 0.7, minPpm: 2.2 });
    if (fine) {
      const rows = c.gunRows ?? 1;
      for (let row = 0; row < rows; row++) {
        for (let g = 0; g < c.guns; g++) {
          const t = 0.2 + (0.62 * (g + 0.5)) / c.guns + row * 0.012;
          const s = hullStation(c, t), f0 = row === 0 ? 0.3 : -0.62, f1 = row === 0 ? 0.74 : -0.2;
          const at = (f, dy) => {
            const lo = f >= 0 ? s.wale : s.water, hi = f >= 0 ? s.sheer : s.wale, ff = f >= 0 ? f : 1 + f;
            return [sgn * (lo[0] + (hi[0] - lo[0]) * ff + 0.04), lo[1] + (hi[1] - lo[1]) * ff + dy, lo[2] + (hi[2] - lo[2]) * ff];
          };
          const q = [at(f0, -0.45), at(f0, 0.45), at(f1, 0.45), at(f1, -0.45)];
          const firing = ship.firing && (ship.firing.side === 'starboard') === (sgn > 0);
          poly(hull, sgn > 0 ? q : q.reverse(), { fill: row === 0 ? (firing ? glaze : ink.deep) : glaze, stroke: ink.deep, lw: 0.5 });
        }
      }
      if (c.leeboards) {
        const s = hullStation(c, 0.5), x = sgn * (s.wale[0] + 0.25), y = s.wale[1], top = s.rail[2];
        const q = [[x, y - 0.5, top], [x, y + 0.5, top], [x, y + 1.9, 0.9], [x, y + 1.3, -0.6], [x, y - 1.3, -0.6], [x, y - 1.9, 0.9]];
        poly(hull, sgn > 0 ? q : q.reverse(), { fill: [glaze, ink.mid], stroke: ink.deep, lw: 0.9, clamp: true });
      }
    }
  }

  // --- spars and sails
  const deckZ = c.free - 0.4;
  const yOf = (t) => (t - 0.5) * c.len;
  const stem = st[st.length - 1].rail;
  const bs = c.bowsprit, rise = bs.riseDeg * RAD;
  const spritAt = (f) => [0, stem[1] - 1 + bs.len * f * Math.cos(rise), stem[2] - 0.3 + bs.len * f * Math.sin(rise)];
  line(rig, [spritAt(-0.12), spritAt(1)], { stroke: ink.deep, lwM: 0.34, lwMin: 0.8 });

  const brace = trim.braceDeg * RAD, yardDir = [Math.cos(brace), Math.sin(brace), 0], sailFwd = [-Math.sin(brace), Math.cos(brace), 0];
  const setFrac = trim.sailSet;
  const mastPts = [];

  c.masts.forEach((m, mi) => {
    const yb = yOf(m.at), rake = Math.tan(m.rake * RAD);
    const at = (z) => [0, yb - rake * (z - deckZ), z];
    mastPts.push({ at, m });
    line(rig, [at(hullStation(c, m.at).deck[2]), at(m.h * 0.62)], { stroke: ink.deep, lwM: 0.42, lwMin: 0.9, cap: 'butt' });
    line(rig, [at(m.h * 0.62), at(m.h)], { stroke: ink.deep, lwM: 0.26, lwMin: 0.7, cap: 'butt' });
    if (m.squares.length > 1) line(rig, [add(at(m.h * 0.44), [-0.9, 0, 0]), add(at(m.h * 0.44), [0.9, 0, 0])], { stroke: ink.deep, lwM: 0.5, lwMin: 1, cap: 'butt', minPpm: 1.2 });

    m.squares.forEach((sq, si) => {
      if (setFrac < 0.9 && si === 2) return;                     // topgallants are the first canvas taken in
      const [f0, f1, wFoot, wHead] = sq;
      const head = add(at(m.h * f1), scale(sailFwd, 0.45)), foot = add(at(m.h * f0), scale(sailFwd, 0.45));
      squareSail(rig, head, foot, wHead, wFoot, yardDir, sailFwd, 0.15 * wFoot, ink, glaze, fine, ship, mi * 7 + si);
    });
    if (m.gaff) gaffSail(rig, m.gaff, at, trim, ink, glaze, fine);
    if (m.lateen) lateenSail(rig, m.lateen, at, trim, ink, glaze, fine, yb, st[0].rail[2] + 1.1);

    if (fine) {                                                   // shrouds to both rails, a stay forward
      const s = hullStation(c, m.at - 0.03);
      for (const sgn of [1, -1]) for (const dy of [-1.6, -0.5, 0.6]) {
        line(rig, [[sgn * s.rail[0], s.rail[1] + dy, s.rail[2]], at(m.h * 0.6)], { stroke: wash(ink.deep, 0.75), lw: 0.55, depthBias: sgn * 0.01 });
      }
    }
    const stayTo = mi === 0 ? spritAt(0.95) : mastPts[mi - 1].at(deckZ + 1);
    line(rig, [at(m.h * 0.97), stayTo], { stroke: wash(ink.deep, 0.7), lw: 0.55, minPpm: 1.2 });
  });

  // headsails: triangles from the bowsprit to the foremast
  const foreAt = mastPts[0].at, foreH = c.masts[0].h;
  for (let j = 0; j < (c.headsails ?? 0); j++) {
    const tack = spritAt(j === 0 ? 0.42 : 0.96), headPt = foreAt(foreH * (j === 0 ? 0.66 : 0.9));
    const clew = [trim.lee * 1.7, foreAt(deckZ)[1] + 1.2 + j * 3.4, deckZ + 2.2 + j * 1.6];
    triSail(rig, tack, headPt, clew, [trim.lee, 0.25, 0], 0.07 * dist(tack, headPt), ink, glaze, fine);
  }
  if (c.spritsail) {
    const hc = add(spritAt(0.62), [0, 0, -0.5]), fc = [hc[0], hc[1] + 0.6, Math.max(0.8, hc[2] - 4.6)];
    squareSail(rig, hc, fc, c.beam * 0.95, c.beam * 0.95, yardDir, sailFwd, c.beam * 0.1, ink, glaze, false, ship, 40);
  }
  if (c.spritTop) {
    const base = spritAt(0.98), top = add(base, [0, 0, 7.5]);
    line(rig, [base, top], { stroke: ink.deep, lwM: 0.24, lwMin: 0.7 });
    squareSail(rig, add(base, [0, 0.3, 6.6]), add(base, [0, 0.3, 2.2]), 5, 6.4, yardDir, sailFwd, 0.7, ink, glaze, false, ship, 41);
  }

  // --- flags: an ensign over the stern, a pennant at the main truck
  const stern = st[0].rail, staffTop = [0, stern[1] - 1.4, stern[2] + 5.2];
  line(rig, [[0, stern[1] - 0.3, stern[2]], staffTop], { stroke: ink.deep, lwM: 0.16, lwMin: 0.6 });
  flag(rig, staffTop, 4.6, 2.5, trim, [ink.deep, glaze, ink.deep], ink.deep, 0);
  const main = mastPts[Math.min(1, mastPts.length - 1)];
  flag(rig, main.at(main.m.h + 0.2), 7.5, 1.1, trim, [ink.deep], ink.deep, 1.7, true);
  if (c.lantern) poly(rig, [[-0.5, stern[1] - 0.6, stern[2] + 0.2], [0.5, stern[1] - 0.6, stern[2] + 0.2], [0.4, stern[1] - 0.7, stern[2] + 1.7], [-0.4, stern[1] - 0.7, stern[2] + 1.7]],
    { fill: glaze, stroke: ink.deep, lw: 0.8 });

  return { hull, rig };
}

/** One cross-section of the hull: half-breadths and heights at fraction t along her length. */
function hullStation(c, t) {
  const y = (t - 0.5) * c.len;
  const ease = (v) => v * v * (3 - 2 * v);
  const plan = t < 0.3 ? c.transom + (1 - c.transom) * ease(t / 0.3) : t < 0.58 ? 1 : 1 - Math.pow((t - 0.58) / 0.42, c.bowPow);
  const half = Math.max(0.03, plan) * c.beam / 2;
  const sheer = c.free + c.sternRise * Math.pow(Math.max(0, (0.42 - t) / 0.42), 2) + c.bowRise * Math.pow(Math.max(0, (t - 0.55) / 0.45), 2);
  let rail = sheer;
  if (c.quarter && t <= c.quarter.to) rail += c.quarter.h;
  if (c.poop && t <= c.poop.to) rail += c.poop.h;
  if (c.fore && t >= c.fore.from) rail += c.fore.h;
  const wale = sheer * 0.44 + 0.1;
  const over = c.stemRake * Math.pow(Math.max(0, (t - 0.72) / 0.28), 1.6) - c.sternOver * Math.pow(Math.max(0, (0.22 - t) / 0.22), 1.4);
  const tumbleAt = (z) => 1 - c.tumble * Math.min(1.25, (z - wale) / (sheer - wale));
  return {
    t,
    keel: [half * 0.7, y, -1.6],
    water: [half * 0.9, y + over * 0.15, 0],
    wale: [half, y + over * 0.5, wale],
    sheer: [half * tumbleAt(sheer), y + over * 0.9, sheer],
    rail: [half * tumbleAt(rail), y + over, rail],
    deck: [half * tumbleAt(rail) * 0.98, y + over, rail - 0.45],
  };
}

/** A square sail: a curved quad hung from its yard, bellied downwind, with cloth seams and a wash of shade. */
function squareSail(rig, head, foot, wHead, wFoot, yardDir, fwd, belly, ink, glaze, fine, ship, seed) {
  const at = (u, v) => {
    const c = lerp3(head, foot, v), w = (wHead + (wFoot - wHead) * v) / 2;
    const b = belly * (1 - u * u) * Math.pow(Math.sin(Math.PI * 0.78 * v), 0.9);
    const roach = (head[2] - foot[2]) * 0.07 * (1 - u * u) * v * v;
    return [c[0] + yardDir[0] * u * w + fwd[0] * b, c[1] + yardDir[1] * u * w + fwd[1] * b, c[2] + roach];
  };
  const outline = [at(-1, 0), at(1, 0)];
  for (let i = 0; i <= 8; i++) outline.push(at(1 - i / 4, 1));
  const item = { pts: outline, close: true, depthBias: 0, fill: [glaze, wash(ink.deep, 0.05)], stroke: ink.deep, lw: 1.05, mirror: 'sail' };
  rig.push(item);
  const strip = (u0, u1) => { const p = []; for (let i = 0; i <= 5; i++) p.push(at(u0, i / 5)); for (let i = 5; i >= 0; i--) p.push(at(u1, i / 5)); return p; };
  const over = { close: true, depthBias: -0.02 };
  rig.push({ ...over, pts: strip(0.42, 1), fill: ink.pale, shadeSide: 1 });
  rig.push({ ...over, pts: [at(-1, 0), at(1, 0), at(1, 0.13), at(0, 0.16), at(-1, 0.13)], fill: ink.pale });
  if (fine) {
    for (const u of [-0.66, -0.33, 0, 0.33, 0.66]) {
      const p = []; for (let i = 0; i <= 5; i++) p.push(at(u, i / 5));
      rig.push({ pts: p, close: false, depthBias: -0.03, stroke: wash(ink.deep, 0.42), lw: 0.5 });
    }
    const reef = []; for (let i = 0; i <= 6; i++) reef.push(at(-1 + i / 3, 0.3));
    rig.push({ pts: reef, close: false, depthBias: -0.03, stroke: wash(ink.deep, 0.5), lw: 0.5 });
    if ((ship.canvas ?? 1) < 0.8 && seed % 2 === 0) {                 // shot holes in torn canvas
      for (const [u, v] of [[-0.3, 0.55], [0.45, 0.4]]) {
        const p = []; for (let i = 0; i < 6; i++) p.push(at(u + 0.09 * Math.cos(i * 1.05 + seed), v + 0.07 * Math.sin(i * 1.05 + seed)));
        rig.push({ pts: p, close: true, depthBias: -0.04, fill: ink.deep });
      }
    }
  }
  rig.push({ pts: [at(-1.07, 0), at(1.07, 0)], close: false, depthBias: -0.05, stroke: ink.deep, lwM: 0.28, lwMin: 0.8, cap: 'butt' });
}

/** A gaff sail: four corners between mast, gaff and boom, swung to leeward. */
function gaffSail(rig, g, mastAt, trim, ink, glaze, fine) {
  const lee = trim.lee, a = trim.sheetDeg * RAD, a2 = a + 9 * RAD, e = 31 * RAD;
  const tack = mastAt(g.zBoom), throat = mastAt(g.zGaff);
  const clew = add(tack, [lee * Math.sin(a) * g.boom, -Math.cos(a) * g.boom, g.boom * 0.07]);
  const peak = add(throat, [lee * Math.sin(a2) * g.gaff * Math.cos(e), -Math.cos(a2) * g.gaff * Math.cos(e), g.gaff * Math.sin(e)]);
  const out = [lee * Math.cos(a), Math.sin(a), 0], belly = 0.09 * g.boom;
  const at = (s, t) => {
    const p = lerp3(lerp3(tack, clew, s), lerp3(throat, peak, s), t), b = belly * Math.sin(Math.PI * s) * Math.sin(Math.PI * (0.1 + 0.8 * t));
    return [p[0] + out[0] * b, p[1] + out[1] * b, p[2]];
  };
  const outline = [tack, throat, peak];
  for (let i = 1; i <= 4; i++) outline.push(add(lerp3(peak, clew, i / 4), scale(out, -belly * 0.25 * Math.sin((Math.PI * i) / 4))));
  rig.push({ pts: outline, close: true, depthBias: 0, fill: [glaze, wash(ink.deep, 0.05)], stroke: ink.deep, lw: 1.05, mirror: 'sail' });
  const shade = []; for (let i = 0; i <= 4; i++) shade.push(at(0.62, i / 4)); for (let i = 4; i >= 0; i--) shade.push(at(1, i / 4));
  rig.push({ pts: shade, close: true, depthBias: -0.02, fill: ink.pale });
  if (fine) for (const s of [0.2, 0.4, 0.6, 0.8]) {
    const p = []; for (let i = 0; i <= 5; i++) p.push(at(s, i / 5));
    rig.push({ pts: p, close: false, depthBias: -0.03, stroke: wash(ink.deep, 0.42), lw: 0.5 });
  }
  rig.push({ pts: [tack, add(clew, scale(sub(clew, tack), 0.06))], close: false, depthBias: -0.05, stroke: ink.deep, lwM: 0.3, lwMin: 0.8, cap: 'butt' });
  rig.push({ pts: [throat, add(peak, scale(sub(peak, throat), 0.08))], close: false, depthBias: -0.05, stroke: ink.deep, lwM: 0.24, lwMin: 0.8, cap: 'butt' });
}

/** A lateen mizzen: a triangle under a long slanted yard. */
function lateenSail(rig, l, mastAt, trim, ink, glaze, fine, yb, clewZ) {
  const lee = trim.lee, a = trim.sheetDeg * 0.45 * RAD, e = 50 * RAD;
  const dir = [lee * Math.sin(a) * Math.cos(e), -Math.cos(a) * Math.cos(e), Math.sin(e)];
  const mid = add(mastAt(l.zMid), [lee * 0.4, 0, 0]);
  const low = add(mid, scale(dir, -0.42 * l.len)), peak = add(mid, scale(dir, 0.58 * l.len));
  const clew = [lee * (1.2 + Math.sin(a) * 3), yb - l.len * 0.5, clewZ];
  triSail(rig, low, peak, clew, [lee, 0.2, 0], 0.06 * l.len, ink, glaze, fine);
  rig.push({ pts: [add(low, scale(dir, -0.6)), add(peak, scale(dir, 0.6))], close: false, depthBias: -0.05, stroke: ink.deep, lwM: 0.26, lwMin: 0.8, cap: 'butt' });
}

/** A three-cornered sail (jib, staysail, lateen): luff from a to b, clew at c. */
function triSail(rig, a, b, c, out, belly, ink, glaze, fine) {
  const at = (s, t) => {
    const p = lerp3(lerp3(a, b, s), c, t), k = belly * Math.sin(Math.PI * s) * Math.sin(Math.PI * t);
    return [p[0] + out[0] * k, p[1] + out[1] * k, p[2]];
  };
  const outline = [a, b];
  for (let i = 1; i <= 4; i++) outline.push(add(lerp3(b, c, i / 4), scale(out, belly * 0.5 * Math.sin((Math.PI * i) / 4))));
  for (let i = 1; i <= 3; i++) outline.push(add(lerp3(c, a, i / 4), [0, 0, 0.05 * dist(a, c) * Math.sin((Math.PI * i) / 4)]));
  rig.push({ pts: outline, close: true, depthBias: 0, fill: [glaze, wash(ink.deep, 0.05)], stroke: ink.deep, lw: 1, mirror: 'sail' });
  rig.push({ pts: [lerp3(b, c, 0.02), c, lerp3(lerp3(a, b, 0.55), c, 0.45)], close: true, depthBias: -0.02, fill: ink.pale });
  if (fine) for (const s of [0.3, 0.55, 0.8]) {
    const p = []; for (let i = 0; i <= 4; i++) p.push(at(s, i / 4));
    rig.push({ pts: p, close: false, depthBias: -0.03, stroke: wash(ink.deep, 0.4), lw: 0.5 });
  }
}

/** A flag streaming downwind in stripes, with a slow wave along its fly. */
function flag(rig, hoistTop, fly, hoist, trim, stripes, edge, phase, taper = false) {
  const [wx, wy] = trim.windModel, n = 6;
  const at = (i, drop) => {
    const s = i / n, wave = 0.32 * s * Math.sin(trim.t * 5.2 - s * 5 + phase);
    return [hoistTop[0] + wx * fly * s - wy * wave * 2, hoistTop[1] + wy * fly * s + wx * wave * 2,
      hoistTop[2] - drop * (taper ? 1 - s * 0.95 : 1) - 0.5 * s * s - wave];
  };
  stripes.forEach((colour, k) => {
    const top = [], bottom = [];
    for (let i = 0; i <= n; i++) { top.push(at(i, (hoist * k) / stripes.length)); bottom.push(at(i, (hoist * (k + 1)) / stripes.length)); }
    rig.push({ pts: [...top, ...bottom.reverse()], close: true, depthBias: -0.06, fill: colour, stroke: edge, lw: 0.5 });
  });
}

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
