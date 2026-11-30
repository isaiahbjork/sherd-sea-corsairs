// ships.js — every ship class as a small 3D model, and drawShip(), which pushes it through the camera.
// Model space: u = metres toward the bow, v = metres to starboard, w = metres above the water.

import { rgba, horizonSailPx } from './theme.js';

const RAD = Math.PI / 180;

// Draw one ship as a moonlit silhouette, for any heading and heel. Returns her screen box for tags.
export function drawShip(ctx, camera, ship, theme, env = {}) {
  const cls = SHIP_CLASSES[ship.cls] ?? SHIP_CLASSES.brigantine;
  const pal = theme.palette;
  const pose = poseShip(camera, ship, cls, env);
  const model = buildModel(cls, ship, env);
  const P = (p) => pose.toScreen(p[0], p[1], p[2]);
  const s = pose.scale;
  const moon = env.moon ?? { x: camera.view.w / 2, y: -400 };
  const box = { left: 1e9, right: -1e9, top: 1e9, bottom: -1e9 };
  const silhouette = new Path2D();
  const take = (pts) => {
    for (const p of pts) {
      if (p.x < box.left) box.left = p.x;
      if (p.x > box.right) box.right = p.x;
      if (p.y < box.top) box.top = p.y;
      if (p.y > box.bottom) box.bottom = p.y;
    }
    addSameWinding(silhouette, pts);
    return pts;
  };

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (pose.far) {                       // hull-down: the sea hides whatever sinks below the horizon line
    ctx.beginPath();
    ctx.rect(0, 0, camera.view.w, camera.horizonY + 0.6);
    ctx.clip();
  }

  const hullPolys = model.hull.map((poly) => ({ tone: poly.tone, pts: poly.pts.map(P) }));
  const sails = model.sails
    .map((sail) => ({
      quads: sail.quads.map((q) => q.map(P)),
      border: sail.border.map(P),
      seams: sail.seams.map((line) => line.map(P)),
    }))
    .sort((a, b) => b.border[0].depth - a.border[0].depth);

  // 1. Her shadow and broken reflection, laid toward the viewer on the water.
  if (!pose.far) {
    const M = (p) => pose.toScreen(p[0], p[1], -0.42 * p[2]);
    ctx.fillStyle = rgba(pal.void, 0.5);
    for (const poly of model.hull) fillPoly(ctx, poly.pts.map(M));
    ctx.fillStyle = rgba(pal.void, 0.3);
    for (const sail of model.sails) fillPoly(ctx, sail.border.map(M));
  }

  // 2. Hull: pure silhouette, the lid of the deck a breath lighter.
  for (const poly of hullPolys) {
    ctx.fillStyle = poly.tone === 'deck' ? pal.night : pal.void;
    fillPoly(ctx, take(poly.pts));
  }

  // 3. Masts and spars.
  ctx.strokeStyle = pal.void;
  for (const spar of model.spars) {
    const a = P(spar.a);
    const b = P(spar.b);
    ctx.lineWidth = Math.max(pose.far ? 0.9 : 1.1, spar.wid * s);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    if (a.y < box.top) box.top = a.y;
    if (b.y < box.top) box.top = b.y;
    box.left = Math.min(box.left, a.x, b.x);
    box.right = Math.max(box.right, a.x, b.x);
  }

  // 4. Sails, far to near: dark cloth, a faint wash toward the moon, an ivory rim on the moon side.
  for (const sail of sails) {
    const c = centroid(sail.border);
    const toMoon = unit(moon.x - c.x, moon.y - c.y);
    const reach = Math.max(8, 16 * s);
    const wash = ctx.createLinearGradient(c.x + toMoon.x * reach, c.y + toMoon.y * reach, c.x - toMoon.x * reach, c.y - toMoon.y * reach);
    wash.addColorStop(0, pose.far ? pal.void : pal.lit);
    wash.addColorStop(0.45, pose.far ? pal.void : pal.night);
    wash.addColorStop(1, pal.void);
    ctx.fillStyle = wash;
    ctx.strokeStyle = pal.void;
    ctx.lineWidth = 0.7;
    for (const q of sail.quads) {
      take(q);
      fillPoly(ctx, q);
      if (!pose.far) ctx.stroke();          // close the hairline gaps between cloths
    }
    if (pose.far) continue;
    ctx.strokeStyle = rgba(pal.ivory, 0.1);
    ctx.lineWidth = 0.6;
    for (const seam of sail.seams) strokeLine(ctx, seam);
    ctx.strokeStyle = rgba(pal.void, 0.9);
    ctx.lineWidth = 1;
    strokeLine(ctx, sail.border, true);
    strokeRim(ctx, sail.border, moon, pal.ivory, Math.max(0.9, 0.24 * s), 0.95);
  }

  // 5. Standing rigging: thin black lines that only show against the light.
  if (!pose.far) {
    ctx.strokeStyle = rgba(pal.void, 0.85);
    ctx.lineWidth = Math.max(0.5, 0.11 * s);
    ctx.beginPath();
    for (const line of model.rigging) {
      const a = P(line[0]);
      const b = P(line[1]);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }

  // 6. Pennant at the truck, streaming down the wind: vermilion for the revenue, amber for us.
  drawPennant(ctx, pose, model, ship, env, pal);

  // 7. Fire light from gun flashes and hits, kept inside her own shape.
  if (env.lights?.length && !pose.far) {
    ctx.save();
    ctx.clip(silhouette);
    ctx.globalCompositeOperation = 'lighter';
    for (const light of env.lights) {
      const lp = pose.projectWorld(light.x, light.y, light.z ?? 2);
      const r = light.radiusM * lp.scale;
      const glow = ctx.createRadialGradient(lp.x, lp.y, 0, lp.x, lp.y, r);
      glow.addColorStop(0, rgba(pal.amber, 0.75 * light.strength));
      glow.addColorStop(0.4, rgba(pal.vermilion, 0.4 * light.strength));
      glow.addColorStop(1, rgba(pal.vermilion, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(lp.x - r, lp.y - r, 2 * r, 2 * r);
    }
    ctx.restore();
  }

  // 8. What the moon and her own lanterns pick out on the side we can see.
  const hullLid = hullPolys.find((poly) => poly.tone === 'deck');
  if (hullLid && !pose.far) strokeRim(ctx, hullLid.pts, moon, pal.ivory, Math.max(0.9, 0.2 * s), 0.9);
  drawSideLights(ctx, camera, pose, model, ship, cls, env, pal);

  ctx.restore();

  const keel = pose.toScreen(0, 0, 0);
  return { ...box, x: keel.x, y: keel.y, scale: s, far: pose.far, depth: pose.depth };
}

// The classes. Lengths in metres. Each is meant to be known by her black shape alone.
export const SHIP_CLASSES = {
  lugger: {
    label: 'Lugger', note: 'three raked masts, lug sails', guns: 3, gunRows: [0.5],
    hull: { len: 21, beam: 6.2, free: 1.8, bulwark: 0.7, sheerBow: 1.0, sheerStern: 0.8, rakeBow: 1.6, rakeStern: 0.6, transom: 0.7, bowFull: 2.6 },
    bowsprit: { len: 9, rise: 1.0 }, bumkin: { len: 5, rise: 1.2 },
    masts: [
      { u: 6.8, top: 16.5, rake: 3, lug: { tack: [-2.6, 2.6], clew: [7.2, 3.2], peak: [6.6, 16.2], throat: [-3.4, 10.5] } },
      { u: -0.6, top: 19.5, rake: 7, lug: { tack: [-3.0, 2.8], clew: [8.2, 3.4], peak: [7.4, 19.0], throat: [-3.8, 12.0] } },
      { u: -9.6, top: 12.5, rake: 12, lug: { tack: [-1.6, 2.8], clew: [6.2, 3.2], peak: [4.6, 12.2], throat: [-2.2, 8.0] } },
    ],
    jibs: [{ tack: 1.0, mast: 0, headH: 14, clewU: 8, clewH: 3.2 }],
  },
  cutter: {
    label: 'Revenue Cutter', note: 'one tall mast, long bowsprit', guns: 5, gunRows: [0.5],
    hull: { len: 24, beam: 7.8, free: 2.2, bulwark: 0.9, sheerBow: 1.1, sheerStern: 0.7, rakeBow: 2.2, rakeStern: 2.4, transom: 0.5, bowFull: 2.8 },
    bowsprit: { len: 15, rise: 1.2 },
    masts: [
      { u: 3.4, top: 32, rake: 2,
        gaff: { foot: 3.8, boom: 19, boomRise: 1.2, throat: 17.5, gaffLen: 12.5, peak: 25 },
        square: [[20.6, 29.6, 7.4, 5.0]] },
    ],
    jibs: [
      { tack: 1.0, mast: 0, headH: 27, clewU: 6, clewH: 4.2 },
      { tack: 0.55, mast: 0, headH: 22, clewU: 6.5, clewH: 4.6 },
      { tack: 0.0, mast: 0, headH: 17, clewU: 5, clewH: 4.0 },
    ],
  },
  brigantine: {
    label: 'Brigantine', note: 'two masts: square fore, gaff main', guns: 7, gunRows: [0.5],
    hull: { len: 31, beam: 8.2, free: 2.7, bulwark: 1.0, sheerBow: 1.5, sheerStern: 1.1, rakeBow: 3.2, rakeStern: 1.8, transom: 0.62, bowFull: 2.4, poop: { from: -0.45, rise: 1.0 } },
    bowsprit: { len: 13.5, rise: 3.4 },
    masts: [
      { u: 7.2, top: 30, rake: 2, square: [[5.6, 14.6, 8.8, 7.6], [15.3, 23.3, 7.4, 5.6], [23.9, 28.9, 5.3, 4.0]] },
      { u: -5.2, top: 33, rake: 5, gaff: { foot: 4.8, boom: 15.5, boomRise: 1.0, throat: 19, gaffLen: 10.5, peak: 26 }, gaffTop: true },
    ],
    jibs: [
      { tack: 1.0, mast: 0, headH: 27.5, clewU: 9.5, clewH: 5.6 },
      { tack: 0.6, mast: 0, headH: 22.5, clewU: 10.5, clewH: 6.6 },
    ],
  },
  xebec: {
    label: 'Xebec', note: 'three lateens, long beak', guns: 8, gunRows: [0.5],
    hull: { len: 34, beam: 8, free: 2.3, bulwark: 0.8, sheerBow: 1.2, sheerStern: 1.6, rakeBow: 6.5, rakeStern: 4.5, transom: 0.5, bowFull: 3.0 },
    bowsprit: { len: 6, rise: 0.8 },
    masts: [
      { u: 10.5, top: 20, rake: -12, lateen: { tack: [-11, 3.2], clew: [8, 3.4], peak: [9.5, 27] } },
      { u: -0.5, top: 23, rake: 0, lateen: { tack: [-12, 3.4], clew: [9.5, 3.6], peak: [11, 31] } },
      { u: -11.5, top: 16, rake: 3, lateen: { tack: [-6.5, 4.6], clew: [7, 4.8], peak: [7.5, 21] } },
    ],
    jibs: [],
  },
  frigate: {
    label: 'Frigate', note: 'three square-rigged masts, one gun deck', guns: 13, gunRows: [0.5],
    hull: { len: 44, beam: 11.2, free: 4.2, bulwark: 1.2, sheerBow: 1.6, sheerStern: 1.4, rakeBow: 4, rakeStern: 2.2, transom: 0.66, bowFull: 2.3, poop: { from: -0.38, rise: 1.3 }, fore: { from: 0.62, rise: 0.6 } },
    bowsprit: { len: 17, rise: 5 },
    masts: [
      { u: 13.5, top: 38, rake: 1, square: [[7.5, 17.5, 11, 9.6], [18.3, 28.3, 9.2, 7], [29, 35, 6.6, 5]] },
      { u: -0.5, top: 43, rake: 2, square: [[8, 19, 12.2, 10.6], [19.8, 31.3, 10.2, 7.6], [32, 39.5, 7.2, 5.4]] },
      { u: -14.5, top: 33, rake: 3, gaff: { foot: 8, boom: 11, boomRise: 0.8, throat: 16, gaffLen: 8, peak: 20.5 }, square: [[18.5, 26, 7.4, 5.6], [26.6, 31.2, 5.2, 4]] },
    ],
    jibs: [
      { tack: 1.0, mast: 0, headH: 34, clewU: 16, clewH: 8 },
      { tack: 0.55, mast: 0, headH: 27, clewU: 17, clewH: 9 },
    ],
  },
  twodecker: {
    label: 'Two-Decker', note: 'towering hull, two rows of guns', guns: 14, gunRows: [0.34, 0.66],
    hull: { len: 52, beam: 14.5, free: 7.2, bulwark: 1.3, sheerBow: 1.6, sheerStern: 2.2, rakeBow: 4.5, rakeStern: 2.6, transom: 0.74, bowFull: 2.1, poop: { from: -0.3, rise: 1.6 }, poop2: { from: -0.66, rise: 2.0 }, fore: { from: 0.58, rise: 1.2 } },
    bowsprit: { len: 19, rise: 7 },
    masts: [
      { u: 16.5, top: 46, rake: 0, square: [[11, 22, 13, 11.4], [22.8, 33.8, 10.8, 8.2], [34.5, 41, 7.6, 5.8], [41.6, 45.4, 5.2, 4.2]] },
      { u: 0, top: 52, rake: 1, square: [[11.5, 24, 14.4, 12.6], [24.8, 37, 12, 8.8], [37.8, 45.5, 8.2, 6.2], [46.1, 51, 5.6, 4.4]] },
      { u: -17, top: 40, rake: 2, gaff: { foot: 12.5, boom: 12, boomRise: 0.8, throat: 21, gaffLen: 9, peak: 26 }, square: [[23.5, 32, 8.6, 6.4], [32.6, 38.6, 6, 4.6]] },
    ],
    jibs: [
      { tack: 1.0, mast: 0, headH: 41, clewU: 19, clewH: 11 },
      { tack: 0.55, mast: 0, headH: 33, clewU: 20, clewH: 12 },
    ],
  },
};

export const CLASS_ORDER = ['lugger', 'cutter', 'brigantine', 'xebec', 'frigate', 'twodecker'];

export function rigHeightOf(cls) {
  return Math.max(...cls.masts.map((m) => Math.max(m.top, m.lateen ? m.lateen.peak[1] : 0)));
}

// Where she stands: model metres -> screen, through heel, heading and the camera (or the spyglass when far).
function poseShip(camera, ship, cls, env) {
  const h = ship.headingDeg * RAD;
  const fwd = [Math.sin(h), Math.cos(h)];
  const stb = [Math.cos(h), -Math.sin(h)];
  const heel = (ship.heelDeg ?? 0) * RAD;
  const cosH = Math.cos(heel);
  const sinH = Math.sin(heel);
  const swell = env.swell;
  const bob = swell ? 0.22 * swell.heightM * Math.sin(((env.t ?? 0) / swell.periodS) * 2 * Math.PI + ship.x * 0.011 + ship.y * 0.013) : 0;
  const real = camera.project(ship.x, ship.y, 0);
  const rig = rigHeightOf(cls);
  const wantPx = ship.hostile ? horizonSailPx.enemy : horizonSailPx.other;
  const far = !real.visible || real.scale * rig < wantPx;
  const projectWorld = far ? camera.spyglass(ship.x, ship.y, wantPx / rig, 1.6) : camera.project;
  const toWorld = (u, v, w) => {
    const v2 = v * cosH + w * sinH;
    const w2 = -v * sinH + w * cosH + (far ? 0 : bob);
    return [ship.x + u * fwd[0] + v2 * stb[0], ship.y + u * fwd[1] + v2 * stb[1], w2];
  };
  const toScreen = (u, v, w) => {
    const p = toWorld(u, v, w);
    return projectWorld(p[0], p[1], p[2]);
  };
  const scale = projectWorld(ship.x, ship.y, 0).scale;
  return { toScreen, toWorld, projectWorld, scale, far, depth: real.depth, fwd, stb };
}

// Hull, spars, sails, rigging: all in model metres, with sails set to the wind she feels.
function buildModel(cls, ship, env) {
  const h = cls.hull;
  const half = h.len / 2;
  const st = hullStations(h);
  const rel = env.wind ? norm180(env.wind.fromDeg - ship.headingDeg) : -90;
  const lee = rel >= 0 ? -1 : 1;                       // +1 when the lee side is starboard
  const off = Math.abs(rel);
  const brace = clamp((180 - off) / 2, 0, 62) * RAD;    // how far the yards swing from square
  const sheet = clamp(off * 0.5 - 10, 8, 78) * RAD;     // how far booms swing off the centreline
  const set = ship.sailSet ?? 1;

  const hull = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < st.length - 1; i++) {
      const a = st[i];
      const b = st[i + 1];
      hull.push({ tone: 'side', pts: [[a.u, side * a.hb, 0], [b.u, side * b.hb, 0], [b.uTop, side * b.hb, b.rail], [a.uTop, side * a.hb, a.rail]] });
    }
  }
  hull.push({ tone: 'side', pts: [[st[0].u, -st[0].hb, 0], [st[0].u, st[0].hb, 0], [st[0].uTop, st[0].hb, st[0].rail], [st[0].uTop, -st[0].hb, st[0].rail]] });
  hull.push({ tone: 'deck', pts: [...st.map((a) => [a.uTop, -a.hb, a.rail]), ...st.slice().reverse().map((a) => [a.uTop, a.hb, a.rail])] });

  const spars = [];
  const sails = [];
  const rigging = [];
  const bow = st[st.length - 1];
  const stemTop = [bow.uTop, 0, bow.rail];
  const spritTip = [bow.uTop + cls.bowsprit.len, 0, bow.rail + cls.bowsprit.rise];
  spars.push({ a: [half - 2, 0, bow.rail - 0.4], b: spritTip, wid: 0.4 });
  if (cls.bumkin) spars.push({ a: [st[0].uTop + 1, 0, st[0].rail], b: [st[0].uTop - cls.bumkin.len, 0, st[0].rail + cls.bumkin.rise], wid: 0.3 });

  const mastLines = cls.masts.map((m) => {
    const tanR = Math.tan((m.rake ?? 0) * RAD);
    return (w) => m.u - tanR * w;
  });

  cls.masts.forEach((m, mi) => {
    const mu = mastLines[mi];
    const foot = deckHeight(h, m.u / half);
    spars.push({ a: [m.u, 0, foot], b: [mu(m.top), 0, m.top], wid: 0.5 });
    const hbAt = halfBeam(h, m.u / half);
    const railAt = foot + h.bulwark;
    for (const side of [-1, 1]) {
      for (const k of [0.4, 1.7, 3.0]) rigging.push([[mu(m.top * 0.62), 0, m.top * 0.62], [m.u - k, side * hbAt, railAt]]);
      rigging.push([[mu(m.top * 0.95), 0, m.top * 0.95], [m.u - 5.5, side * hbAt * 0.96, railAt]]);
    }
    if (mi > 0) rigging.push([[mu(m.top * 0.93), 0, m.top * 0.93], [mastLines[mi - 1](cls.masts[mi - 1].top * 0.5), 0, cls.masts[mi - 1].top * 0.5]]);

    const squares = m.square ?? [];
    const carried = Math.max(1, Math.ceil(squares.length * set));
    squares.forEach((sq, k) => {
      const sail = squareSail(mu, sq, brace, lee);
      spars.push({ a: sail.yardEnds[0], b: sail.yardEnds[1], wid: 0.32 });
      if (k < carried) sails.push(sail);
    });
    if (m.gaff) {
      const g = m.gaff;
      const corners = [[0, g.foot], [g.boom, g.foot + g.boomRise], [g.gaffLen, g.peak], [0, g.throat]];
      const sail = foreAftSail(mu, corners, sheet, lee, 0.07 * g.boom);
      sails.push(sail);
      spars.push({ a: sail.at(0, 0), b: sail.at(1.03, 0), wid: 0.34 });
      spars.push({ a: sail.at(0, 1), b: sail.at(1.05, 1), wid: 0.3 });
      if (m.gaffTop && set > 0.7) {
        sails.push(foreAftSail(mu, [[0, g.throat + 0.7], [g.gaffLen * 0.96, g.peak + 0.3], [0.2, m.top - 0.8], [0, m.top - 0.8]], sheet, lee, 0.03 * g.boom));
      }
    }
    for (const kind of ['lug', 'lateen']) {
      const spec = m[kind];
      if (!spec) continue;
      const throat = spec.throat ?? [spec.tack[0] + 0.5, spec.tack[1] + 1.1];
      const sail = foreAftSail(mu, [spec.tack, spec.clew, spec.peak, throat], sheet * (kind === 'lateen' ? 0.8 : 1), lee, 0.06 * (spec.clew[0] - spec.tack[0]));
      sails.push(sail);
      spars.push({ a: sail.at(-0.05, 1.0 - 0.04), b: sail.at(1.04, 1), wid: 0.3 });
      if (kind === 'lateen') spars[spars.length - 1] = { a: sail.at(0, -0.06), b: sail.at(1.03, 1), wid: 0.32 };
    }
  });

  for (const j of cls.jibs ?? []) {
    const m = cls.masts[j.mast];
    const tack = lerp3(stemTop, spritTip, j.tack);
    const head = [mastLines[j.mast](j.headH), 0, j.headH];
    const clew = [j.clewU, lee * (tack[0] - j.clewU) * Math.sin(sheet) * 0.42, j.clewH];
    sails.push(jibSail(tack, head, clew, lee, 0.05 * (tack[0] - j.clewU)));
    rigging.push([tack, [mastLines[j.mast](Math.min(m.top, j.headH + 1.5)), 0, Math.min(m.top, j.headH + 1.5)]]);
  }

  const tallest = cls.masts.reduce((best, m, i) => (m.top > cls.masts[best].top ? i : best), 0);
  const truck = [mastLines[tallest](cls.masts[tallest].top), 0, cls.masts[tallest].top];

  return { hull, spars, sails, rigging, st, truck, half, lantern: [st[0].uTop - 0.3, 0, st[0].rail + 1.5] };
}

function hullStations(h, n = 18) {
  const half = h.len / 2;
  const st = [];
  for (let i = 0; i <= n; i++) {
    const x = -1 + (2 * i) / n;
    const deck = deckHeight(h, x);
    st.push({
      x, u: x * half,
      uTop: x * half + (x > 0 ? h.rakeBow * x * x * x : h.rakeStern * x * x * x),
      hb: halfBeam(h, x), deck, rail: deck + h.bulwark,
    });
  }
  return st;
}

function halfBeam(h, x) {
  if (x >= 0) return (h.beam / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, x), h.bowFull)), 0.75);
  return (h.beam / 2) * (1 - (1 - h.transom) * Math.pow(Math.min(1, -x), 2.6));
}

function deckHeight(h, x) {
  let deck = h.free + (x > 0 ? h.sheerBow : h.sheerStern) * x * x;
  if (h.poop && x <= h.poop.from) deck += h.poop.rise;
  if (h.poop2 && x <= h.poop2.from) deck += h.poop2.rise;
  if (h.fore && x >= h.fore.from) deck += h.fore.rise;
  return deck;
}

// A square sail hung from its yard, braced to the wind and bellied to leeward.
function squareSail(mu, [h0, h1, w0, w1], brace, lee) {
  const yard = [-lee * Math.sin(brace), Math.cos(brace)];
  const push = [Math.cos(brace), lee * Math.sin(brace)];
  const depth = 0.17 * w0;
  const roach = 0.08 * (h1 - h0);
  const at = (p, q) => {
    const sgn = 2 * p - 1;
    const w = h0 + (h1 - h0) * q + roach * (1 - sgn * sgn) * (1 - q) * (1 - q);
    const wide = w0 + (w1 - w0) * q;
    const belly = depth * (1 - sgn * sgn) * (1 - q * q * q);
    return [mu(w) + yard[0] * sgn * wide + push[0] * belly, yard[1] * sgn * wide + push[1] * belly, w];
  };
  const sail = patch(at, 4, 3);
  sail.yardEnds = [at(-0.04, 1), at(1.04, 1)];
  return sail;
}

// A fore-and-aft sail (gaff, lug, lateen): four corners given as [metres abaft the mast, height].
function foreAftSail(mu, [tack, clew, peak, throat], sheet, lee, depth) {
  const cs = Math.cos(sheet);
  const sn = Math.sin(sheet);
  const at = (p, q) => {
    const a = lerp(lerp(tack[0], clew[0], p), lerp(throat[0], peak[0], p), q);
    const w = lerp(lerp(tack[1], clew[1], p), lerp(throat[1], peak[1], p), q);
    const pc = clamp(p, 0, 1);
    const qc = clamp(q, 0, 1);
    const bump = depth * 4 * pc * (1 - pc) * Math.sqrt(4 * qc * (1 - qc) + 0.04);
    return [mu(w) - a * cs + sn * bump, lee * (a * sn + cs * bump), w];
  };
  const sail = patch(at, 4, 4);
  sail.at = at;
  return sail;
}

// A headsail: tack on the bowsprit, head on the mast, clew sheeted to leeward.
function jibSail(tack, head, clew, lee, depth) {
  const at = (p, q) => {
    const low = lerp3(tack, clew, p);
    const pt = lerp3(low, head, q);
    pt[1] += lee * depth * 4 * p * (1 - p) * (1 - q);
    return pt;
  };
  return patch(at, 3, 3);
}

// A grid of points over a sail: its cells, its outline, and the seams between cloths.
function patch(at, nu, nv) {
  const grid = [];
  for (let j = 0; j <= nv; j++) {
    const row = [];
    for (let i = 0; i <= nu; i++) row.push(at(i / nu, j / nv));
    grid.push(row);
  }
  const quads = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) quads.push([grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]);
  const border = [
    ...grid[0],
    ...grid.slice(1).map((row) => row[nu]),
    ...grid[nv].slice(0, nu).reverse(),
    ...grid.slice(1, nv).reverse().map((row) => row[0]),
  ];
  const seams = [];
  for (let i = 1; i < nu; i++) seams.push(grid.map((row) => row[i]));
  return { quads, border, seams };
}

// Lit gunports, stern windows and the stern lantern on the side the camera sees, each with a
// trembling reflection; a pale line of foam where the hull meets the water.
function drawSideLights(ctx, camera, pose, model, ship, cls, env, pal) {
  const s = pose.scale;
  const P = (u, v, w) => pose.toScreen(u, v, w);
  const t = env.t ?? 0;
  const toCam = [camera.pos[0] - ship.x, camera.pos[1] - ship.y];
  const side = toCam[0] * pose.stb[0] + toCam[1] * pose.stb[1] > 0 ? 1 : -1;
  const sternOn = toCam[0] * pose.fwd[0] + toCam[1] * pose.fwd[1] < 0;
  const h = cls.hull;
  const half = model.half;

  const lantern = P(...model.lantern);
  if (pose.far) {
    ctx.fillStyle = pal.amber;
    ctx.fillRect(lantern.x - 0.8, lantern.y - 0.8, 1.6, 1.6);
    return;
  }

  // foam at the waterline on the near side
  ctx.strokeStyle = rgba(pal.ivory, 0.55);
  ctx.lineWidth = Math.max(0.8, 0.16 * s);
  ctx.beginPath();
  model.st.forEach((a, i) => {
    const p = P(a.u, side * a.hb, 0);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();

  // gunports
  const ports = [];
  for (const row of cls.gunRows) {
    for (let i = 0; i < cls.guns; i++) {
      const x = -0.62 + (1.12 * (i + 0.5)) / cls.guns;
      const u = x * half;
      const w = deckHeight(h, x) * row + 0.25;
      const v = side * halfBeam(h, x) * 1.01;
      ports.push({ quad: [P(u - 0.5, v, w - 0.36), P(u + 0.5, v, w - 0.36), P(u + 0.5, v, w + 0.36), P(u - 0.5, v, w + 0.36)], water: P(u, v, 0), mid: P(u, v, w) });
    }
  }
  ctx.fillStyle = pal.amber;
  for (const port of ports) fillPoly(ctx, port.quad);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const port of ports) glowDot(ctx, port.mid.x, port.mid.y, Math.max(3, 1.3 * s), pal.amber, 0.28);
  ctx.restore();
  ports.forEach((port, i) => reflectLight(ctx, port.water.x, port.water.y, s, t, i * 1.9, pal.amber, 0.6));

  // stern windows of the great cabin
  if (sternOn) {
    const a = model.st[0];
    const lo = a.rail * 0.46;
    const hi = a.rail * 0.72;
    const n = Math.max(2, Math.round(a.hb * 0.9));
    ctx.fillStyle = pal.amber;
    for (let i = 0; i < n; i++) {
      const v0 = -a.hb * 0.78 + (a.hb * 1.56 * i) / n + 0.12;
      const v1 = -a.hb * 0.78 + (a.hb * 1.56 * (i + 1)) / n - 0.12;
      const k = (w) => a.u + (a.uTop - a.u) * (w / a.rail) - 0.05;
      fillPoly(ctx, [P(k(lo), v0, lo), P(k(lo), v1, lo), P(k(hi), v1, hi), P(k(hi), v0, hi)]);
    }
    const mid = P(a.uTop, 0, (lo + hi) / 2);
    const water = P(a.u - 0.6, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowDot(ctx, mid.x, mid.y, Math.max(5, 3 * s), pal.amber, 0.3);
    ctx.restore();
    reflectLight(ctx, water.x, water.y, s * 1.6, t, 7.7, pal.amber, 0.7);
  }

  // stern lantern
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowDot(ctx, lantern.x, lantern.y, Math.max(7, 3.4 * s), pal.amber, 0.55);
  ctx.restore();
  ctx.fillStyle = pal.amber;
  ctx.beginPath();
  ctx.arc(lantern.x, lantern.y, Math.max(1.4, 0.42 * s), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.ivory;
  ctx.beginPath();
  ctx.arc(lantern.x, lantern.y, Math.max(0.7, 0.2 * s), 0, Math.PI * 2);
  ctx.fill();
}

function drawPennant(ctx, pose, model, ship, env, pal) {
  const from = (env.wind?.fromDeg ?? 0) * RAD;
  const down = [-Math.sin(from), -Math.cos(from)];
  const top = pose.toWorld(...model.truck);
  const len = Math.max(5, model.truck[2] * 0.2) * (pose.far ? 1.5 : 1);
  const t = env.t ?? 0;
  const upper = [];
  const lower = [];
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const wave = Math.sin(t * 7 - k * 6 + ship.x * 0.01) * 0.5 * k;
    const x = top[0] + down[0] * len * k;
    const y = top[1] + down[1] * len * k;
    const z = top[2] + 0.4 + wave - 0.9 * k * k;
    const wide = (pose.far ? 1.2 : 0.75) * (1 - 0.85 * k);
    upper.push(pose.projectWorld(x, y, z + wide / 2));
    lower.push(pose.projectWorld(x, y, z - wide / 2));
  }
  ctx.fillStyle = ship.hostile ? pal.vermilion : ship.faction === 'merchant' ? pal.ivory : pal.amber;
  fillPoly(ctx, [...upper, ...lower.reverse()]);
}

// --- small drawing helpers ---

function fillPoly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
}

function strokeLine(ctx, pts, closed = false) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  if (closed) ctx.closePath();
  ctx.stroke();
}

// Stroke only the edges of an outline that face the moon.
function strokeRim(ctx, pts, moon, color, width, strength) {
  const c = centroid(pts);
  ctx.lineWidth = width;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    let n = unit(-(b.y - a.y), b.x - a.x);
    if (n.x * (mx - c.x) + n.y * (my - c.y) < 0) n = { x: -n.x, y: -n.y };
    const toMoon = unit(moon.x - mx, moon.y - my);
    const facing = n.x * toMoon.x + n.y * toMoon.y;
    if (facing < 0.15) continue;
    ctx.strokeStyle = rgba(color, strength * Math.min(1, (facing - 0.15) / 0.5));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function glowDot(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

// A light's reflection: short strokes stepping toward the viewer, trembling with the swell.
export function reflectLight(ctx, x, y, s, t, seed, color, alpha) {
  const k = Math.max(0.6, s / 4.6);
  for (let i = 0; i < 5; i++) {
    const wob = Math.sin(t * 5 + i * 1.7 + seed) * 1.4 * k;
    const yy = y + (1.6 + i * 2.5) * k;
    const half = (2.6 - i * 0.35) * k;
    ctx.strokeStyle = rgba(color, alpha * (1 - i / 5.5));
    ctx.lineWidth = Math.max(0.8, 1.1 * k);
    ctx.beginPath();
    ctx.moveTo(x - half + wob, yy);
    ctx.lineTo(x + half + wob, yy);
    ctx.stroke();
  }
}

function addSameWinding(path, pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.y - b.x * a.y;
  }
  const ring = area < 0 ? pts.slice().reverse() : pts;
  path.moveTo(ring[0].x, ring[0].y);
  for (let i = 1; i < ring.length; i++) path.lineTo(ring[i].x, ring[i].y);
  path.closePath();
}

function centroid(pts) {
  let x = 0;
  let y = 0;
  for (const p of pts) { x += p.x; y += p.y; }
  return { x: x / pts.length, y: y / pts.length };
}

function unit(x, y) {
  const d = Math.hypot(x, y) || 1;
  return { x: x / d, y: y / d };
}

function lerp(a, b, t) { return a + (b - a) * t; }
function lerp3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function norm180(deg) { return ((((deg + 180) % 360) + 360) % 360) - 180; }
