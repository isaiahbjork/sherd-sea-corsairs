// The sea chart: the squares of sea a voyage fills in as it sails, the four reaches beyond the home
// waters, the ports in each, and the islands and reefs between them. One job: where things are.

import { draughtMetres } from './crew-and-cargo.js';

/** Marks the square under a ship as charted, with its neighbours in sight; returns how many squares were new. */
export function chartSeaSquare(chart, x, y) {
  const col = Math.floor(x / SQUARE_METRES);
  const row = Math.floor((chart.heightM - y) / SQUARE_METRES);
  let fresh = 0;
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      const c = col + dc;
      const r = row + dr;
      if (c < 0 || r < 0 || c >= CHART_COLS || r >= CHART_ROWS) continue;
      if (!chart.charted[r][c]) { chart.charted[r][c] = true; fresh += 1; }
    }
  }
  for (const port of chart.ports) if (!port.known && Math.hypot(port.x - x, port.y - y) < SQUARE_METRES * 1.6) { port.known = true; fresh += 1; }
  return fresh;
}

export const CHART_COLS = 9;
export const CHART_ROWS = 7;
export const SQUARE_METRES = 800;

/** The five waters of the chart: home in the middle and a reach in each direction, each with its own weather and dangers. */
export const REACHES = {
  home: { key: 'home', title: 'Home Water', windStrength: 1, note: 'steady breeze, safe harbour' },
  north: { key: 'north', title: 'North Reach', windStrength: 1.35, note: 'gales: shorten sail or lose canvas' },
  east: { key: 'east', title: 'East Reach', windStrength: 1, note: 'reefs: only a light ship crosses' },
  south: { key: 'south', title: 'South Reach', windStrength: 0.72, note: 'light airs and fat convoys' },
  west: { key: 'west', title: 'West Reach', windStrength: 1.1, note: 'patrolled: the navy hunts here' },
};

/** The share of the chart filled in, 0..100. */
export function chartedPercent(chart) {
  let n = 0;
  for (const row of chart.charted) for (const sq of row) if (sq) n += 1;
  return Math.round((100 * n) / (CHART_COLS * CHART_ROWS));
}

/** Which reach a place lies in. */
export function reachAt(chart, x, y) {
  const u = x / chart.widthM - 0.5;
  const v = y / chart.heightM - 0.5;
  if (Math.abs(u) < 0.19 && Math.abs(v) < 0.2) return REACHES.home;
  if (Math.abs(u) * 0.78 > Math.abs(v)) return u > 0 ? REACHES.east : REACHES.west;
  return v > 0 ? REACHES.north : REACHES.south;
}

/** The chart column and row (fractional) of a place, row 0 at the northern edge. */
export function chartSquareOf(chart, x, y) {
  return { col: x / SQUARE_METRES, row: (chart.heightM - y) / SQUARE_METRES };
}

/**
 * Lays out the sea for a voyage: eight ports spread over the five waters, each selling one good cheap
 * and paying well for another, with islands behind them and reefs across the eastern passages.
 */
export function drawUpSeaChart(names, random) {
  const widthM = CHART_COLS * SQUARE_METRES;
  const heightM = CHART_ROWS * SQUARE_METRES;
  const at = (col, row) => ({ x: (col + 0.5) * SQUARE_METRES, y: heightM - (row + 0.5) * SQUARE_METRES });
  const berths = [
    { col: 4, row: 3, reach: 'home', sells: 'rum', wants: 'silk', yard: true },
    { col: 3, row: 1, reach: 'north', sells: 'iron', wants: 'rum' },
    { col: 6, row: 0, reach: 'north', sells: 'furs', wants: 'sugar' },
    { col: 7, row: 3, reach: 'east', sells: 'silk', wants: 'iron', yard: true },
    { col: 8, row: 5, reach: 'east', sells: 'spice', wants: 'furs' },
    { col: 5, row: 6, reach: 'south', sells: 'sugar', wants: 'powder' },
    { col: 2, row: 5, reach: 'south', sells: 'powder', wants: 'spice', yard: true },
    { col: 0, row: 2, reach: 'west', sells: 'spice', wants: 'rum', navy: true },
  ];
  const ports = berths.map((b, i) => ({
    id: `port${i}`, name: names.ports[i], ...at(b.col, b.row), col: b.col, row: b.row, reach: b.reach,
    sells: b.sells, wants: b.wants, yard: Boolean(b.yard), navy: Boolean(b.navy), known: i === 0, radiusM: 150,
    priceTide: random() * 6.28, contract: null,
  }));
  const land = [];
  for (const port of ports) {
    const away = random() * Math.PI * 2;
    land.push({ name: port.name, kind: 'port', x: port.x + Math.sin(away) * 210, y: port.y + Math.cos(away) * 210, radiusM: 150 + random() * 60, portId: port.id });
  }
  const isles = [[1.6, 0.6], [5.2, 2.0], [2.4, 3.4], [6.2, 4.6], [3.6, 5.2], [0.8, 4.4], [7.6, 1.4]];
  isles.forEach(([col, row], i) => land.push({ name: names.isles[i], kind: 'island', ...at(col - 0.5, row - 0.5), radiusM: 110 + random() * 90 }));
  const reefs = [[5.6, 3.1], [6.4, 2.3], [6.6, 3.9], [7.4, 4.5], [5.9, 5.3], [1.4, 2.8]];
  reefs.forEach(([col, row], i) => land.push({ name: names.reefs[i % names.reefs.length], kind: 'reef', ...at(col - 0.5, row - 0.5), radiusM: 120 + random() * 60, depthM: 3.2 }));
  const charted = Array.from({ length: CHART_ROWS }, () => Array.from({ length: CHART_COLS }, () => false));
  return { widthM, heightM, ports, land, charted, course: null };
}

/** The port a ship lies off, close enough to hail the harbour boat, or null. */
export function portInHail(chart, ship) {
  for (const port of chart.ports) if (Math.hypot(port.x - ship.x, port.y - ship.y) < port.radiusM + 60) return port;
  return null;
}

/**
 * Keeps a ship off the land: an island stops her and stoves planks; a reef lets a light ship over and
 * tears the bottom out of a laden one; the chart's edge turns her back. Returns what she struck, if anything.
 */
export function mindTheLand(chart, ship, dt) {
  let struck = null;
  for (const place of chart.land) {
    const dx = ship.x - place.x;
    const dy = ship.y - place.y;
    const d = Math.hypot(dx, dy);
    if (place.kind === 'reef') {
      if (d < place.radiusM && draughtMetres(ship) > place.depthM) {
        ship.hull = Math.max(0, ship.hull - 5 * dt * (ship.speedKn / 4 + 0.5));
        ship.speedKn *= Math.max(0, 1 - 1.2 * dt);
        struck = { kind: 'reef', place };
      }
      continue;
    }
    const shore = place.radiusM * 0.82;
    if (d < shore) {
      const push = (shore - d) / Math.max(1, d);
      ship.x += dx * push;
      ship.y += dy * push;
      if (ship.speedKn > 2.5) ship.hull = Math.max(0, ship.hull - ship.speedKn * 0.6);
      ship.aground = 0.6;
      struck = { kind: 'aground', place };
    }
  }
  const margin = 60;
  if (ship.x < margin || ship.y < margin || ship.x > chart.widthM - margin || ship.y > chart.heightM - margin) {
    ship.x = Math.max(margin, Math.min(chart.widthM - margin, ship.x));
    ship.y = Math.max(margin, Math.min(chart.heightM - margin, ship.y));
    struck = struck ?? { kind: 'edge' };
  }
  return struck;
}

/** Compass bearing and distance from a ship to a place. */
export function bearingAndRange(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return { bearingDeg: ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360, rangeM: Math.hypot(dx, dy) };
}
