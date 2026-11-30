// Crew and cargo: the two things a captain trades against speed and guns. Hands are split between the
// sails, the guns and repair; every ton in the hold slows the ship and deepens her draught.

/** The share of her speed a laden ship loses: nothing when empty, a quarter with the hold crammed full. */
export function cargoWeightSpeedCost(ship) {
  const full = cargoTons(ship) / ship.cls.holdTons;
  return 0.26 * Math.min(1.15, full) ** 1.3;
}

/** The three stations a hand can be sent to. */
export const CREW_STATIONS = ['sails', 'guns', 'repair'];

/**
 * What the hands at each station are worth right now: sail trim (a speed multiplier), seconds to reload
 * a broadside, and hull mended each second. Hands moved to one station are missed at the others.
 */
export function crewStationEffects(ship) {
  const cls = ship.cls;
  const crew = ship.crew;
  const sailsManned = Math.min(1.25, crew.sails / cls.sailHands);
  const gunsManned = Math.min(1.3, crew.guns / (cls.gunsPerSide * 3));
  const trim = 0.72 + 0.34 * Math.min(1, sailsManned) + 0.06 * Math.max(0, sailsManned - 1) * 4;
  const reloadSeconds = cls.reloadSeconds / (0.4 + 0.8 * gunsManned);
  const mendPerSecond = 0.085 * crew.repair;
  return { trim, reloadSeconds, mendPerSecond, sailsManned, gunsManned };
}

/** Every hand aboard. */
export function crewTotal(ship) {
  return ship.crew.sails + ship.crew.guns + ship.crew.repair;
}

/** Sends `hands` more men to a station, taken from whichever other station can best spare them. */
export function assignCrewToStation(ship, station, hands = 2) {
  const crew = ship.crew;
  let moved = 0;
  for (let n = 0; n < hands; n += 1) {
    const from = CREW_STATIONS.filter((s) => s !== station && crew[s] > 1).sort((a, b) => crew[b] - crew[a])[0];
    if (!from) break;
    crew[from] -= 1;
    crew[station] += 1;
    moved += 1;
  }
  return moved;
}

/** Hands lost to grape shot or a boarding fight leave the fullest station first. */
export function loseCrew(ship, hands) {
  for (let n = 0; n < hands; n += 1) {
    const from = CREW_STATIONS.filter((s) => ship.crew[s] > 0).sort((a, b) => ship.crew[b] - ship.crew[a])[0];
    if (!from) return;
    ship.crew[from] -= 1;
  }
}

/** New hands signed on in port join the stations in the proportions already set. */
export function signOnCrew(ship, hands) {
  for (let n = 0; n < hands; n += 1) {
    if (crewTotal(ship) >= ship.cls.crewMax) return n;
    const to = CREW_STATIONS.slice().sort((a, b) => ship.crew[a] / stationNeed(ship, a) - ship.crew[b] / stationNeed(ship, b))[0];
    ship.crew[to] += 1;
  }
  return hands;
}

function stationNeed(ship, station) {
  if (station === 'sails') return ship.cls.sailHands;
  if (station === 'guns') return ship.cls.gunsPerSide * 3;
  return Math.max(4, ship.cls.crewMax * 0.15);
}

/** A sensible first split of a crew for a ship of this class. */
export function musterCrew(cls, total) {
  const sails = Math.round(total * 0.36);
  const guns = Math.round(total * 0.42);
  return { sails, guns, repair: Math.max(1, total - sails - guns) };
}

/** Tons in the hold. */
export function cargoTons(ship) {
  let tons = 0;
  for (const good in ship.cargo) tons += ship.cargo[good];
  return tons;
}

/** Tons the hold can still take. */
export function holdRoom(ship) {
  return Math.max(0, ship.cls.holdTons - cargoTons(ship));
}

/** How deep she sits, in metres: a laden ship cannot cross the reefs a light one can. */
export function draughtMetres(ship) {
  return ship.cls.draughtM * (0.72 + 0.5 * Math.min(1.15, cargoTons(ship) / ship.cls.holdTons));
}

/** Stows up to `tons` of a good and returns what fitted. */
export function loadCargo(ship, good, tons) {
  const fitted = Math.min(tons, holdRoom(ship));
  if (fitted > 0) ship.cargo[good] = (ship.cargo[good] ?? 0) + fitted;
  return fitted;
}

/** Takes up to `tons` of a good out of the hold and returns what came out. */
export function unloadCargo(ship, good, tons) {
  const out = Math.min(tons, ship.cargo[good] ?? 0);
  if (out > 0) {
    ship.cargo[good] -= out;
    if (ship.cargo[good] <= 0) delete ship.cargo[good];
  }
  return out;
}

/** Heaves the heaviest lot overboard to buy speed in a chase; returns what was lost, or null with an empty hold. */
export function jettisonHeaviestCargo(ship, tons = 4) {
  const good = Object.keys(ship.cargo).sort((a, b) => ship.cargo[b] - ship.cargo[a])[0];
  if (!good) return null;
  return { good, tons: unloadCargo(ship, good, tons) };
}

/** At sea the repair party can bring the hull back to this share of sound; the rest needs a shipwright. */
export const SEA_REPAIR_LIMIT = 0.85;

/** The repair party mends the hull and patches canvas, a little every second. */
export function mendHullAndCanvas(ship, dt) {
  const { mendPerSecond } = crewStationEffects(ship);
  const limit = ship.cls.hullMax * SEA_REPAIR_LIMIT;
  if (ship.hull > 0 && ship.hull < limit) ship.hull = Math.min(limit, ship.hull + mendPerSecond * dt);
  if (ship.canvas < SEA_REPAIR_LIMIT) ship.canvas = Math.min(SEA_REPAIR_LIMIT, ship.canvas + mendPerSecond * 0.0035 * dt);
}
