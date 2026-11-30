// Wind and sailing: how the wind's angle, its strength, the canvas set, the crew at the braces and the
// weight in the hold become a ship's speed, turn and heel. One job: move a ship through the water.

import { cargoWeightSpeedCost, crewStationEffects } from './crew-and-cargo.js';

/** The share of her hull speed a rig makes at this angle off the wind (0 = head to wind, 180 = dead astern). */
export function driveFromPointOfSail(offWindDeg, rigName) {
  const rig = RIGS[rigName] ?? RIGS.mixed;
  const a = Math.abs(offWindDeg);
  if (a < rig.noGoDeg) return 0.06 * (a / rig.noGoDeg);
  if (a <= rig.bestDeg) {
    const t = (a - rig.noGoDeg) / (rig.bestDeg - rig.noGoDeg);
    return rig.closeHauled + (1 - rig.closeHauled) * Math.sin((t * Math.PI) / 2);
  }
  const t = (a - rig.bestDeg) / (180 - rig.bestDeg);
  return 1 - (1 - rig.running) * t * t;
}

/** The sailor's name for that angle: IN IRONS, CLOSE-HAULED, CLOSE REACH, BEAM REACH, BROAD REACH or RUNNING. */
export function pointOfSailName(offWindDeg, rigName) {
  const rig = RIGS[rigName] ?? RIGS.mixed;
  const a = Math.abs(offWindDeg);
  if (a < rig.noGoDeg) return 'IN IRONS';
  if (a < rig.noGoDeg + 14) return 'CLOSE-HAULED';
  if (a < 78) return 'CLOSE REACH';
  if (a < 112) return 'BEAM REACH';
  if (a < 158) return 'BROAD REACH';
  return 'RUNNING';
}

/** The no-go angle of a rig, for the wind rose's dead wedge and for captains choosing a tack. */
export function noGoAngle(rigName) {
  return (RIGS[rigName] ?? RIGS.mixed).noGoDeg;
}

/** Signed difference a - b of two compass bearings, in -180..180. */
export function bearingDifference(aDeg, bDeg) {
  return ((((aDeg - bDeg) % 360) + 540) % 360) - 180;
}

/** A bearing folded into 0..360. */
export function compass(deg) {
  return ((deg % 360) + 360) % 360;
}

/** The angle between a heading and the wind's eye, signed: negative with the wind on the port side. */
export function angleOffWind(headingDeg, windFromDeg) {
  return bearingDifference(headingDeg, windFromDeg);
}

/** The eight-point name of a bearing: N, NE, E ... */
export function compassPoint(deg) {
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(compass(deg) / 45) % 8];
}

/** How hard a wind of this strength drives a ship, against the 18-knot breeze the hull speeds are quoted for. */
export function windStrengthDrive(knots) {
  return Math.max(0.35, Math.min(1.28, Math.sqrt(knots / 18)));
}

/**
 * The wind over the whole sea, shifting and gusting: it backs and veers toward a new quarter every few
 * minutes, and each reach of the chart bends its strength (gales in the north, light airs in the south).
 */
export function blowWind(wind, dt, random, reach) {
  wind.untilShift -= dt;
  if (wind.untilShift <= 0) {
    wind.untilShift = 38 + random() * 50;
    wind.towardDeg = compass(wind.towardDeg + (random() - 0.5) * 110);
    wind.towardKnots = 9 + random() * 19;
  }
  const strength = reach ? reach.windStrength : 1;
  wind.fromDeg = compass(wind.fromDeg + Math.max(-4 * dt, Math.min(4 * dt, bearingDifference(wind.towardDeg, wind.fromDeg))));
  wind.baseKnots += Math.max(-1.2 * dt, Math.min(1.2 * dt, wind.towardKnots - wind.baseKnots));
  wind.gustClock += dt;
  wind.gust = 0.5 + 0.5 * Math.sin(wind.gustClock * 0.9) * Math.sin(wind.gustClock * 0.37 + 1.3);
  wind.knots = Math.max(4, wind.baseKnots * strength * (1 + 0.16 * (wind.gust - 0.5)));
  return wind;
}

/** A fresh wind for a new voyage. */
export function firstWind(random) {
  const fromDeg = 20 + random() * 50;
  return { fromDeg, knots: 17, baseKnots: 17, gust: 0.5, gustClock: random() * 20, towardDeg: fromDeg, towardKnots: 17, untilShift: 45, gusts: [] };
}

/**
 * Cat's-paws: patches of stronger wind that drift downwind across the water, dark and ruffled where the
 * lookout can see them. A ship that steers into one sails faster and heels harder until it blows past.
 */
export function driftGusts(wind, dt, random, around) {
  const down = ((wind.fromDeg + 180) * Math.PI) / 180;
  const drift = wind.baseKnots * 1.5 * dt;
  wind.gusts = (wind.gusts ?? []).filter((g) => Math.hypot(g.x - around.x, g.y - around.y) < 1900 && g.age < g.life);
  for (const gust of wind.gusts) {
    gust.x += Math.sin(down) * drift;
    gust.y += Math.cos(down) * drift;
    gust.age += dt;
  }
  while (wind.gusts.length < 7) {
    const fresh = wind.gusts.length < 4 && wind.gustsSown !== true;
    const bearing = fresh ? random() * Math.PI * 2 : down + Math.PI + (random() - 0.5) * 2.4; // new ones come from upwind
    const range = fresh ? 200 + random() * 1300 : 1100 + random() * 700;
    wind.gusts.push({ x: around.x + Math.sin(bearing) * range, y: around.y + Math.cos(bearing) * range, radiusM: 130 + random() * 170, strength: 0.22 + random() * 0.2, age: 0, life: 50 + random() * 60 });
  }
  wind.gustsSown = true;
}

/** The wind's strength at one place on the water: the breeze, lifted inside a gust patch. */
export function windOver(wind, x, y) {
  let lift = 0;
  for (const gust of wind.gusts ?? []) {
    const d = Math.hypot(gust.x - x, gust.y - y) / gust.radiusM;
    if (d < 1) lift = Math.max(lift, gust.strength * Math.min(1, (1 - d) * 2.5));
  }
  return { knots: wind.knots * (1 + lift), gustLift: lift };
}

/** Everything that sets a ship's speed right now, itemised so the panels can show what each choice costs. */
export function sailingReport(ship, wind) {
  const cls = ship.cls;
  const offWind = angleOffWind(ship.headingDeg, wind.fromDeg);
  const drive = driveFromPointOfSail(offWind, cls.rig);
  const crew = crewStationEffects(ship);
  const cargoCost = cargoWeightSpeedCost(ship);
  const canvasWorth = 0.4 + 0.6 * ship.canvas;
  const here = windOver(wind, ship.x, ship.y);
  const knots = cls.hullSpeedKn * drive * windStrengthDrive(here.knots) * ship.sailSet * canvasWorth * crew.trim * (1 - cargoCost);
  return { offWindDeg: offWind, drive, point: pointOfSailName(offWind, cls.rig), trim: crew.trim, cargoCost, targetKnots: knots, inIrons: Math.abs(offWind) < noGoAngle(cls.rig), windKnots: here.knots, gustLift: here.gustLift };
}

/**
 * One step of sailing: the helm turns her at once, the wind and her trim set the speed she gathers toward,
 * she heels to leeward, and a gale tears canvas left fully set. `helm` is -1 (port) .. 1 (starboard).
 */
export function sailShip(ship, wind, helm, dt) {
  const cls = ship.cls;
  const report = sailingReport(ship, wind);

  // The rudder follows the wheel in a fifth of a second, so the ship answers the helm at once.
  ship.rudder += Math.max(-dt / HELM_ANSWER_SECONDS, Math.min(dt / HELM_ANSWER_SECONDS, helm - ship.rudder));
  const way = Math.min(1, ship.speedKn / (0.45 * cls.hullSpeedKn));
  const handiness = ship.sailSet <= 0.4 && ship.sailSet > 0 ? 1.18 : 1;
  ship.turnRateDeg = ship.rudder * cls.turnDegPerSecond * (0.3 + 0.7 * way) * handiness;
  ship.headingDeg = compass(ship.headingDeg + ship.turnRateDeg * dt);

  // She gathers way quickly and carries it a while when the sails shake.
  const gather = report.targetKnots > ship.speedKn ? cls.gatherPerSecond : cls.gatherPerSecond * 0.55;
  ship.speedKn += (report.targetKnots - ship.speedKn) * Math.min(1, gather * dt);
  if (ship.aground > 0) { ship.speedKn *= Math.max(0, 1 - 4 * dt); ship.aground -= dt; }

  const step = ship.speedKn * METRES_PER_SECOND_PER_KNOT * dt;
  const heading = (ship.headingDeg * Math.PI) / 180;
  ship.x += Math.sin(heading) * step;
  ship.y += Math.cos(heading) * step;
  keepTrack(ship, dt);

  // Heel to leeward: hardest on a beam wind under full canvas, eased by the turn and by battle sails.
  const side = report.offWindDeg >= 0 ? 1 : -1; // wind on the port side heels her to starboard (+)
  const press = Math.sin((Math.min(180, Math.abs(report.offWindDeg)) * Math.PI) / 180) * windStrengthDrive(report.windKnots) * ship.sailSet;
  const heelWanted = side * press * cls.heelDeg + ship.rudder * way * 3;
  ship.heelDeg += (heelWanted - ship.heelDeg) * Math.min(1, 2.2 * dt);

  // A gale tears full canvas: shorten sail in a blow.
  if (report.windKnots > GALE_KNOTS && ship.sailSet > 0.7) ship.canvas = Math.max(0.15, ship.canvas - 0.006 * (report.windKnots - GALE_KNOTS) * dt);
  ship.sailing = report;
  return report;
}

/** Her track: where she has been these last sixteen seconds, so her wake follows every turn she made. */
export function keepTrack(ship, dt) {
  if (!ship.track) ship.track = [];
  ship.trackClock = (ship.trackClock || 0) + dt;
  if (ship.trackClock < TRACK_STEP_SECONDS) return;
  ship.trackClock = 0;
  ship.track.push({ x: ship.x, y: ship.y, h: ship.headingDeg });
  if (ship.track.length > 80) ship.track.shift();
}

/** How far she has come round over the last few seconds of her track: + to starboard, - to port. */
export function cameRound(ship, seconds) {
  const track = ship.track || [];
  const back = Math.min(track.length, Math.round(seconds / TRACK_STEP_SECONDS));
  if (back < 2) return { deg: 0, seconds: 0 };
  let turned = 0;
  for (let i = track.length - back + 1; i < track.length; i++) turned += bearingDifference(track[i].h, track[i - 1].h);
  turned += bearingDifference(ship.headingDeg, track[track.length - 1].h);
  return { deg: turned, seconds: back * TRACK_STEP_SECONDS };
}

const TRACK_STEP_SECONDS = 0.2;

/** The game's time scale: one knot of speed carries a ship this many metres of sea each second. */
export const METRES_PER_SECOND_PER_KNOT = 3.2;

/** From this wind strength up it is a gale: full canvas tears. */
export const GALE_KNOTS = 27;

/** The rudder goes hard over this long after the wheel does: the ship answers the helm at once. */
export const HELM_ANSWER_SECONDS = 0.2;

/** How each rig takes the wind: the no-go angle either side of the wind's eye, the best angle, and how well it runs. */
const RIGS = {
  'fore-and-aft': { noGoDeg: 36, bestDeg: 105, closeHauled: 0.62, running: 0.74 },
  mixed: { noGoDeg: 44, bestDeg: 115, closeHauled: 0.55, running: 0.84 },
  square: { noGoDeg: 54, bestDeg: 135, closeHauled: 0.44, running: 0.93 },
};
