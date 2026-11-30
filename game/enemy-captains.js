// Enemy captains: how every other ship on the sea thinks. Merchants run their trade routes and flee,
// navy cruisers hunt a notorious pirate, rival corsairs attack on sight. All of them obey the same wind,
// so a captain who cannot point at you must tack, and one who is beaten strikes or runs downwind.

import { bearingDifference, compass, noGoAngle, sailShip } from './wind-and-sailing.js';
import { aimBroadsideArc, batteryReady, fireBroadside, leadPoint, reloadBatteries } from './cannon-broadsides.js';
import { mendHullAndCanvas, crewTotal } from './crew-and-cargo.js';
import { bearingAndRange, mindTheLand } from './sea-chart.js';

/** Gives every enemy ship its orders for this moment, then sails, reloads and fires it. */
export function commandEnemyCaptains(game, dt, random) {
  const player = game.ships.find((s) => s.id === game.playerId);
  for (const ship of game.ships) {
    if (ship.id === game.playerId) continue;
    if (ship.sinking) { ship.sinking += dt; ship.speedKn *= Math.max(0, 1 - 1.5 * dt); continue; }
    if (ship.struckColours) { ship.sailSet = 0; sailShip(ship, game.wind, 0, dt); continue; }
    const orders = decideOrders(game, ship, player, random);
    const wantedDeg = legalHeading(ship, avoidLand(game, ship, orders.headingDeg), game.wind);
    const off = bearingDifference(wantedDeg, ship.headingDeg);
    const helm = Math.max(-1, Math.min(1, off / 18));
    ship.sailSet += Math.max(-dt, Math.min(dt, orders.sailSet - ship.sailSet));
    sailShip(ship, game.wind, helm, dt);
    mindTheLand(game.chart, ship, dt);
    reloadBatteries(ship, dt);
    mendHullAndCanvas(ship, dt);
    if (orders.fight && player && !player.sinking) fireWhenBearing(game, ship, player, random);
    if (ship.onFire) ship.hull = Math.max(0, ship.hull - 1.1 * dt);
  }
}

/** How far a lookout sees a sail, and the range a fighting captain tries to hold. */
const SIGHT_METRES = 1100;
const FIGHT_RANGE_METRES = 150;

/** What a captain wants right now: a heading, how much canvas, and whether to fight. */
function decideOrders(game, ship, player, random) {
  const o = ship.orders;
  const toPlayer = player ? bearingAndRange(ship, player) : { bearingDeg: 0, rangeM: Infinity };
  const hurt = ship.hull < ship.cls.hullMax * 0.3 || crewTotal(ship) < ship.cls.crewMax * 0.2;
  const provoked = ship.lastStruckBy === game.playerId;
  const hostile = ship.faction === 'corsair' || (ship.faction === 'navy' && (game.infamy >= 20 || provoked));

  if (ship.faction === 'merchant') {
    if (provoked && hurt) { strikeColours(game, ship); return { headingDeg: ship.headingDeg, sailSet: 0, fight: false }; }
    if (toPlayer.rangeM < 520 && (provoked || game.infamy >= 10)) return { headingDeg: fleeHeading(ship, toPlayer, game.wind), sailSet: 1, fight: provoked && toPlayer.rangeM < 260 };
    return { headingDeg: routeHeading(game, ship, random), sailSet: 0.85, fight: false };
  }
  if (hostile && toPlayer.rangeM < SIGHT_METRES) {
    if (hurt) return { headingDeg: fleeHeading(ship, toPlayer, game.wind), sailSet: 1, fight: toPlayer.rangeM < 300 };
    o.chasing = true;
    if (toPlayer.rangeM > 290) {
      const lead = leadPoint(ship, player, 'round');
      return { headingDeg: bearingAndRange(ship, lead).bearingDeg, sailSet: 1, fight: true };
    }
    // Close in: lay the ship beam-on to the player, on whichever tack turns least, and hold the range.
    const sideSign = bearingDifference(toPlayer.bearingDeg, ship.headingDeg) >= 0 ? 1 : -1;
    const closing = toPlayer.rangeM > FIGHT_RANGE_METRES ? 22 : -14;
    return { headingDeg: compass(toPlayer.bearingDeg - sideSign * (90 - closing)), sailSet: 0.66, fight: true };
  }
  o.chasing = false;
  return { headingDeg: routeHeading(game, ship, random), sailSet: 0.8, fight: false };
}

/** A beaten merchant hauls down her colours and lies to, a prize for whoever comes alongside. */
function strikeColours(game, ship) {
  if (ship.struckColours) return;
  ship.struckColours = true;
  game.events.push({ kind: 'struck-colours', shipId: ship.id });
}

/** The heading along a ship's route: toward her next port of call, choosing a new one on arrival. */
function routeHeading(game, ship, random) {
  const o = ship.orders;
  let port = game.chart.ports.find((p) => p.id === o.boundFor);
  if (!port || Math.hypot(port.x - ship.x, port.y - ship.y) < 260) {
    const others = game.chart.ports.filter((p) => p.id !== o.boundFor && !(ship.faction === 'corsair' && p.navy));
    port = others[Math.floor(random() * others.length)];
    o.boundFor = port.id;
  }
  return bearingAndRange(ship, port).bearingDeg;
}

/** Away from the threat, bent toward this rig's fastest point of sail. */
function fleeHeading(ship, toThreat, wind) {
  const away = compass(toThreat.bearingDeg + 180);
  const downwind = compass(wind.fromDeg + 180);
  return compass(away + bearingDifference(downwind, away) * 0.35);
}

/** A heading she can actually sail: one inside the no-go wedge becomes the nearer close-hauled tack. */
function legalHeading(ship, wantedDeg, wind) {
  const noGo = noGoAngle(ship.cls.rig) + 6;
  const off = bearingDifference(wantedDeg, wind.fromDeg);
  if (Math.abs(off) >= noGo) return wantedDeg;
  // Keep the tack she is on unless the other is much nearer, so she does not dither head to wind.
  const current = bearingDifference(ship.headingDeg, wind.fromDeg);
  const sign = Math.abs(off) < 8 ? (current >= 0 ? 1 : -1) : off >= 0 ? 1 : -1;
  return compass(wind.fromDeg + sign * noGo);
}

/** Bends a heading away from an island or reef lying close ahead. */
function avoidLand(game, ship, wantedDeg) {
  let heading = wantedDeg;
  for (const place of game.chart.land) {
    const to = bearingAndRange(ship, place);
    const clear = place.radiusM + 120;
    if (to.rangeM > clear + 160) continue;
    const off = bearingDifference(to.bearingDeg, heading);
    if (Math.abs(off) < 55) heading = compass(heading - Math.sign(off || 1) * (55 - Math.abs(off)) * Math.min(1, (clear + 160 - to.rangeM) / 160));
  }
  return heading;
}

/** Fires whichever battery bears on the player, led by the player's own speed. */
function fireWhenBearing(game, ship, player, random) {
  const point = leadPoint(ship, player, ship.shot);
  for (const side of ['port', 'starboard']) {
    if (!batteryReady(ship, side)) continue;
    const arc = aimBroadsideArc(ship, side, point);
    if (arc.onTarget) { fireBroadside(game, ship, arc, random); return; }
  }
}
