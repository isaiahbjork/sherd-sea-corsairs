// The pirate game itself: it reads the helm (keyboard and mouse), runs the voyage at a steady tick, swings
// the lookout's view, and shows the sea, the chart, the harbour and the voyage's end in turn.

import { beginVoyage, lookoutScene, playerShip, sailVoyage, voyageAtMoment } from './sim/voyage.js';
import { bearingDifference, compass } from './sim/wind-and-sailing.js';
import { SHOT_ORDER } from './sim/cannon-broadsides.js';
import { bearingAndRange, portInHail } from './sim/sea-chart.js';
import { buyCargo, buyRumour, buyShip, harbourLedger, hireCrew, refitShip, sellCargo } from './sim/port-trade.js';
import { drawSeaView, seaPointAt } from './paint/sea-view.js';
import { drawChartScreen, drawHarbourScreen, drawTitleScreen, drawVoyageEnd } from './paint/screens.js';
import { soundBell, soundBroadside, soundCoins, soundHullStruck, soundSailsFlap, soundSplash, soundWindAndWater, toggleMute, wakeSound } from './sound.js';

/** Starts the game on a canvas and keeps it running until the page closes. */
function playPirateGame(canvas) {
  const ctx = canvas.getContext('2d');
  const query = new URLSearchParams(window.location.search);
  const play = {
    screen: 'title', game: null, port: null, harbourTab: 'market', regions: [], paused: false, help: false,
    look: { lookDeg: 0, manualDeg: 0 }, keys: new Set(), taps: [], pointer: { x: 384, y: 240, movedAt: -99, down: false },
    frame: { width: 768, height: 480, scale: 1, left: 0, top: 0, dpr: 1 }, clock: 0, still: query.has('shot') || query.has('still'),
  };

  fitCanvas(canvas, play.frame);
  window.addEventListener('resize', () => fitCanvas(canvas, play.frame));
  listenToHelm(canvas, play);

  if (query.has('shot')) openMoment(play, query.get('shot'));

  let last = performance.now();
  let owed = 0;
  let drawn = false;
  const TICK = 1 / 60;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!play.still) {
      owed += elapsed;
      while (owed >= TICK) { tick(play, TICK); owed -= TICK; }
      play.clock += elapsed;
    }
    if (!play.still || !drawn) {
      drawScreen(ctx, play);
      drawn = true;
      if (play.still) window.__shotReady = true;
    }
    requestAnimationFrame(frame);
  }
  const faces = ['800 12px Cinzel', '900 15px Cinzel', "600 11px 'Source Sans 3'", "700 11px 'Source Sans 3'"];
  Promise.all(faces.map((face) => document.fonts.load(face))).catch(() => null).then(() => requestAnimationFrame(frame));
}

/** One sixtieth of a second of play: orders from the helm, the voyage forward, the lookout's view, the sounds. */
function tick(play, dt) {
  const taps = play.taps.splice(0);
  if (play.screen === 'title') {
    if (taps.includes('confirm')) setSail(play, beginVoyage(1 + Math.floor(Math.random() * 9999)));
    if (taps.includes('practice')) openMoment(play, 'broadside', true);
    return;
  }
  if (play.screen === 'end') {
    if (taps.includes('confirm')) play.screen = 'title';
    return;
  }
  const game = play.game;
  const player = playerShip(game);
  if (taps.includes('mute')) toggleMute();
  if (play.screen === 'chart') {
    if (taps.includes('chart') || taps.includes('back') || taps.includes('confirm')) play.screen = 'sea';
    for (const tap of taps) if (tap.region && tap.region.port) { game.chart.course = tap.region.port; soundBell(1); }
    return;
  }
  if (play.screen === 'harbour') {
    for (const tap of taps) if (tap.region) dealInHarbour(play, tap.region);
    if (taps.includes('back') || taps.includes('confirm')) { play.screen = 'sea'; player.sailSet = 0.67; }
    return;
  }

  // At sea.
  if (taps.includes('help')) play.help = !play.help;
  if (taps.includes('pause') || taps.includes('back')) play.paused = !play.paused;
  if (taps.includes('chart')) { play.screen = 'chart'; return; }
  const hail = portInHail(game.chart, player);
  if (taps.includes('confirm') && hail && player.speedKn < 6) { play.port = hail; play.screen = 'harbour'; player.speedKn = 0; player.sailSet = 0; soundBell(2); return; }
  if (play.paused || play.help) return;

  const keys = play.keys;
  const orders = {
    helm: (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
    canvas: taps.includes('more-canvas') ? 1 : taps.includes('less-canvas') ? -1 : 0,
    crewTo: taps.includes('crew-sails') ? 'sails' : taps.includes('crew-guns') ? 'guns' : taps.includes('crew-repair') ? 'repair' : null,
    shot: taps.includes('next-shot') ? SHOT_ORDER[(SHOT_ORDER.indexOf(player.shot) + 1) % SHOT_ORDER.length] : null,
    jettison: taps.includes('jettison'),
    aimAt: null, fire: null,
  };
  for (const tap of taps) {
    if (tap.region && tap.region.crewTo) orders.crewTo = tap.region.crewTo;
    if (tap.region && tap.region.shot) orders.shot = tap.region.shot;
  }
  // The mouse lays the guns while it is moving over the sea; left to rest, the gun captains pick their own mark.
  const scene = play.scene;
  const mouseLays = scene && play.clock - play.pointer.movedAt < 4 && !regionAt(play, play.pointer.x, play.pointer.y);
  if (mouseLays) orders.aimAt = seaPointAt(scene, play.pointer.x, play.pointer.y);
  if (taps.includes('fire-port')) { orders.fire = 'port'; orders.aimAt = null; }
  else if (taps.includes('fire-starboard')) { orders.fire = 'starboard'; orders.aimAt = null; }
  else if (taps.includes('fire-aimed') || (taps.some((t) => t.click) && mouseLays)) orders.fire = 'aimed';

  sailVoyage(game, orders, dt);
  swingLookout(play, game, dt);
  soundTheEvents(game, player);
  if (game.over) play.screen = 'end';
}

/**
 * The lookout's view follows the ship's head, swings part-way toward an enemy in range so both the course
 * and the fight stay in frame, and eases there, so the horizon never lurches and the helm stays the player's.
 */
function swingLookout(play, game, dt) {
  const player = playerShip(game);
  if (play.keys.has('look-left')) play.look.manualDeg -= 70 * dt;
  if (play.keys.has('look-right')) play.look.manualDeg += 70 * dt;
  const wanted = fightingLook(game) + play.look.manualDeg;
  play.look.lookDeg = compass(play.look.lookDeg + bearingDifference(wanted, play.look.lookDeg) * Math.min(1, 1.5 * dt));
}

/**
 * Where the lookout faces: along her head, or in a fight a quarter-turn off the enemy's bearing, so her
 * own ship stands in the foreground and the enemy lies off her beam across the cannon arc.
 */
function fightingLook(game) {
  const player = playerShip(game);
  const foe = game.target;
  if (!foe) return player.headingDeg;
  const to = bearingAndRange(player, foe);
  if (to.rangeM > 650) return player.headingDeg;
  const left = to.bearingDeg - 75;
  const right = to.bearingDeg + 75;
  return Math.abs(bearingDifference(left, player.headingDeg)) <= Math.abs(bearingDifference(right, player.headingDeg)) ? left : right;
}

/** Plays what just happened on the water. */
function soundTheEvents(game, player) {
  for (const event of game.events) {
    const near = event.x === undefined ? 1 : Math.max(0.15, 1 - Math.hypot(event.x - player.x, event.y - player.y) / 900);
    if (event.kind === 'broadside') soundBroadside(event.guns, event.shipId === player.id ? 1 : 0.5);
    if (event.kind === 'hit') soundHullStruck(near);
    if (event.kind === 'splash' && Math.random() < 0.5) soundSplash(near);
    if (event.kind === 'contract' || event.kind === 'struck-colours') soundBell(1);
  }
  if (player.sailing && player.sailing.inIrons && Math.random() < 0.02) soundSailsFlap();
  soundWindAndWater(game.wind.knots, player.speedKn);
}

/** A bargain struck on the harbour screen: buy, sell, refit, a new ship, hands, a rumour. */
function dealInHarbour(play, region) {
  const game = play.game;
  const port = play.port;
  let done = false;
  if (region.tab) { play.harbourTab = region.tab; return; }
  if (region.buy) done = buyCargo(game, port, region.buy, region.tons ?? 1) > 0;
  if (region.sell) done = sellCargo(game, port, region.sell, region.tons ?? 1) > 0;
  if (region.refit) done = refitShip(game);
  if (region.ship) done = buyShip(game, port, region.ship);
  if (region.hire) done = hireCrew(game, port, region.hire) > 0;
  if (region.rumour) done = Boolean(buyRumour(game, port));
  if (region.leave) { play.screen = 'sea'; playerShip(game).sailSet = 0.67; return; }
  if (done) soundCoins();
}

/** Puts to sea on a voyage. */
function setSail(play, game) {
  play.game = game;
  play.screen = 'sea';
  play.look.lookDeg = playerShip(game).headingDeg;
  play.look.manualDeg = 0;
  play.paused = false;
}

/** Opens the game at one of its named moments: the screenshots' scenes, and the title screen's battle practice. */
function openMoment(play, name, live = false) {
  const moment = voyageAtMoment(name);
  if (!moment) return;
  setSail(play, moment.game);
  play.look.lookDeg = compass(fightingLook(moment.game));
  play.look.manualDeg = 0;
  play.screen = moment.screen;
  play.port = moment.port ?? null;
  play.harbourTab = moment.harbourTab ?? 'market';
  play.pointer.movedAt = -99;
  if (live) { play.look.manualDeg = 0; play.still = false; }
}

/** Draws whichever screen is up and remembers its clickable regions. */
function drawScreen(ctx, play) {
  const f = play.frame;
  ctx.setTransform(f.dpr * f.scale, 0, 0, f.dpr * f.scale, f.dpr * f.left, f.dpr * f.top);
  const game = play.game;
  if (play.screen === 'title' || !game) { play.regions = drawTitleScreen(ctx, play.clock) ?? []; return; }
  play.scene = lookoutScene(game, play.look);
  play.scene.pointer = play.clock - play.pointer.movedAt < 4 ? { x: play.pointer.x, y: play.pointer.y } : null;
  play.scene.paused = play.paused;
  play.scene.help = play.help;
  if (play.screen === 'chart') play.regions = drawChartScreen(ctx, play.scene, game) ?? [];
  else if (play.screen === 'harbour') play.regions = drawHarbourScreen(ctx, harbourLedger(game, play.port), play.harbourTab, play.scene) ?? [];
  else if (play.screen === 'end') play.regions = drawVoyageEnd(ctx, play.scene, game.over) ?? [];
  else play.regions = drawSeaView(ctx, play.scene) ?? [];
}

/** The clickable region under a point of the 768x480 frame, or null. */
function regionAt(play, x, y) {
  for (let i = play.regions.length - 1; i >= 0; i -= 1) {
    const r = play.regions[i];
    if (x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h) return r;
  }
  return null;
}

/** Sizes the canvas to the window: the 768x480 frame scaled to fit, centred, sharp at the screen's pixel ratio. */
function fitCanvas(canvas, frame) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  frame.dpr = Math.min(3, window.devicePixelRatio || 1);
  frame.scale = Math.min(w / frame.width, h / frame.height);
  frame.left = (w - frame.width * frame.scale) / 2;
  frame.top = (h - frame.height * frame.scale) / 2;
  canvas.width = Math.round(w * frame.dpr);
  canvas.height = Math.round(h * frame.dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
}

/** Keyboard and mouse: held keys steer; presses and clicks become taps the next tick reads. */
function listenToHelm(canvas, play) {
  const held = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Comma: 'look-left', Period: 'look-right' };
  const tapped = {
    KeyW: 'more-canvas', ArrowUp: 'more-canvas', KeyS: 'less-canvas', ArrowDown: 'less-canvas', KeyQ: 'fire-port', KeyE: 'fire-starboard', Space: 'fire-aimed',
    Digit1: 'crew-sails', Digit2: 'crew-guns', Digit3: 'crew-repair', KeyR: 'next-shot', KeyJ: 'jettison', KeyM: 'chart', Enter: 'confirm', KeyF: 'confirm',
    Escape: 'back', KeyP: 'pause', KeyH: 'help', KeyN: 'mute', KeyB: 'practice',
  };
  window.addEventListener('keydown', (event) => {
    wakeSound();
    if (held[event.code]) { play.keys.add(held[event.code]); event.preventDefault(); }
    if (tapped[event.code] && !event.repeat) { play.taps.push(tapped[event.code]); event.preventDefault(); }
    if (event.code === 'Slash') play.look.manualDeg = 0;
  });
  window.addEventListener('keyup', (event) => { if (held[event.code]) play.keys.delete(held[event.code]); });
  window.addEventListener('blur', () => play.keys.clear());
  const toFrame = (event) => ({ x: (event.clientX - play.frame.left) / play.frame.scale, y: (event.clientY - play.frame.top) / play.frame.scale });
  canvas.addEventListener('mousemove', (event) => { Object.assign(play.pointer, toFrame(event)); play.pointer.movedAt = play.clock; });
  canvas.addEventListener('mousedown', (event) => {
    wakeSound();
    const at = toFrame(event);
    Object.assign(play.pointer, at);
    play.pointer.movedAt = play.clock;
    const region = regionAt(play, at.x, at.y);
    if (play.screen === 'title' || play.screen === 'end') play.taps.push('confirm');
    else play.taps.push({ click: true, region });
    event.preventDefault();
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

playPirateGame(document.getElementById('sea'));
