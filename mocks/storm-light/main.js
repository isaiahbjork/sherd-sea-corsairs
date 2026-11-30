// Sets up the canvas and draws frames of the scene: sea, gunnery, ships in depth order, tags, panels.
// With ?still=1 it draws exactly one frame at scene.t and stops; otherwise it animates gently.

import { scene } from './scene.js';
import { theme } from './theme.js';
import { makeCamera, compassVector } from './camera.js';
import { drawSea, drawWake } from './sea.js';
import { drawShip, SHIP_CLASSES } from './ships.js';
import { drawFiringSector, drawShots, drawFallOfShot, drawSmoke, drawSplash } from './gunnery.js';
import { drawPanels, drawTags } from './panels.js';

const VIEW = { w: 768, h: 480 };

// One complete frame, back to front, from nothing but the scene object.
export function drawFrame(ctx, frame) {
  const camera = makeCamera(frame.camera, VIEW);
  const weather = { wind: frame.wind, t: frame.t, shipScale: frame.shipScale, horizonContactM: frame.horizonContactM, contactMinPx: frame.contactMinPx };
  const where = { ships: {}, sector: null };

  drawSea(ctx, camera, frame, theme);
  where.sector = drawFiringSector(ctx, camera, frame, theme);
  for (const ship of frame.ships) drawWake(ctx, camera, ship, frame, theme);

  // ships, smoke and splashes share one depth order, far to near
  const depthOf = (x, y) => camera.project(x, y, 0)?.depth ?? -1;
  const things = [
    ...frame.ships.map((ship) => ({ depth: depthOf(ship.x, ship.y), draw: () => { where.ships[ship.id] = drawShip(ctx, camera, ship, theme, weather); } })),
    ...frame.smoke.map((puff) => ({ depth: depthBesideShip(camera, frame, puff.x, puff.y), draw: () => drawSmoke(ctx, camera, puff, frame, theme) })),
    ...frame.splashes.map((splash) => ({ depth: depthBesideShip(camera, frame, splash.x, splash.y), draw: () => drawSplash(ctx, camera, splash, frame, theme) })),
  ];
  things.sort((a, b) => b.depth - a.depth);
  for (const thing of things) if (thing.depth > 0) thing.draw();

  drawFallOfShot(ctx, camera, frame, theme);
  drawShots(ctx, camera, frame, theme);
  drawTags(ctx, camera, frame, theme, where);
  drawPanels(ctx, frame, theme);
}

// Smoke and spray hang beside a hull: sort them just behind the ship when they are on her far side,
// just in front when they are on the side the eye can see.
function depthBesideShip(camera, frame, x, y) {
  const own = camera.project(x, y, 0)?.depth ?? -1;
  for (const ship of frame.ships) {
    const reach = SHIP_CLASSES[ship.cls].len * (frame.shipScale ?? 1) * 0.7;
    if (Math.hypot(x - ship.x, y - ship.y) > reach) continue;
    const beam = compassVector(ship.headingDeg + 90);
    const side = (x - ship.x) * beam[0] + (y - ship.y) * beam[1];
    const eyeSide = (camera.eye[0] - ship.x) * beam[0] + (camera.eye[1] - ship.y) * beam[1];
    const shipDepth = camera.project(ship.x, ship.y, 0)?.depth ?? own;
    return shipDepth + (side * eyeSide < 0 ? 0.5 : -0.5);
  }
  return own;
}

function fitCanvas(canvas) {
  const fit = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  const ratio = window.devicePixelRatio || 1;
  canvas.style.width = `${VIEW.w * fit}px`;
  canvas.style.height = `${VIEW.h * fit}px`;
  canvas.width = Math.round(VIEW.w * fit * ratio);
  canvas.height = Math.round(VIEW.h * fit * ratio);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width / VIEW.w, 0, 0, canvas.height / VIEW.h, 0, 0);
  return ctx;
}

async function start() {
  const canvas = document.getElementById('sea');
  let ctx = fitCanvas(canvas);
  await Promise.all([
    document.fonts.load(`400 14px ${theme.font.display}`),
    document.fonts.load(`400 10px ${theme.font.text}`),
    document.fonts.load(`700 10px ${theme.font.text}`),
  ]);
  const still = new URLSearchParams(location.search).get('still') === '1';
  window.addEventListener('resize', () => { ctx = fitCanvas(canvas); if (still) drawFrame(ctx, scene); });
  if (still) {
    drawFrame(ctx, scene);
    window.__shotReady = true;
    return;
  }
  const began = performance.now();
  const tick = (now) => {
    drawFrame(ctx, { ...scene, t: scene.t + (now - began) / 1000 });
    window.__shotReady = true;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

start();
