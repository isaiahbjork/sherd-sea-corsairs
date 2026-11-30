// Port trade: what a harbour buys and sells, what its shipwright and tavern offer, and what each deal
// does to the gold in the chest, the weight in the hold and the hands on deck.

import { cargoTons, crewTotal, holdRoom, loadCargo, musterCrew, signOnCrew, unloadCargo } from './crew-and-cargo.js';
import { SHIP_CLASSES, SHIP_CLASS_ORDER } from './ship-classes.js';

/** A port's price for a ton of a good today: cheap where it is made, dear where it is wanted, drifting with the days. */
export function portPrice(port, good, day) {
  const base = GOODS[good].price;
  const tide = 1 + 0.08 * Math.sin(day * 0.6 + port.priceTide + base);
  const local = port.sells === good ? 0.55 : port.wants === good ? 1.7 : 1;
  return Math.max(2, Math.round(base * local * tide));
}

/** The goods of the sea and their fair price a ton. */
export const GOODS = {
  rum: { name: 'Wine', price: 24 },
  sugar: { name: 'Oil', price: 18 },
  iron: { name: 'Bronze', price: 32 },
  powder: { name: 'Powder', price: 46 },
  silk: { name: 'Purple dye', price: 78 },
  spice: { name: 'Saffron', price: 96 },
  furs: { name: 'Tin', price: 60 },
};
export const GOOD_ORDER = ['rum', 'sugar', 'iron', 'powder', 'furs', 'silk', 'spice'];

/** Buys up to `tons` of a good at a port; returns the tons bought (limited by gold and hold). */
export function buyCargo(game, port, good, tons) {
  const ship = playerShip(game);
  const price = portPrice(port, good, game.day);
  const able = Math.min(tons, holdRoom(ship), Math.floor(game.gold / price));
  if (able <= 0) return 0;
  loadCargo(ship, good, able);
  game.gold -= able * price;
  return able;
}

/** Sells up to `tons` of a good at a port (a shade under the buying price); returns the tons sold. */
export function sellCargo(game, port, good, tons) {
  const ship = playerShip(game);
  const sold = unloadCargo(ship, good, tons);
  if (sold <= 0) return 0;
  const price = Math.round(portPrice(port, good, game.day) * 0.92);
  game.gold += sold * price;
  game.tradeProfit += sold * price;
  if (port.contract && port.contract.good === good && !port.contract.done) {
    port.contract.delivered += sold;
    if (port.contract.delivered >= port.contract.tons) { port.contract.done = true; game.gold += port.contract.bonus; game.events.push({ kind: 'contract', portId: port.id, bonus: port.contract.bonus }); }
  }
  return sold;
}

/** What the shipwright charges to make the hull and canvas sound again. */
export function repairCost(ship) {
  return Math.round((ship.cls.hullMax - ship.hull) * 2.2 + (1 - ship.canvas) * 120);
}

/** Pays the shipwright for a full refit, if the chest allows. */
export function refitShip(game) {
  const ship = playerShip(game);
  const cost = repairCost(ship);
  if (cost <= 0 || game.gold < cost) return false;
  game.gold -= cost;
  ship.hull = ship.cls.hullMax;
  ship.canvas = 1;
  ship.onFire = false;
  return true;
}

/** The hulls a yard has for sale and what each costs after the present ship is traded in. */
export function shipyardOffers(game, port) {
  if (!port.yard) return [];
  const ship = playerShip(game);
  const tradeIn = Math.round(ship.cls.price * 0.6 * (ship.hull / ship.cls.hullMax));
  return SHIP_CLASS_ORDER.filter((key) => key !== ship.cls.key).map((key) => ({ cls: SHIP_CLASSES[key], cost: Math.max(0, SHIP_CLASSES[key].price - tradeIn) }));
}

/** Trades the present ship in for another class, moving crew and as much cargo as the new hold takes. */
export function buyShip(game, port, classKey) {
  const offer = shipyardOffers(game, port).find((o) => o.cls.key === classKey);
  const ship = playerShip(game);
  if (!offer || game.gold < offer.cost) return false;
  game.gold -= offer.cost;
  const hands = Math.min(crewTotal(ship), offer.cls.crewMax);
  const cargo = ship.cargo;
  ship.cls = offer.cls;
  ship.hull = offer.cls.hullMax;
  ship.canvas = 1;
  ship.crew = musterCrew(offer.cls, hands);
  ship.cargo = {};
  for (const good of Object.keys(cargo)) {
    const fitted = loadCargo(ship, good, cargo[good]);
    if (fitted < cargo[good]) game.gold += Math.round((cargo[good] - fitted) * portPrice(port, good, game.day) * 0.92);
  }
  ship.guns = { port: 1, starboard: 1 };
  return true;
}

/** What a hand costs to sign on at this port. */
export function crewWage(port) {
  return port.navy ? 34 : 22;
}

/** Signs on up to `hands` at the tavern; returns how many came aboard. */
export function hireCrew(game, port, hands) {
  const ship = playerShip(game);
  const wage = crewWage(port);
  const able = Math.min(hands, ship.cls.crewMax - crewTotal(ship), Math.floor(game.gold / wage));
  if (able <= 0) return 0;
  const came = signOnCrew(ship, able);
  game.gold -= came * wage;
  return came;
}

/** A tavern rumour: for a few coins a pilot marks an unknown port on the chart. Returns the port, or null. */
export function buyRumour(game, port) {
  const cost = 40;
  const unknown = game.chart.ports.filter((p) => !p.known);
  if (game.gold < cost || unknown.length === 0) return null;
  const nearest = unknown.sort((a, b) => Math.hypot(a.x - port.x, a.y - port.y) - Math.hypot(b.x - port.x, b.y - port.y))[0];
  game.gold -= cost;
  nearest.known = true;
  return nearest;
}

/** Each port keeps one carrying contract open: bring so many tons of what it wants for a bonus over the market. */
export function postContracts(chart, random) {
  for (const port of chart.ports) {
    if (port.contract && !port.contract.done) continue;
    const tons = 8 + Math.floor(random() * 14);
    port.contract = { good: port.wants, tons, delivered: 0, bonus: Math.round(tons * GOODS[port.wants].price * 0.9), done: false };
  }
}

/** The best place the player knows to sell a good, with the gain a ton over this port's price. */
export function bestKnownMarket(game, port, good) {
  let best = null;
  for (const other of game.chart.ports) {
    if (other === port || !other.known) continue;
    const gain = Math.round(portPrice(other, good, game.day) * 0.92) - portPrice(port, good, game.day);
    if (!best || gain > best.gain) best = { port: other, gain };
  }
  return best;
}

/**
 * Everything the harbour screen shows for one port, as plain figures: the market's prices with the best
 * known place to sell each good, the hold and what its weight costs, the shipwright's and the tavern's offers.
 */
export function harbourLedger(game, port) {
  const ship = playerShip(game);
  const tons = cargoTons(ship);
  return {
    name: port.name, reach: port.reach, day: game.day, gold: game.gold, navy: port.navy,
    goods: GOOD_ORDER.map((key) => {
      const best = bestKnownMarket(game, port, key);
      return {
        key, name: GOODS[key].name, buy: portPrice(port, key, game.day), sell: Math.round(portPrice(port, key, game.day) * 0.92),
        held: Math.round(ship.cargo[key] ?? 0), madeHere: port.sells === key, wantedHere: port.wants === key,
        best: best && best.gain > 0 ? { port: best.port.name, gain: best.gain } : null,
      };
    }),
    hold: { tons: Math.round(tons), capacity: ship.cls.holdTons, room: Math.round(holdRoom(ship)), speedCostPct: Math.round(26 * Math.min(1.15, tons / ship.cls.holdTons) ** 1.3) },
    ship: { name: ship.name, cls: ship.cls.key, title: ship.cls.title, hull: ship.hull / ship.cls.hullMax, canvas: ship.canvas },
    yard: {
      open: port.yard, repairCost: repairCost(ship),
      offers: SHIP_CLASS_ORDER.map((key) => {
        const cls = SHIP_CLASSES[key];
        const offer = port.yard ? shipyardOffers(game, port).find((o) => o.cls.key === key) : null;
        return { key, title: cls.title, blurb: cls.blurb, speedKn: cls.hullSpeedKn, turn: cls.turnDegPerSecond, gunsPerSide: cls.gunsPerSide, holdTons: cls.holdTons, crewMax: cls.crewMax, hullMax: cls.hullMax, rig: cls.rig, owned: ship.cls.key === key, cost: offer ? offer.cost : null };
      }),
    },
    tavern: {
      wage: crewWage(port), hands: crewTotal(ship), max: ship.cls.crewMax, rumourCost: 40, unknownPorts: game.chart.ports.filter((p) => !p.known).length,
      contract: port.contract ? { good: GOODS[port.contract.good].name, tons: port.contract.tons, delivered: Math.round(port.contract.delivered), bonus: port.contract.bonus, done: port.contract.done } : null,
    },
  };
}

function playerShip(game) {
  return game.ships.find((s) => s.id === game.playerId);
}
