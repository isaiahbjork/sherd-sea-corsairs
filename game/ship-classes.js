// Ship classes: what each hull is worth at sea. Speed, handiness, guns, crew and hold pull against each
// other, so no class is best at everything and every one sails, fights and carries differently.

import { musterCrew } from './crew-and-cargo.js';

/** The classes a captain can sail or meet, from the handy sloop to the towering galleon. */
export const SHIP_CLASSES = {
  sloop: {
    key: 'sloop', title: 'Sloop', rig: 'fore-and-aft', lengthM: 22, beamM: 7, draughtM: 2.2,
    hullMax: 70, hullSpeedKn: 9.6, turnDegPerSecond: 46, gatherPerSecond: 0.75, heelDeg: 13,
    gunsPerSide: 3, reloadSeconds: 4.4, crewMax: 26, sailHands: 8, holdTons: 22, price: 900,
    blurb: 'One mast, points high into the wind, turns on a coin. Light guns, small hold.',
  },
  xebec: {
    key: 'xebec', title: 'Xebec', rig: 'fore-and-aft', lengthM: 27, beamM: 8, draughtM: 2.6,
    hullMax: 90, hullSpeedKn: 10.2, turnDegPerSecond: 40, gatherPerSecond: 0.7, heelDeg: 14,
    gunsPerSide: 5, reloadSeconds: 4.8, crewMax: 40, sailHands: 12, holdTons: 34, price: 2400,
    blurb: 'Three raked lateens on a long beak: the fastest hull on a reach and a corsair\'s favourite.',
  },
  brigantine: {
    key: 'brigantine', title: 'Brigantine', rig: 'mixed', lengthM: 30, beamM: 9, draughtM: 3.1,
    hullMax: 115, hullSpeedKn: 8.8, turnDegPerSecond: 34, gatherPerSecond: 0.6, heelDeg: 11,
    gunsPerSide: 7, reloadSeconds: 5.2, crewMax: 52, sailHands: 16, holdTons: 48, price: 3200,
    blurb: 'Square foremast, gaff main: an honest all-rounder that carries a fair cargo.',
  },
  frigate: {
    key: 'frigate', title: 'Frigate', rig: 'square', lengthM: 40, beamM: 11, draughtM: 4.0,
    hullMax: 175, hullSpeedKn: 9.2, turnDegPerSecond: 25, gatherPerSecond: 0.45, heelDeg: 9,
    gunsPerSide: 11, reloadSeconds: 6.0, crewMax: 96, sailHands: 30, holdTons: 62, price: 7600,
    blurb: 'Three square-rigged masts and a long gun deck: fast off the wind, slow to tack.',
  },
  galleon: {
    key: 'galleon', title: 'Galleon', rig: 'square', lengthM: 44, beamM: 13, draughtM: 5.0,
    hullMax: 250, hullSpeedKn: 6.8, turnDegPerSecond: 16, gatherPerSecond: 0.32, heelDeg: 7,
    gunsPerSide: 13, reloadSeconds: 7.0, crewMax: 130, sailHands: 38, holdTons: 150, price: 9800,
    blurb: 'High castles, deep hold, heavy broadside. Wallows upwind and cannot cross a reef laden.',
  },
};

export const SHIP_CLASS_ORDER = ['sloop', 'xebec', 'brigantine', 'frigate', 'galleon'];

/** A ship of a class, sound and fully rigged, with a crew mustered to her stations. */
export function launchShip(id, name, classKey, faction, x, y, headingDeg, crewShare = 0.75) {
  const cls = SHIP_CLASSES[classKey];
  return {
    id, name, cls, faction, x, y, headingDeg,
    speedKn: 0, rudder: 0, turnRateDeg: 0, heelDeg: 0, sailSet: 1, aground: 0,
    hull: cls.hullMax, canvas: 1,
    crew: musterCrew(cls, Math.round(cls.crewMax * crewShare)),
    cargo: {}, gold: 0,
    guns: { port: 1, starboard: 1 }, shot: 'round',
    firing: null, struck: null, onFire: false, sinking: 0, struckColours: false, lastStruckBy: null,
    sailing: null, orders: null,
  };
}
