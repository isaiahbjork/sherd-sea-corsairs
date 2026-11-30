// Sets up the canvas and draws frames from the scene object: sea, cannon arc, wakes, ships far to
// near, shot and smoke, tags, panels. With ?still=1 it draws exactly one frame at scene.t and stops.

import { scene } from './scene.js';
import { theme } from './theme.js';
import { createCamera } from './camera.js';
import { drawSea, drawWake } from './sea.js';
import { drawShip } from './ships.js';
import { drawFiringSector, drawShotAndSmoke } from './gunnery.js';
import { drawPanels, drawTags } from './panels.js';

const canvas = document.getElementById('sea');
const ctx = canvas.getContext('2d');
let pixelsPerUnit = 1;

// One complete frame of the game from one scene object.
function drawFrame(now) {
  const camera = createCamera(now.camera, theme.frame);
  const air = { wind: now.wind, t: now.t };
  ctx.setTransform(pixelsPerUnit, 0, 0, pixelsPerUnit, 0, 0);
  ctx.clearRect(0, 0, theme.frame.w, theme.frame.h);

  drawSea(ctx, camera, now, theme);
  drawFiringSector(ctx, camera, now, theme);
  const farToNear = now.ships.slice().sort((a, b) => camera.distanceTo(b.x, b.y) - camera.distanceTo(a.x, a.y));
  for (const ship of farToNear) drawWake(ctx, camera, ship, theme, now.t);
  for (const ship of farToNear) drawShip(ctx, camera, ship, theme, air);
  drawShotAndSmoke(ctx, camera, now, theme);
  drawTags(ctx, camera, now, theme);
  drawPanels(ctx, now, theme);
}

function fitCanvas() {
  const { w, h } = theme.frame;
  const fit = Math.min(window.innerWidth / w, window.innerHeight / h);
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${w * fit}px`;
  canvas.style.height = `${h * fit}px`;
  canvas.width = Math.round(w * fit * dpr);
  canvas.height = Math.round(h * fit * dpr);
  pixelsPerUnit = canvas.width / w;
}

async function start() {
  const faces = ["800 12px Cinzel", "900 15px Cinzel", "700 10px Cinzel", "600 11px 'Source Sans 3'", "700 11px 'Source Sans 3'"];
  try { await Promise.all(faces.map((f) => document.fonts.load(f))); } catch (e) { /* draw with fallbacks */ }
  fitCanvas();
  const still = new URLSearchParams(window.location.search).has('still');
  drawFrame(scene);
  window.__shotReady = true;
  if (still) return;

  window.addEventListener('resize', () => { fitCanvas(); });
  const began = performance.now();
  const tick = (ms) => {
    drawFrame({ ...scene, t: scene.t + (ms - began) / 1000 });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

start();
