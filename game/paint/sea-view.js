// The view from the quarterdeck: turns the simulation's lookout scene into the black-figure painting
// (sea, cannon arc, cat's-paws, wakes, ships far to near, shot and smoke, tags, panels).

import { theme, thin, textFont } from './palette.js';
import { createCamera } from './lookout-camera.js';
import { drawSea, drawWake } from './sea-painting.js';
import { drawShip } from './ship-silhouettes.js';
import { drawFiringSector, drawShotAndSmoke } from './gunnery-drawing.js';
import { drawPanels, drawTags } from './helm-panels.js';

const RAD = Math.PI / 180;

/** Paints one frame of the sea view and returns its clickable regions (crew stations, shot kinds). */
export function drawSeaView(ctx, scene) {
  const view = paintedScene(scene);
  const camera = createCamera(view.camera, theme.frame);
  ctx.fillStyle = theme.color.clay;
  ctx.fillRect(0, 0, theme.frame.w, theme.frame.h);
  drawSea(ctx, camera, view, theme);
  drawCatsPaws(ctx, camera, view);
  if (view.aim) drawFiringSector(ctx, camera, view, theme);
  const farToNear = view.ships.slice().sort((a, b) => camera.distanceTo(b.x, b.y) - camera.distanceTo(a.x, a.y));
  for (const ship of farToNear) if (!ship.sinking) drawWake(ctx, camera, ship, theme, view.t);
  for (const ship of farToNear) drawShip(ctx, camera, ship, theme, { wind: view.wind, t: view.t, swell: view.swell });
  drawShotAndSmoke(ctx, camera, view, theme);
  drawCrates(ctx, camera, view);
  drawDamagePopups(ctx, camera, view);
  drawTags(ctx, camera, view, theme);
  const regions = drawPanels(ctx, view, theme);
  if (scene.paused || scene.help) drawPausePlate(ctx, scene);
  return regions;
}

/** The point of the sea under a point of the 768x480 frame (where the mouse lays the guns), or null. */
export function seaPointAt(scene, x, y) {
  const camera = createCamera(paintedScene(scene).camera, theme.frame);
  const p = camera.seaAt(x, y);
  return p ? { x: p.x, y: p.y } : null;
}

/** The lookout scene dressed for the painter: its camera, sun, chart marks, dolphins and the sail on the horizon. */
function paintedScene(scene) {
  const me = scene.ships.find((s) => s.id === scene.playerId);
  const target = scene.hud.target && scene.ships.find((s) => s.name === scene.hud.target.name);
  const lead = target && target.rangeM < 650 ? 0.27 : 0;
  const focusX = me.x + (target ? (target.x - me.x) * lead : 0);
  const focusY = me.y + (target ? (target.y - me.y) * lead : 0);
  const ships = scene.ships.map((s) => {
    const sinking = s.sinking ? Math.min(1, s.sinking / 6) : 0;
    return { ...s, name: s.name.toUpperCase(), heelDeg: s.heelDeg + sinking * 30 * Math.sign(s.heelDeg || 1), sinkM: sinking * 9, sinkTrim: sinking * 0.12 };
  });
  const sighted = ships.filter((s) => s.id !== scene.playerId && !s.sinking && s.faction !== 'merchant' && s.rangeM > 700 && s.name !== scene.hud.target?.name?.toUpperCase())
    .sort((a, b) => a.rangeM - b.rangeM)[0];
  const grid = 1600;
  const roseX = Math.round((me.x + 300) / grid) * grid - 300, roseY = Math.round((me.y - 260) / grid) * grid + 260;
  const course = scene.course;
  return {
    ...scene,
    ships,
    camera: { focusX, focusY, lookDeg: scene.camera.lookDeg, heightM: 132, backM: 280, fovDeg: 52, horizonM: 2300, horizonFrac: 0.245, shipScale: 3.5 },
    sky: { sunBearingDeg: 30, sunAltDeg: 6.2, birds: [{ bearingDeg: 48, altDeg: 5.6, span: 6 }, { bearingDeg: 50.5, altDeg: 4.4, span: 4.5 }, { bearingDeg: 45.5, altDeg: 3.9, span: 4 }] },
    land: scene.land.map((l) => ({ ...l, name: (l.name || '').toUpperCase() })),
    chartMarks: {
      originLatDeg: 36.5, originLonDeg: 24.2, minuteM: 100, graticuleMin: 2,
      rose: { x: roseX, y: roseY, radiusM: 46 },
      course: course ? { toX: course.x, toY: course.y, label: `COURSE ${String(Math.round(course.bearingDeg) % 360).padStart(3, '0')}° FOR ${course.name.toUpperCase()} · ${(course.rangeM / 1852).toFixed(1)} nm` } : null,
    },
    dolphins: me.speedKn > 3 ? [0.2, 0.55].map((phase, i) => {
      const f = me.headingDeg * RAD;
      const ahead = 70 + i * 22, aside = -60 - i * 20;
      return { x: me.x + Math.sin(f) * ahead + Math.cos(f) * aside, y: me.y + Math.cos(f) * ahead - Math.sin(f) * aside, headingDeg: me.headingDeg, phase };
    }) : [],
    hud: { ...scene.hud, target: scene.hud.target ? { ...scene.hud.target, name: scene.hud.target.name.toUpperCase() } : null, sighting: sighted ? { shipId: sighted.id, rangeNm: (sighted.rangeM / 1852).toFixed(1) } : null },
  };
}

/**
 * Cat's-paws: the gust patches drifting down the wind, painted as darker ruffled water in thinned glaze
 * so a captain can see where the stronger wind is and steer into it. The nearest one is named.
 */
function drawCatsPaws(ctx, camera, view) {
  const gusts = view.wind.gusts || [];
  const down = (view.wind.fromDeg + 180) * RAD;
  let named = false;
  const near = gusts.slice().sort((a, b) => camera.distanceTo(a.x, a.y) - camera.distanceTo(b.x, b.y));
  for (const gust of near) {
    const centre = camera.project(gust.x, gust.y, 0);
    if (!centre || centre.along > camera.horizonM * 0.8 || gust.strength < 0.04) continue;
    ctx.strokeStyle = thin(theme.color.glaze, Math.min(0.55, 0.2 + gust.strength));
    ctx.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const a = (i * 137.5) * RAD, r = gust.radiusM * Math.sqrt((i + 0.5) / 34);
      const x = gust.x + Math.sin(a) * r, y = gust.y + Math.cos(a) * r;
      const p = camera.project(x, y, 0);
      const q = camera.project(x + Math.sin(down) * 14 + Math.cos(down) * 4, y + Math.cos(down) * 14 - Math.sin(down) * 4, 0);
      if (!p || !q) continue;
      ctx.lineWidth = Math.max(0.7, p.scale * 4.5);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    if (!named && centre.x > 200 && centre.x < 560 && centre.y > camera.horizonY + 30 && centre.y < 420) {
      named = true;
      ctx.font = textFont(10, 700);
      const text = `CAT'S-PAW · gust +${Math.round(gust.strength * 100)}% wind`;
      const w = ctx.measureText(text).width + 10;
      ctx.fillStyle = theme.color.glaze;
      ctx.fillRect(centre.x - w / 2, centre.y - 7, w, 14);
      ctx.fillStyle = theme.color.white;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, centre.x, centre.y + 0.5);
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
    }
  }
}

/** What each ball did, rising off the hull it struck: purple-red for hits we land, glaze for hits we take. */
function drawDamagePopups(ctx, camera, view) {
  const C = theme.color;
  (view.popups || []).forEach((popup, i) => {
    const p = camera.project(popup.x, popup.y, 4 + popup.age * 8);
    if (!p) return;
    const fade = Math.min(1, 2.6 - popup.age * 1.2);
    ctx.globalAlpha = Math.max(0, fade);
    ctx.font = textFont(12, 700);
    const w = ctx.measureText(popup.text).width + 10;
    const x = p.x - w / 2 + ((i % 3) - 1) * 18, y = p.y - 8 - (i % 2) * 15;
    ctx.fillStyle = popup.ours ? C.purple : C.glaze;
    ctx.fillRect(x, y, w, 15);
    ctx.strokeStyle = C.white; ctx.lineWidth = 0.8; ctx.strokeRect(x + 1.5, y + 1.5, w - 3, 12);
    ctx.fillStyle = C.white;
    ctx.textAlign = 'left';
    ctx.fillText(popup.text, x + 5, y + 11.5);
    ctx.globalAlpha = 1;
  });
}

/** Plunder floating where a ship went down: white-banded casks to sail through and pick up. */
function drawCrates(ctx, camera, view) {
  for (const crate of view.crates || []) {
    const p = camera.project(crate.x, crate.y, 0);
    if (!p || p.along > camera.horizonM * 0.7) continue;
    const s = Math.max(2, p.scale * 9);
    ctx.fillStyle = theme.color.glaze;
    ctx.fillRect(p.x - s, p.y - s * 0.7, s * 2, s * 1.2);
    ctx.fillStyle = theme.color.white;
    ctx.fillRect(p.x - s * 0.15, p.y - s * 0.7, s * 0.3, s * 1.2);
  }
}

function drawPausePlate(ctx, scene) {
  const C = theme.color;
  ctx.fillStyle = thin(C.glaze, 0.82);
  ctx.fillRect(184, 150, 400, scene.help ? 190 : 70);
  ctx.strokeStyle = C.clay;
  ctx.strokeRect(188.5, 154.5, 391, (scene.help ? 190 : 70) - 9);
  ctx.textAlign = 'center';
  ctx.fillStyle = C.white;
  ctx.font = textFont(18, 700);
  ctx.fillText(scene.help ? 'ORDERS' : 'PAUSED', 384, 182);
  ctx.font = textFont(11, 600);
  ctx.fillStyle = C.clay;
  const lines = scene.help ? [
    'A / D  helm to port / starboard     W / S  more / less canvas',
    'Q / E  fire port / starboard battery     Space or click  fire where the mouse lays',
    '1 2 3  send hands to sails / guns / repair     R  change shot',
    'J  jettison the heaviest cargo     M  sea chart     Enter  go ashore',
    ', .  look round     P  pause     N  mute     H  close this',
  ] : ['P to carry on'];
  lines.forEach((l, i) => ctx.fillText(l, 384, 204 + i * 18));
  ctx.textAlign = 'left';
}
