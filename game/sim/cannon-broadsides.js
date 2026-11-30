// Cannon broadsides: the arc each battery can reach, drawn on the water before the guns speak; the
// flight of every ball; and what round, chain and grape shot do where they fall.

import { bearingDifference, compass } from './wind-and-sailing.js';
import { crewStationEffects, loseCrew } from './crew-and-cargo.js';

/**
 * The cannon arc of one battery: the sector of sea it can reach, and where its shot will fall if it is
 * laid on `point` (a place on the water, such as the mouse or an enemy led by her speed).
 * `onTarget` says the point lies inside the sector and within range.
 */
export function aimBroadsideArc(ship, side, point) {
  const shot = SHOT_KINDS[ship.shot];
  const beamDeg = compass(ship.headingDeg + (side === 'starboard' ? 90 : -90));
  const heel = batteryHeel(ship, side);
  const reach = shot.rangeM * heel.rangeFactor;
  const arc = { shipId: ship.id, side, beamDeg, arcDeg: ARC_HALF_DEG * 2, maxRangeM: reach, rangeM: reach * 0.6, elevDeg: 6, onTarget: false, shot: ship.shot,
    liftDeg: heel.liftDeg, rangeGainPct: Math.round((heel.rangeFactor - 1) * 100), hullGainPct: Math.round((heel.hullFactor - 1) * 100) };
  let offBeam = 0;
  if (point) {
    const dx = point.x - ship.x;
    const dy = point.y - ship.y;
    const range = Math.hypot(dx, dy);
    const bearing = (Math.atan2(dx, dy) * 180) / Math.PI;
    offBeam = bearingDifference(bearing, beamDeg);
    arc.onTarget = Math.abs(offBeam) <= ARC_HALF_DEG && range <= reach && range > 12;
    arc.rangeM = Math.max(30, Math.min(reach, range));
    offBeam = Math.max(-ARC_HALF_DEG, Math.min(ARC_HALF_DEG, offBeam));
  }
  const layDeg = ((beamDeg + offBeam) * Math.PI) / 180;
  arc.fallX = ship.x + Math.sin(layDeg) * arc.rangeM;
  arc.fallY = ship.y + Math.cos(layDeg) * arc.rangeM;
  arc.elevDeg = 1 + 15 * (arc.rangeM / reach) ** 1.2;
  arc.flightSeconds = shot.flightBase + arc.rangeM / 240;
  return arc;
}

/** The three kinds of shot: round breaks hulls at long range, chain strips canvas, grape clears decks close in. */
export const SHOT_KINDS = {
  round: { name: 'ROUND', rangeM: 330, hull: 10, canvas: 0.02, crew: 0.25, flightBase: 0.55 },
  chain: { name: 'CHAIN', rangeM: 250, hull: 3, canvas: 0.13, crew: 0.2, flightBase: 0.5 },
  grape: { name: 'GRAPE', rangeM: 150, hull: 2, canvas: 0.03, crew: 2.4, flightBase: 0.4 },
};
export const SHOT_ORDER = ['round', 'chain', 'grape'];

/** Half the width of a battery's firing sector, either side of the beam. */
const ARC_HALF_DEG = 20;

/** A broadside's recoil heels the ship this far away from the guns: cannon fire with weight behind it. */
export const RECOIL_HEEL_DEG = 5;

/**
 * How the heel lays a battery. The wind heels her to leeward, so the windward guns point up and reach
 * further, while the leeward guns point down at the water and hull the enemy low, between wind and water.
 * `liftDeg` is positive for a raised battery.
 */
export function batteryHeel(ship, side) {
  const liftDeg = Math.max(-16, Math.min(16, side === 'starboard' ? -ship.heelDeg : ship.heelDeg));
  return { liftDeg, rangeFactor: 1 + Math.max(-0.25, liftDeg * 0.024), hullFactor: 1 + Math.max(0, -liftDeg) * 0.03 };
}

/** Which battery bears on a point: the side of the ship it lies on. */
export function sideBearingOn(ship, point) {
  const bearing = (Math.atan2(point.x - ship.x, point.y - ship.y) * 180) / Math.PI;
  return bearingDifference(bearing, ship.headingDeg) >= 0 ? 'starboard' : 'port';
}

/** Where a moving target will be when shot fired now arrives: the point a gun captain leads to. */
export function leadPoint(shooter, target, shotKind) {
  const shot = SHOT_KINDS[shotKind];
  const range = Math.hypot(target.x - shooter.x, target.y - shooter.y);
  const flight = shot.flightBase + range / 240;
  const speed = target.speedKn * 3.2;
  const heading = (target.headingDeg * Math.PI) / 180;
  return { x: target.x + Math.sin(heading) * speed * flight, y: target.y + Math.cos(heading) * speed * flight };
}

/** True when that battery is loaded. */
export function batteryReady(ship, side) {
  return ship.guns[side] >= 1;
}

/**
 * Fires one battery at the arc's fall of shot. Every gun throws a ball on its own ballistic arc, scattered
 * by range, heel and a thin gun crew; the recoil rolls her, and the battery starts its reload.
 */
export function fireBroadside(game, ship, arc, random) {
  if (!batteryReady(ship, arc.side) || ship.sinking) return 0;
  const cls = ship.cls;
  const crew = crewStationEffects(ship);
  const sign = arc.side === 'starboard' ? 1 : -1;
  const heading = (ship.headingDeg * Math.PI) / 180;
  const beam = heading + (sign * Math.PI) / 2;
  const scatter = broadsideScatter(game, ship, arc);
  // A rolling broadside: the guns fire in turn from bow to stern over about a second, each as it bears.
  const ripple = Math.min(0.16, 1.1 / cls.gunsPerSide);
  for (let gun = 0; gun < cls.gunsPerSide; gun += 1) {
    const along = (gun / Math.max(1, cls.gunsPerSide - 1) - 0.5) * cls.lengthM * 0.7;
    const fromX = ship.x + Math.sin(heading) * along + Math.sin(beam) * cls.beamM * 0.5;
    const fromY = ship.y + Math.cos(heading) * along + Math.cos(beam) * cls.beamM * 0.5;
    const spread = scatter * Math.sqrt(-2 * Math.log(1 - random() * 0.999));
    const around = random() * Math.PI * 2;
    game.shots.push({
      shooterId: ship.id, kind: arc.shot, fromX, fromY,
      toX: arc.fallX + Math.sin(heading) * along * 0.35 + Math.cos(around) * spread,
      toY: arc.fallY + Math.cos(heading) * along * 0.35 + Math.sin(around) * spread,
      apexM: 4 + arc.rangeM * 0.07, flight: arc.flightSeconds * (0.94 + random() * 0.12), age: -gun * ripple, progress: 0, hullFactor: batteryHeel(ship, arc.side).hullFactor,
    });
    game.smoke.push({ x: fromX + Math.sin(beam) * 5, y: fromY + Math.cos(beam) * 5, age: -gun * ripple, size: 0.8 + random() * 0.5, driftDeg: game.wind.fromDeg + 180 });
  }
  ship.guns[arc.side] = 0;
  ship.firing = { side: arc.side, age: 0 };
  ship.heelDeg -= sign * RECOIL_HEEL_DEG; // the recoil rolls her away from the guns
  game.events.push({ kind: 'broadside', shipId: ship.id, side: arc.side, guns: cls.gunsPerSide, shot: arc.shot });
  return cls.gunsPerSide;
}

/** How widely a battery's balls fall around the point it is laid on: wider at range, when heeled, and with few hands at the guns. */
export function broadsideScatter(game, ship, arc) {
  const crew = crewStationEffects(ship);
  return (4 + arc.rangeM * 0.05) * (1 + Math.abs(ship.heelDeg) / 30) * (1.25 - 0.25 * Math.min(1, crew.gunsManned)) * (ship.id === game.playerId ? 1 : 1.35);
}

/**
 * The gun captain's estimate before the battery speaks: how many of its balls should strike the ship it
 * is laid on, worked out over a fixed spread of falls so the figure is steady from frame to frame.
 */
export function expectedHits(game, ship, arc) {
  const target = game.ships.find((s) => s.id !== ship.id && !s.sinking && pointStrikesHull(s, arc.fallX, arc.fallY, 1.6));
  const scatter = broadsideScatter(game, ship, arc);
  if (!target) return { hits: 0, guns: ship.cls.gunsPerSide, spreadM: scatter, targetId: null };
  const heading = (ship.headingDeg * Math.PI) / 180;
  let hits = 0;
  const samples = 24;
  for (let gun = 0; gun < ship.cls.gunsPerSide; gun += 1) {
    const along = (gun / Math.max(1, ship.cls.gunsPerSide - 1) - 0.5) * ship.cls.lengthM * 0.7 * 0.35;
    for (let k = 0; k < samples; k += 1) {
      const spread = scatter * Math.sqrt(-2 * Math.log(1 - ((k + 0.5) / samples) * 0.999));
      const around = k * 2.39996;
      const x = arc.fallX + Math.sin(heading) * along + Math.cos(around) * spread;
      const y = arc.fallY + Math.cos(heading) * along + Math.sin(around) * spread;
      if (pointStrikesHull(target, x, y)) hits += 1 / samples;
    }
  }
  return { hits, guns: ship.cls.gunsPerSide, spreadM: scatter, targetId: target.id };
}

/** Reloads both batteries of a ship as fast as the hands at her guns allow. */
export function reloadBatteries(ship, dt) {
  const { reloadSeconds } = crewStationEffects(ship);
  for (const side of ['port', 'starboard']) if (ship.guns[side] < 1) ship.guns[side] = Math.min(1, ship.guns[side] + dt / reloadSeconds);
  if (ship.firing) { ship.firing.age += dt; if (ship.firing.age > 1.4) ship.firing = null; }
  if (ship.struck) { ship.struck.age += dt; if (ship.struck.age > 1.6) ship.struck = null; }
}

/** True when a point on the water lies inside a ship's hull, taken as an ellipse along her heading. */
export function pointStrikesHull(ship, x, y, slack = 1) {
  const heading = (ship.headingDeg * Math.PI) / 180;
  const dx = x - ship.x;
  const dy = y - ship.y;
  const along = dx * Math.sin(heading) + dy * Math.cos(heading);
  const across = dx * Math.cos(heading) - dy * Math.sin(heading);
  const halfLength = ship.cls.lengthM * 0.5 * slack + 2;
  const halfBeam = ship.cls.beamM * 0.5 * slack + 3;
  return (along / halfLength) ** 2 + (across / halfBeam) ** 2 <= 1;
}

/** What one ball does to the ship it strikes; returns the damage for the log. */
export function strikeShip(game, ship, shot, random) {
  const kind = SHOT_KINDS[shot.kind];
  // A raking shot flies down the length of the ship, bow or stern on, and does far more harm than one through her side.
  const flightDeg = (Math.atan2(shot.toX - shot.fromX, shot.toY - shot.fromY) * 180) / Math.PI;
  const offKeel = Math.abs(bearingDifference(flightDeg, ship.headingDeg));
  const raked = offKeel < RAKE_DEG || offKeel > 180 - RAKE_DEG;
  const weight = raked ? 1.7 : 1;
  const hull = kind.hull * (0.8 + random() * 0.45) * weight * (shot.hullFactor ?? 1);
  ship.hull = Math.max(0, ship.hull - hull);
  ship.canvas = Math.max(0.08, ship.canvas - kind.canvas * (0.7 + random() * 0.6));
  const hands = Math.floor(kind.crew * (0.5 + random()) * weight);
  if (hands > 0) loseCrew(ship, hands);
  ship.struck = { age: 0, hits: (ship.struck && ship.struck.age < 1 ? ship.struck.hits : 0) + 1 };
  ship.lastStruckBy = shot.shooterId;
  if (ship.hull < ship.cls.hullMax * 0.3 && random() < 0.35) ship.onFire = true;
  return { hull, hands, raked };
}

/** A ball flying within this angle of the keel line rakes the ship. */
const RAKE_DEG = 26;

/**
 * Flies every ball one step along its arc. A ball that comes down on a hull strikes it; the rest raise
 * a splash. Smoke and splashes age and blow away downwind.
 */
export function flyShots(game, dt, random) {
  const still = [];
  for (const shot of game.shots) {
    shot.age += dt;
    shot.progress = Math.max(0, Math.min(1, shot.age / shot.flight));
    if (shot.age < shot.flight) { still.push(shot); continue; }
    let struck = null;
    for (const ship of game.ships) {
      if (ship.id === shot.shooterId || ship.sinking) continue;
      if (pointStrikesHull(ship, shot.toX, shot.toY)) { struck = ship; break; }
    }
    if (struck) {
      const damage = strikeShip(game, struck, shot, random);
      game.events.push({ kind: 'hit', shipId: struck.id, byId: shot.shooterId, x: shot.toX, y: shot.toY, shot: shot.kind, hull: damage.hull, raked: damage.raked });
      game.smoke.push({ x: shot.toX, y: shot.toY, age: 0, size: 0.7, driftDeg: game.wind.fromDeg + 180, splinters: true });
    } else {
      game.splashes.push({ x: shot.toX, y: shot.toY, age: 0 });
      game.events.push({ kind: 'splash', x: shot.toX, y: shot.toY, byId: shot.shooterId });
    }
  }
  game.shots = still;
  for (const splash of game.splashes) splash.age += dt;
  game.splashes = game.splashes.filter((s) => s.age < 1.3);
  const down = ((game.wind.fromDeg + 180) * Math.PI) / 180;
  for (const puff of game.smoke) {
    puff.age += dt;
    if (puff.age > 0) { puff.x += Math.sin(down) * game.wind.knots * 0.55 * dt; puff.y += Math.cos(down) * game.wind.knots * 0.55 * dt; }
  }
  game.smoke = game.smoke.filter((s) => s.age < 4.5);
}
