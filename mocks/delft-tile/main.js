// Tegelzee: draws one frame of the game from the scene object, then animates it gently.
// `?still=1` draws exactly one frame at `scene.t` and stops.

import { scene } from './scene.js';
import { theme } from './theme.js';
import { createCamera } from './camera.js';
import { drawSky, drawSea, drawLand, drawWake } from './sea.js';
import { drawShip, drawShipReflection, SHIP_CLASSES } from './ships.js';
import { drawFiringSector, drawShotsInFlight, drawMuzzleSmoke, drawImpacts } from './gunnery.js';
import { drawPanels } from './panels.js';

/** Paint one complete frame of `frame` (a scene object) into the canvas. */
export function drawFrame(ctx, frame) {
  const camera = createCamera(frame.camera, theme.view);
  const env = { windFromDeg: frame.wind.fromDeg, t: frame.t, shipScale: frame.shipScale, swell: frame.swell };

  drawSky(ctx, camera, frame, theme);
  drawSea(ctx, camera, frame, theme);
  drawLand(ctx, camera, frame, theme);
  drawFiringSector(ctx, camera, frame, theme);

  const farToNear = frame.ships
    .map((ship) => ({ ship, depth: camera.depthOf(ship.x, ship.y) }))
    .sort((a, b) => b.depth - a.depth);
  for (const { ship } of farToNear) {
    drawWake(ctx, camera, ship, theme, { ...env, hullLenM: SHIP_CLASSES[ship.cls].len });
    drawShipReflection(ctx, camera, ship, theme, env);
    const firesAway = ship.firing && firingSideIsFar(camera, ship);
    if (firesAway) drawMuzzleSmoke(ctx, camera, frame, theme);       // smoke beyond her hull goes down first
    drawShip(ctx, camera, ship, theme, env);
    if (ship.firing && !firesAway) drawMuzzleSmoke(ctx, camera, frame, theme);
  }
  drawImpacts(ctx, camera, frame, theme);
  drawShotsInFlight(ctx, camera, frame, theme);
  drawPanels(ctx, camera, frame, theme, env);
}

/** True when the firing battery points away from the eye, so its smoke rises behind the ship. */
function firingSideIsFar(camera, ship) {
  const beam = ((ship.headingDeg + (ship.firing.side === 'starboard' ? 90 : -90)) * Math.PI) / 180;
  return Math.sin(beam) * camera.forward.x + Math.cos(beam) * camera.forward.y > 0;
}

/** Size the canvas: 768 x 480 design pixels scaled to the window, sharp at the device's pixel ratio. */
function fitCanvas(canvas) {
  const { w, h } = theme.view;
  const fit = Math.min(window.innerWidth / w, window.innerHeight / h);
  const ratio = window.devicePixelRatio || 1;
  canvas.style.width = `${w * fit}px`;
  canvas.style.height = `${h * fit}px`;
  canvas.width = Math.round(w * fit * ratio);
  canvas.height = Math.round(h * fit * ratio);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  return ctx;
}

async function start() {
  const canvas = document.getElementById('sea');
  let ctx = fitCanvas(canvas);
  await Promise.all([
    document.fonts.load('400 14px "IM Fell English"'),
    document.fonts.load('italic 400 14px "IM Fell English"'),
    document.fonts.load('700 12px "Alegreya"'),
  ]);
  await document.fonts.ready;

  const still = new URLSearchParams(location.search).get('still') === '1';
  const began = performance.now();
  const tick = (now) => {
    const frame = still ? scene : { ...scene, t: scene.t + (now - began) / 1000 };
    ctx.save();
    drawFrame(ctx, frame);
    ctx.restore();
    window.__shotReady = true;
    if (!still) requestAnimationFrame(tick);
  };
  window.addEventListener('resize', () => { ctx = fitCanvas(canvas); if (still) tick(began); });
  tick(began);
}

start();
