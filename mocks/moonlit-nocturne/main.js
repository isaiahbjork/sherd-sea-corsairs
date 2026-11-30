// main.js — sets up the canvas and draws frames of the scene: sky, sea, chart marks, ships, gunnery, panels.

import { scene } from './scene.js';
import { theme } from './theme.js';
import { makeCamera } from './camera.js';
import { drawSky, drawSea, drawChartMarks, drawLand, drawWake, moonOnScreen } from './sea.js';
import { drawShip } from './ships.js';
import { drawFiringSector, drawShotArcs, drawMuzzleFire, drawSplash, drawHits, impactLights, sectorTagAnchor } from './gunnery.js';
import { drawPanels } from './panels.js';

// One complete frame, back to front, from nothing but the scene object.
export function drawFrame(ctx, frame) {
  const camera = makeCamera(frame.camera, theme.layout);
  const moon = moonOnScreen(camera, frame);
  const env = { t: frame.t, wind: frame.wind, swell: frame.swell, moon };
  const marks = { ships: {}, moon, camera, lands: [] };

  drawSky(ctx, camera, frame, theme);
  drawSea(ctx, camera, frame, theme);
  drawLand(ctx, camera, frame, theme);
  drawChartMarks(ctx, camera, frame, theme);
  drawFiringSector(ctx, camera, frame, theme);
  for (const ship of frame.ships) drawWake(ctx, camera, ship, theme, frame.t);

  // everything standing on the water, farthest first
  const things = [];
  for (const ship of frame.ships) {
    const depth = camera.project(ship.x, ship.y, 0).depth;
    const lights = ship.struck ? impactLights(frame, ship) : undefined;
    things.push({ depth, draw: () => { marks.ships[ship.id] = drawShip(ctx, camera, ship, theme, { ...env, lights }); } });
    if (ship.struck) things.push({ depth: depth - 4, draw: () => drawHits(ctx, camera, frame, ship, theme) });
  }
  for (const splash of frame.splashes) {
    things.push({ depth: camera.project(splash.x, splash.y, 0).depth, draw: () => drawSplash(ctx, camera, splash, theme) });
  }
  if (frame.shots.length) {
    const mid = frame.shots[0];
    const far = camera.project(mid.toX, mid.toY, 0).depth;
    const near = camera.project(mid.fromX, mid.fromY, 0).depth;
    things.push({ depth: (near + far) / 2, draw: () => drawShotArcs(ctx, camera, frame, theme) });
    things.push({ depth: near + 1.5, draw: () => drawMuzzleFire(ctx, camera, frame, theme) });
  }
  things.sort((a, b) => b.depth - a.depth);
  for (const thing of things) thing.draw();

  for (const land of frame.land) {
    if (land.kind !== 'port') continue;
    const { bearingDeg } = camera.rangeAndBearing(land.x, land.y);
    const p = camera.skyPoint(bearingDeg, 0);
    if (p.visible) marks.lands.push({ label: `${land.name.charAt(0)}${land.name.slice(1).toLowerCase()} light`, x: p.x + 4, y: camera.horizonY + 13 });
  }
  marks.sectorTag = sectorTagAnchor(camera, frame);
  drawPanels(ctx, frame, theme, marks);
}

// Fit the 768x480 design space to the window and size the backing store by devicePixelRatio.
function fitCanvas(canvas) {
  const { w, h } = theme.layout;
  const fit = Math.min(window.innerWidth / w, window.innerHeight / h);
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${Math.round(w * fit)}px`;
  canvas.style.height = `${Math.round(h * fit)}px`;
  canvas.width = Math.round(w * fit * dpr);
  canvas.height = Math.round(h * fit * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  return ctx;
}

async function start() {
  const canvas = document.getElementById('sea');
  const still = new URLSearchParams(location.search).get('still') === '1';
  await Promise.all([
    document.fonts.load('13px "IM Fell English SC"'),
    document.fonts.load('400 11px "Libre Caslon Text"'),
    document.fonts.load('700 11px "Libre Caslon Text"'),
    document.fonts.load('italic 400 11px "Libre Caslon Text"'),
  ]);
  let ctx = fitCanvas(canvas);
  window.addEventListener('resize', () => { ctx = fitCanvas(canvas); if (still) drawFrame(ctx, scene); });

  drawFrame(ctx, scene);
  window.__shotReady = true;
  if (still) return;

  // Gentle life: swell, flags and smoke move with t; the moment itself holds.
  const began = performance.now();
  const tick = (now) => {
    drawFrame(ctx, { ...scene, t: scene.t + (now - began) / 1000 });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

start();
