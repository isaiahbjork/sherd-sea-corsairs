// The voyage: one whole game. It holds the sea's state, takes the captain's orders each moment, runs the
// wind, the ships, the guns and the other captains forward, and keeps the log, the infamy and the goals.

import { blowWind, driftGusts, firstWind, sailShip, cameRound, compassPoint, noGoAngle, GALE_KNOTS, HELM_ANSWER_SECONDS } from './wind-and-sailing.js';
import { swellFromWind, shipOnSwell } from './swell.js';
import { assignCrewToStation, cargoTons, crewStationEffects, crewTotal, draughtMetres, holdRoom, jettisonHeaviestCargo, loadCargo, mendHullAndCanvas } from './crew-and-cargo.js';
import { RECOIL_HEEL_DEG, SHOT_KINDS, SHOT_ORDER, aimBroadsideArc, batteryReady, expectedHits, fireBroadside, flyShots, leadPoint, reloadBatteries, sideBearingOn } from './cannon-broadsides.js';
import { commandEnemyCaptains } from './enemy-captains.js';
import { SQUARE_METRES, bearingAndRange, chartSeaSquare, chartSquareOf, chartedPercent, drawUpSeaChart, mindTheLand, portInHail, reachAt } from './sea-chart.js';
import { GOODS, postContracts } from './port-trade.js';
import { SHIP_CLASSES, launchShip } from './ship-classes.js';
import { NAMES } from './names.js';

/** A day at sea lasts this many seconds of play. */
export const DAY_SECONDS = 75;
/** The canvas a captain can set: bare poles, battle sails, plain sail, every stitch. */
const CANVAS_STEPS = [0, 0.34, 0.67, 1];

/** A small seeded generator, so a voyage (and a screenshot scene) replays the same from the same seed. */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Begins a voyage: a brigantine in the home port with a little rum, a thin purse and an empty chart. */
export function beginVoyage(seed = 7) {
  const random = seededRandom(seed);
  const chart = drawUpSeaChart(NAMES, random);
  postContracts(chart, random);
  const home = chart.ports[0];
  // She lies in the roads on the seaward side of the harbour, clear of its island, head toward open water.
  const island = chart.land.find((place) => place.portId === home.id);
  const seaward = Math.atan2(home.x - island.x, home.y - island.y);
  const player = launchShip('player', NAMES.playerShip, 'brigantine', 'player', home.x + Math.sin(seaward) * 120, home.y + Math.cos(seaward) * 120, (seaward * 180) / Math.PI + 70, 0.88);
  player.cargo = { rum: 10 };
  const game = {
    seed, random, time: 0, day: 1, chart, wind: firstWind(random),
    ships: [player], playerId: 'player', nextShipNumber: 1,
    shots: [], splashes: [], smoke: [], crates: [], events: [], log: [], popups: [],
    gold: 650, infamy: 0, prizes: 0, sunk: 0, tradeProfit: 0, reachesSeen: { home: true },
    banner: null, target: null, aim: null, flagship: null, over: null,
  };
  chartSeaSquare(chart, player.x, player.y);
  for (let n = 0; n < 7; n += 1) keepTheSeaBusy(game, true);
  say(game, `Day 1. ${NAMES.playerShip} clears ${home.name}. The whole chart is yet to draw.`);
  return game;
}

/** The player's ship. */
export function playerShip(game) {
  return game.ships.find((s) => s.id === game.playerId);
}

/**
 * Runs the voyage forward by `dt` seconds under the captain's orders:
 * { helm: -1..1, canvas: -1|0|1, aimAt: {x,y}|null, fire: 'port'|'starboard'|'aimed'|null,
 *   crewTo: 'sails'|'guns'|'repair'|null, shot: kind|null, jettison: bool }.
 */
export function sailVoyage(game, orders, dt) {
  if (game.over) return;
  const random = game.random;
  const player = playerShip(game);
  game.time += dt;
  game.day = 1 + Math.floor(game.time / DAY_SECONDS);
  game.events.length = 0;
  blowWind(game.wind, dt, random, reachAt(game.chart, player.x, player.y));
  driftGusts(game.wind, dt, random, player);

  // The captain's orders.
  if (orders.canvas) {
    const at = CANVAS_STEPS.reduce((best, s, i) => (Math.abs(s - player.sailSet) < Math.abs(CANVAS_STEPS[best] - player.sailSet) ? i : best), 0);
    player.sailSet = CANVAS_STEPS[Math.max(0, Math.min(CANVAS_STEPS.length - 1, at + orders.canvas))];
  }
  if (orders.crewTo) assignCrewToStation(player, orders.crewTo, 2);
  if (orders.shot && SHOT_KINDS[orders.shot]) player.shot = orders.shot;
  if (orders.jettison) {
    const lost = jettisonHeaviestCargo(player);
    if (lost) say(game, `Jettisoned ${lost.tons} t of ${GOODS[lost.good].name.toLowerCase()}: she lifts and runs.`);
  }

  if (!player.sinking) {
    sailShip(player, game.wind, orders.helm ?? 0, dt);
    const struck = mindTheLand(game.chart, player, dt);
    if (struck && struck.kind === 'reef') shout(game, `ON THE REEF! She draws ${draughtMetres(player).toFixed(1)} m over ${struck.place.depthM} m · J: jettison cargo`, 1.5);
    if (struck && struck.kind === 'aground') shout(game, `AGROUND on ${struck.place.name}!`, 1.5);
    reloadBatteries(player, dt);
    mendHullAndCanvas(player, dt);
    if (player.onFire) { player.hull = Math.max(0, player.hull - 0.9 * dt); if (crewStationEffects(player).mendPerSecond > 0.5 && random() < 0.4 * dt) player.onFire = false; }
    const fresh = chartSeaSquare(game.chart, player.x, player.y);
    if (fresh > 0) discoverWaters(game, player);
  }

  // The guns: pick the target, lay the arc, fire on the order.
  game.target = nearestEnemy(game, player, 700);
  const aimPoint = orders.aimAt ?? (game.target ? leadPoint(player, game.target, player.shot) : null);
  const side = orders.fire === 'port' || orders.fire === 'starboard' ? orders.fire : aimPoint ? sideBearingOn(player, aimPoint) : 'starboard';
  let layOn = aimPoint;
  if ((orders.fire === 'port' || orders.fire === 'starboard') && !orders.aimAt) {
    const foe = nearestEnemy(game, player, SHOT_KINDS[player.shot].rangeM + 40, side);
    layOn = foe ? leadPoint(player, foe, player.shot) : null;
  }
  game.aim = aimBroadsideArc(player, side, layOn);
  if (orders.fire && !player.sinking && batteryReady(player, side)) {
    fireBroadside(game, player, game.aim, random);
  }

  commandEnemyCaptains(game, dt, random);
  flyShots(game, dt, random);
  for (const popup of game.popups) popup.age += dt;
  game.popups = game.popups.filter((p) => p.age < 2.2);
  readEvents(game, player);
  settleTheBeaten(game, player, dt);
  keepTheSeaBusy(game, false);
  if (game.banner) { game.banner.age += dt; if (game.banner.age > game.banner.life) game.banner = null; }
  if (game.time % 20 < dt) postContracts(game.chart, random);
}

/** New water under the keel: note the reach, and the ports it shows. */
function discoverWaters(game, player) {
  const reach = reachAt(game.chart, player.x, player.y);
  if (!game.reachesSeen[reach.key]) {
    game.reachesSeen[reach.key] = true;
    shout(game, `${reach.title.toUpperCase()} CHARTED: ${reach.note}`, 3.5);
    say(game, `Day ${game.day}. Raised the ${reach.title}: ${reach.note}.`);
  }
}

/** The nearest ship that is not ours and still afloat, within `rangeM` (and on one side, if asked). */
export function nearestEnemy(game, player, rangeM, side) {
  let best = null;
  let bestRange = rangeM;
  for (const ship of game.ships) {
    if (ship.id === player.id || ship.sinking || ship.struckColours) continue;
    const range = Math.hypot(ship.x - player.x, ship.y - player.y);
    if (range > bestRange) continue;
    if (side && sideBearingOn(player, ship) !== side) continue;
    best = ship;
    bestRange = range;
  }
  return best;
}

/** Turns what just happened on the water into log lines, banners, infamy and gold. */
function readEvents(game, player) {
  let hits = 0;
  let raked = false;
  let hitShip = null;
  for (const event of game.events) {
    if (event.kind === 'hit') game.popups.push({ x: event.x, y: event.y, age: 0, text: `−${Math.max(1, Math.round(event.hull))} HULL${event.raked ? ' · RAKED ×1.7' : ''}`, ours: event.byId === player.id });
    if (event.kind === 'hit' && event.byId === player.id) { hits += 1; raked = raked || event.raked; hitShip = game.ships.find((s) => s.id === event.shipId); }
    if (event.kind === 'hit' && event.shipId === player.id) shout(game, `WE ARE STRUCK! Hull ${Math.round((100 * player.hull) / player.cls.hullMax)}%`, 1.4);
    if (event.kind === 'struck-colours') {
      const ship = game.ships.find((s) => s.id === event.shipId);
      shout(game, `${ship.name} STRIKES HER COLOURS: come alongside to plunder`, 4);
      say(game, `Day ${game.day}. ${ship.name} struck her colours.`);
    }
    if (event.kind === 'contract') say(game, `Contract paid: ${event.bonus} gold over the market.`);
  }
  if (hits > 0 && hitShip) {
    // Balls of one rolling broadside land over a second or so: tally them as one volley.
    const volley = game.volley && game.volley.shipId === hitShip.id && game.time - game.volley.at < 2.4 ? game.volley : { shipId: hitShip.id, hits: 0, at: game.time, raked: false };
    volley.hits += hits;
    volley.at = game.time;
    volley.raked = volley.raked || raked;
    game.volley = volley;
    game.infamy += hitShip.faction === 'corsair' ? 0 : 1;
    shout(game, `${volley.raked ? 'RAKED HER!' : 'BROADSIDE!'} ${volley.hits} ${volley.hits === 1 ? 'hit' : 'hits'} on the ${hitShip.name}`, 2.6);
  }
}

/** Sinks what is holed, floats its cargo, lets the player plunder a prize alongside, and ends the voyage if she is lost. */
function settleTheBeaten(game, player, dt) {
  for (const ship of game.ships) {
    if (ship.hull <= 0 && !ship.sinking) {
      ship.sinking = 0.01;
      ship.sailSet = 0;
      if (ship.id === player.id) continue;
      game.sunk += 1;
      game.infamy += ship.faction === 'navy' ? 12 : ship.faction === 'merchant' ? 8 : 3;
      const spoils = Math.round(ship.gold * 0.6);
      game.crates.push({ x: ship.x, y: ship.y, age: 0, gold: spoils, cargo: halfOf(ship.cargo) });
      shout(game, `${ship.name} IS SINKING: steer for her flotsam`, 3.2);
      say(game, `Day ${game.day}. Sank the ${ship.cls.title.toLowerCase()} ${ship.name}.`);
      if (ship === game.flagship) { game.over = { won: true, reason: `The flagship ${ship.name} is sunk. The sea is yours.` }; }
    }
    if (ship.struckColours && !ship.plundered && Math.hypot(ship.x - player.x, ship.y - player.y) < 75 && player.speedKn < 5) plunderPrize(game, player, ship);
  }
  for (const crate of game.crates) {
    crate.age += dt;
    if (Math.hypot(crate.x - player.x, crate.y - player.y) < 45) {
      crate.taken = true;
      game.gold += crate.gold;
      let tons = 0;
      for (const good of Object.keys(crate.cargo)) tons += loadCargo(player, good, crate.cargo[good]);
      shout(game, `FLOTSAM ABOARD: ${crate.gold} gold, ${Math.round(tons)} t of cargo`, 2.6);
    }
  }
  game.crates = game.crates.filter((c) => !c.taken && c.age < 90);
  game.ships = game.ships.filter((s) => s.id === player.id || !(s.sinking > 7) && !(s.plundered && s.plundered > 6));
  for (const ship of game.ships) if (ship.plundered) ship.plundered += dt;
  if (player.hull <= 0) {
    player.sinking += dt;
    if (player.sinking > 3.5) game.over = { won: false, reason: `${player.name} went down on day ${game.day} with ${game.gold} gold aboard.` };
  }
}

function halfOf(cargo) {
  const out = {};
  for (const good of Object.keys(cargo)) { const t = Math.floor(cargo[good] * 0.5); if (t > 0) out[good] = t; }
  return out;
}

/** Takes a struck prize's gold and as much of her cargo as the hold has room for. */
function plunderPrize(game, player, prize) {
  let tons = 0;
  for (const good of Object.keys(prize.cargo)) tons += loadCargo(player, good, prize.cargo[good]);
  game.gold += prize.gold;
  game.prizes += 1;
  game.infamy += 6;
  prize.plundered = 0.01;
  shout(game, `PRIZE TAKEN: ${prize.gold} gold and ${Math.round(tons)} t from the ${prize.name}`, 4);
  say(game, `Day ${game.day}. Plundered ${prize.name}: ${prize.gold} gold, ${Math.round(tons)} t.`);
}

/** Keeps merchants, cruisers and corsairs on the sea, launched out of sight; sends the flagship after a notorious captain. */
function keepTheSeaBusy(game, atStart) {
  const player = playerShip(game);
  const count = (faction) => game.ships.filter((s) => s.faction === faction && !s.sinking).length;
  const wanted = { merchant: 4, navy: 1 + Math.min(3, Math.floor(game.infamy / 22)), corsair: 2 };
  if (!game.flagship && game.infamy >= 45) {
    const port = game.chart.ports.find((p) => p.navy);
    game.flagship = launchShip('flagship', NAMES.flagship, 'galleon', 'navy', port.x + 120, port.y - 160, 90, 1);
    game.flagship.orders = { boundFor: null, chasing: false };
    game.flagship.gold = 2400;
    game.flagship.isFlagship = true;
    game.ships.push(game.flagship);
    shout(game, `THE FLAGSHIP ${NAMES.flagship} HAS SAILED TO HUNT YOU`, 5);
    say(game, `Day ${game.day}. Word in every port: the flagship ${NAMES.flagship} is out for us.`);
  }
  for (const faction of ['merchant', 'navy', 'corsair']) {
    if (count(faction) >= wanted[faction]) continue;
    const random = game.random;
    const ports = game.chart.ports.filter((p) => Math.hypot(p.x - player.x, p.y - player.y) > (atStart ? 900 : 1700) && (faction !== 'corsair' || !p.navy));
    if (ports.length === 0) return;
    const port = ports[Math.floor(random() * ports.length)];
    const classes = faction === 'merchant' ? ['sloop', 'xebec', 'brigantine', 'galleon', 'galleon'] : faction === 'navy' ? ['brigantine', 'frigate', 'frigate'] : ['sloop', 'xebec', 'xebec', 'brigantine'];
    const classKey = classes[Math.floor(random() * classes.length)];
    const names = NAMES.ships[faction];
    const name = names[(game.nextShipNumber * 7 + faction.length) % names.length];
    const ship = launchShip(`ship${game.nextShipNumber}`, name, classKey, faction, port.x + (random() - 0.5) * 300, port.y + (random() - 0.5) * 300, random() * 360, faction === 'merchant' ? 0.45 : 0.8);
    game.nextShipNumber += 1;
    ship.orders = { boundFor: port.id, chasing: false };
    if (faction === 'merchant') {
      ship.cargo = { [port.sells]: Math.round(SHIP_CLASSES[classKey].holdTons * (0.3 + random() * 0.4)) };
      ship.gold = 120 + Math.round(random() * 60 * SHIP_CLASSES[classKey].gunsPerSide);
    } else ship.gold = 60 + Math.round(random() * 240);
    ship.speedKn = 4;
    game.ships.push(ship);
    return;
  }
}

/**
 * A voyage picked up at one of its telling moments, played forward by the real rules from a set position:
 * 'broadside' (a brigantine's starboard guns on a frigate, a galleon's sail on the horizon), 'chart' and
 * 'harbour' (the same voyage with the chart or a port's ledger open) and 'gale' (a xebec under battle sails
 * running from a cruiser in a North Reach blow). The title screen's battle practice and the screenshots use them.
 */
export function voyageAtMoment(name, seed = 25, runUp = 0.9, afterFiring = 1.65, reefSeconds = 6) {
  const seconds = () => reefSeconds;
  const game = beginVoyage(seed);
  const player = playerShip(game);
  const chart = game.chart;
  // Fourteen days out: three reaches raised, five ports known, a mixed cargo and a name the navy knows.
  game.time = 13 * DAY_SECONDS + 22;
  game.day = 14;
  game.gold = 1840;
  game.infamy = 26;
  game.prizes = 2;
  game.sunk = 3;
  game.reachesSeen = { home: true, north: true, east: true, south: true };
  game.log.length = 0;
  say(game, `Day 9. Plundered ${NAMES.ships.merchant[2]}: 310 gold, 14 t.`);
  say(game, `Day 11. Raised the East Reach: reefs, only a light ship crosses.`);
  say(game, `Day 13. Sank the brigantine ${NAMES.ships.navy[1]}.`);
  const sailed = ['..####...', '.######..', '.#######.', '..######.', '..#####..', '...###...', '.........'];
  sailed.forEach((row, r) => [...row].forEach((sq, c) => { chart.charted[r][c] = sq === '#'; }));
  chart.ports.forEach((port, i) => { port.known = [0, 1, 2, 3, 5].includes(i); });
  chart.course = chart.ports[3].id;
  player.cargo = { rum: 12, silk: 6, powder: 9, sugar: 7 };
  player.crew = { sails: 16, guns: 20, repair: 10 };
  player.hull = player.cls.hullMax * 0.82;
  player.canvas = 0.9;
  game.ships = [player];
  game.wind = { fromDeg: 32, knots: 18, baseKnots: 18, gust: 0.5, gustClock: 3, towardDeg: 32, towardKnots: 18, untilShift: 600 };
  const place = (ship, x, y, headingDeg, speedKn) => { ship.x = x; ship.y = y; ship.headingDeg = headingDeg; ship.speedKn = speedKn; ship.orders = { boundFor: chart.ports[1].id, chasing: false }; game.ships.push(ship); return ship; };
  const quiet = { helm: 0, canvas: 0, aimAt: null, fire: null, crewTo: null, shot: null, jettison: false };
  const run = (seconds, orders = quiet) => { for (let t = 0; t < seconds; t += 1 / 60) sailVoyage(game, orders, 1 / 60); };

  if (name === 'chart' || name === 'harbour') {
    const port = chart.ports[3];
    player.x = port.x - 60; player.y = port.y - 190; player.headingDeg = 20; player.speedKn = 0; player.sailSet = 0;
    place(launchShip('trader', NAMES.ships.merchant[0], 'galleon', 'merchant', 0, 0, 0, 0.5), port.x + 700, port.y + 900, 200, 5);
    place(launchShip('cruiser', NAMES.ships.navy[0], 'frigate', 'navy', 0, 0, 0, 0.8), port.x - 1500, port.y + 300, 80, 6);
    run(0.1);
    return { game, lookDeg: 20, screen: name, port, harbourTab: 'market' };
  }

  if (name === 'gale') {
    player.cls = SHIP_CLASSES.xebec;
    player.hull = player.cls.hullMax * 0.64;
    player.crew = { sails: 14, guns: 13, repair: 9 };
    player.cargo = { furs: 14, iron: 8 };
    player.x = 2900; player.y = 4700; player.headingDeg = 205; player.speedKn = 8; player.sailSet = 0.34;
    game.wind = { fromDeg: 335, knots: 31, baseKnots: 23, gust: 0.8, gustClock: 5, towardDeg: 335, towardKnots: 23, untilShift: 600 };
    const cruiser = place(launchShip('cruiser', NAMES.ships.navy[2], 'brigantine', 'navy', 0, 0, 0, 0.8), player.x - 180, player.y + 126, 200, 8);
    cruiser.lastStruckBy = player.id;
    place(launchShip('wolf', NAMES.ships.corsair[0], 'sloop', 'corsair', 0, 0, 0, 0.8), player.x - 420, player.y + 1500, 170, 8);
    place(launchShip('trader', NAMES.ships.merchant[3], 'galleon', 'merchant', 0, 0, 0, 0.5), player.x + 1300, player.y + 1900, 120, 5);
    run(2.2);
    run(1.3, { ...quiet, fire: 'starboard' });
    return { game, lookDeg: 28, screen: 'sea' };
  }

  if (name === 'reef') {
    // A laden galleon caught on an eastern reef, a navy brigantine closing to rake her while she is held.
    player.cls = SHIP_CLASSES.galleon;
    player.hull = player.cls.hullMax * 0.71;
    player.crew = { sails: 40, guns: 52, repair: 30 };
    player.cargo = { silk: 40, spice: 34, iron: 50, rum: 22 };
    const reef = chart.land.filter((l) => l.kind === 'reef').sort((a, b) => b.x - a.x)[0];
    player.x = reef.x - reef.radiusM * 0.55; player.y = reef.y - reef.radiusM * 0.2; player.headingDeg = 80; player.speedKn = 4; player.sailSet = 1;
    game.wind = { fromDeg: 350, knots: 21, baseKnots: 21, gust: 0.5, gustClock: 5, towardDeg: 350, towardKnots: 21, untilShift: 600 };
    const cruiser = place(launchShip('cruiser', NAMES.ships.navy[2], 'brigantine', 'navy', 0, 0, 0, 0.8), player.x - 170, player.y - 120, 70, 6);
    cruiser.lastStruckBy = player.id;
    place(launchShip('trader', NAMES.ships.merchant[3], 'sloop', 'merchant', 0, 0, 0, 0.5), player.x + 900, player.y + 1500, 120, 5);
    run(seconds(name));
    return { game, lookDeg: 0, screen: 'sea' };
  }

  // 'broadside': open water east of home, wind on the beam, a navy xebec close aboard on the starboard quarter.
  // She has just come round hard to port to bring her starboard battery to bear: sail her through that turn
  // first, then set the scene where the turn ended, her wake still curving astern.
  comeRoundOnto(player, game.wind, { x: 4480, y: 3460, headingDeg: 122 }, 172, -0.5);
  player.speedKn = 6.8; player.sailSet = 1;
  const foe = place(launchShip('foe', NAMES.ships.navy[0], 'xebec', 'navy', 0, 0, 0, 0.8), player.x - 117, player.y - 130, 118, 6.2);
  foe.hull = foe.cls.hullMax * 0.66;
  foe.lastStruckBy = player.id;
  foe.guns = { port: 0.2, starboard: 0.5 };
  place(launchShip('chaser', NAMES.flagship, 'galleon', 'navy', 0, 0, 0, 1), player.x + 720, player.y - 1975, 300, 6);
  place(launchShip('trader', NAMES.ships.merchant[1], 'sloop', 'merchant', 0, 0, 0, 0.5), player.x + 1250, player.y - 1150, 40, 6);
  const wolf = place(launchShip('wolf', NAMES.ships.corsair[0], 'sloop', 'corsair', 0, 0, 0, 0.8), player.x + 365, player.y - 228, 300, 7);
  wolf.orders = { chasing: true };
  run(runUp);
  run(1 / 60, { ...quiet, fire: 'starboard' });
  run(afterFiring);
  return { game, lookDeg: 196, screen: 'sea' };
}

/** Ships are painted this many times life size on the sea: the swell is painted to the same scale. */
export const SHIP_DRAW_SCALE = 3.5;

/**
 * Sails a ship through a turn from `fromDeg` with the wheel at `helm` until she points at the pose's heading,
 * then lays her track and pose on the sea so the turn ends exactly at that pose.
 */
function comeRoundOnto(ship, wind, pose, fromDeg, helm) {
  ship.x = 0; ship.y = 0; ship.headingDeg = fromDeg; ship.speedKn = 6.8; ship.sailSet = 1; ship.track = [];
  const step = 1 / 60;
  for (let t = 0; t < 4; t += step) sailShip(ship, wind, 0, step);
  for (let guard = 0; guard < 900 && Math.abs(((ship.headingDeg - pose.headingDeg + 540) % 360) - 180) > 2; guard++) sailShip(ship, wind, helm, step);
  for (let t = 0; t < 0.25; t += step) sailShip(ship, wind, 0, step);
  const turn = ((pose.headingDeg - ship.headingDeg) * Math.PI) / 180;
  const c = Math.cos(turn), sn = Math.sin(turn);
  const lay = (p) => { const dx = p.x - ship.x, dy = p.y - ship.y; return { x: pose.x + dx * c + dy * sn, y: pose.y - dx * sn + dy * c }; };
  ship.track = ship.track.map((p) => ({ ...lay(p), h: (p.h + (turn * 180) / Math.PI + 360) % 360 }));
  ship.x = pose.x; ship.y = pose.y; ship.headingDeg = pose.headingDeg;
}

/** Raises a banner over the sea for a few seconds. */
export function shout(game, text, life = 2.5) {
  if (game.banner && game.banner.life - game.banner.age > 0.6 && game.banner.priority > life) return;
  game.banner = { text, age: 0, life, priority: life };
}

/** Writes a line in the captain's log. */
export function say(game, text) {
  game.log.unshift(text);
  if (game.log.length > 40) game.log.length = 40;
}

/** The voyage's goals, each with its progress, for the log and the end of the game. */
export function voyageGoals(game) {
  const reaches = Object.keys(game.reachesSeen).length - 1;
  return [
    { text: 'Chart all four reaches', have: reaches, need: 4 },
    { text: 'Take three prizes', have: game.prizes, need: 3 },
    { text: 'Fill the chest: 5,000 gold', have: Math.min(5000, game.gold), need: 5000 },
    { text: `Sink the flagship ${NAMES.flagship}`, have: game.over && game.over.won ? 1 : 0, need: 1 },
  ];
}

/**
 * What the lookout sees: the voyage as one scene for the renderer, with every figure the panels show.
 * `look` is the camera: { lookDeg }.
 */
export function lookoutScene(game, look) {
  const player = playerShip(game);
  const sailing = player.sailing ?? { point: 'BEAM REACH', drive: 1, cargoCost: 0, offWindDeg: 90, inIrons: false };
  const crew = crewStationEffects(player);
  const reach = reachAt(game.chart, player.x, player.y);
  const square = chartSquareOf(game.chart, player.x, player.y);
  const target = game.target;
  const course = game.chart.course ? game.chart.ports.find((p) => p.id === game.chart.course) : null;
  const near = (thing, r) => Math.hypot(thing.x - player.x, thing.y - player.y) < r;
  const swell = swellFromWind(game.wind);
  const riding = shipOnSwell(swell, player, player.cls.lengthM, game.time, SHIP_DRAW_SCALE);
  const turn = cameRound(player, 4);
  return {
    t: game.time, day: game.day, seaName: reach.title, reachNote: reach.note,
    camera: { focusX: player.x, focusY: player.y, lookDeg: look.lookDeg, heightM: look.heightM ?? 95, backM: look.backM ?? 175, fovDeg: look.fovDeg ?? 52 },
    wind: { fromDeg: game.wind.fromDeg, knots: game.wind.knots, gust: game.wind.gust, gusts: (game.wind.gusts ?? []).map((g) => ({ x: g.x, y: g.y, radiusM: g.radiusM, strength: g.strength * Math.min(1, g.age / 3, (g.life - g.age) / 3) })) },
    swell,
    playerId: player.id,
    ships: game.ships.filter((s) => near(s, 3400)).map((s) => ({
      id: s.id, name: s.name, cls: s.cls.key, faction: s.faction, x: s.x, y: s.y, headingDeg: s.headingDeg, heelDeg: s.heelDeg,
      speedKn: s.speedKn, sailSet: s.sailSet, track: (s.track || []).slice(), hull: s.hull / s.cls.hullMax, canvas: s.canvas, firing: s.firing, struck: s.struck,
      onFire: s.onFire, sinking: s.sinking, struckColours: s.struckColours, isFlagship: Boolean(s.isFlagship),
      rangeM: Math.hypot(s.x - player.x, s.y - player.y), hostile: s.faction === 'corsair' || (s.faction === 'navy' && (game.infamy >= 20 || s.lastStruckBy === player.id)),
    })),
    aim: game.aim ? { ...game.aim, ready: batteryReady(player, game.aim.side), reload: player.guns[game.aim.side], estimate: expectedHits(game, player, game.aim) } : null,
    shots: game.shots.filter((s) => s.age >= 0),
    splashes: game.splashes, smoke: game.smoke.filter((s) => s.age >= 0), crates: game.crates, popups: game.popups,
    land: game.chart.land.filter((p) => near(p, 3600)),
    course: course ? { name: course.name, x: course.x, y: course.y, ...bearingAndRange(player, course) } : null,
    chart: {
      cols: game.chart.charted[0].length, rows: game.chart.charted.length, cellM: SQUARE_METRES,
      charted: game.chart.charted.map((row) => row.map((sq) => (sq ? '#' : '.')).join('')),
      playerCol: square.col, playerRow: square.row, headingDeg: player.headingDeg,
      ports: game.chart.ports.map((p) => ({ id: p.id, name: p.name, col: p.col, row: p.row, known: p.known, sells: p.sells, wants: p.wants, yard: p.yard, navy: p.navy, reach: p.reach })),
      enemies: game.ships.filter((s) => s.id !== player.id && !s.sinking && near(s, 2600)).map((s) => ({ ...chartSquareOf(game.chart, s.x, s.y), faction: s.faction })),
      course: course ? { toPort: course.name } : null,
      reaches: Object.keys(game.reachesSeen), chartedPct: chartedPercent(game.chart), land: game.chart.land,
    },
    hud: {
      banner: game.banner ? game.banner.text : '', bannerAge: game.banner ? game.banner.age : 0,
      sail: {
        windLabel: `${compassPoint(game.wind.fromDeg)} ${Math.round(game.wind.knots)} kn`, point: sailing.point, drivePct: Math.round(sailing.drive * 100),
        speedKn: player.speedKn, canvasPct: Math.round(player.sailSet * 100), inIrons: sailing.inIrons, noGoDeg: noGoAngle(player.cls.rig),
        headingDeg: player.headingDeg, windFromDeg: game.wind.fromDeg, gale: (sailing.windKnots ?? game.wind.knots) > GALE_KNOTS,
        gustPct: Math.round((sailing.gustLift ?? 0) * 100), trimPct: Math.round((crew.trim - 1) * 100), cargoCostPct: Math.round(sailing.cargoCost * 100),
      },
      // Feel, in figures: how fast the rudder follows the wheel, where it is now, and the swell she rides without losing the helm.
      helm: { answerSeconds: HELM_ANSWER_SECONDS, rudderDeg: Math.round(player.rudder * 30), turnDegPerSecond: player.turnRateDeg, heelDeg: player.heelDeg, swellM: swell.heightM, pitchDeg: riding.pitchDeg, rollDeg: riding.rollDeg, heaveM: riding.heaveM, cameRoundDeg: turn.deg, cameRoundSeconds: turn.seconds, recoilHeelDeg: RECOIL_HEEL_DEG },
      crew: {
        total: crewTotal(player), max: player.cls.crewMax,
        stations: [
          { key: 'sails', name: 'SAILS', hands: player.crew.sails, effect: `trim ${crew.trim >= 1 ? '+' : ''}${Math.round((crew.trim - 1) * 100)}% speed` },
          { key: 'guns', name: 'GUNS', hands: player.crew.guns, effect: `reload ${crew.reloadSeconds.toFixed(1)} s` },
          { key: 'repair', name: 'REPAIR', hands: player.crew.repair, effect: `mend +${crew.mendPerSecond.toFixed(1)} hull/s` },
        ],
      },
      cargo: {
        tons: Math.round(cargoTons(player)), capacity: player.cls.holdTons, room: holdRoom(player), draughtM: draughtMetres(player), speedCostPct: Math.round(sailing.cargoCost * 100), gold: game.gold,
        items: Object.keys(player.cargo).map((good) => ({ key: good, good: GOODS[good].name, tons: Math.round(player.cargo[good]) })),
      },
      ship: { name: player.name, cls: player.cls.key, title: player.cls.title, gunsPerSide: player.cls.gunsPerSide, hull: player.hull / player.cls.hullMax, canvas: player.canvas, onFire: player.onFire },
      guns: { port: { reload: player.guns.port }, starboard: { reload: player.guns.starboard }, shot: player.shot, shots: SHOT_ORDER },
      target: target ? { name: target.name, cls: target.cls.key, title: target.cls.title, hull: target.hull / target.cls.hullMax, rangeM: Math.hypot(target.x - player.x, target.y - player.y), faction: target.faction } : null,
      infamy: game.infamy, prizes: game.prizes, sunk: game.sunk, goals: voyageGoals(game), log: game.log.slice(0, 6),
      port: portInHail(game.chart, player),
      keys: 'A/D helm · W/S canvas · Q/E broadsides · 1 2 3 crew · M chart',
    },
  };
}
