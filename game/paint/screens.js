// The screens off the quarterdeck, painted like the sea view: the full sea chart, a port's market,
// shipwright and tavern, the title, and the voyage's end. Each draws in the 768 x 480 frame and returns
// its clickable regions.

import { theme, thin, displayFont, textFont } from './palette.js';
import { plate, meander, meter, words } from './helm-panels.js';
import { createCamera } from './lookout-camera.js';
import { drawShip } from './ship-silhouettes.js';
import { drawSea } from './sea-painting.js';
import { GOODS } from '../sim/port-trade.js';

const C = theme.color;
const RAD = Math.PI / 180;
const REACH_LABELS = {
  north: { title: 'NORTH REACH', note: 'gales: shorten sail' },
  east: { title: 'EAST REACH', note: 'reefs: light ships only' },
  south: { title: 'SOUTH REACH', note: 'light airs, fat convoys' },
  west: { title: 'WEST REACH', note: 'navy patrols' },
  home: { title: 'HOME WATER', note: 'safe harbour' },
};

/** The whole sea chart: charted and unknown squares, the five waters, ports, land, enemies, goals and log. */
export function drawChartScreen(ctx, scene, game) {
  const chart = scene.chart;
  const regions = [];
  ground(ctx);
  headline(ctx, 'SEA CHART', `five waters to explore · ${chart.chartedPct}% charted · day ${scene.day}`, 16, 36);

  const cell = 44, gx = 42, gy = 84, gw = chart.cols * cell, gh = chart.rows * cell;
  const at = (col, row) => ({ x: gx + col * cell, y: gy + row * cell });
  ctx.fillStyle = C.glaze;
  ctx.fillRect(gx - 6, gy - 6, gw + 12, gh + 12);
  for (let r = 0; r < chart.rows; r++) {
    for (let c = 0; c < chart.cols; c++) {
      const p = at(c, r);
      if (chart.charted[r][c] === '#') {
        ctx.fillStyle = C.clay;
        ctx.fillRect(p.x, p.y, cell, cell);
        ctx.strokeStyle = thin(C.glaze, 0.35);
        ctx.lineWidth = 1;
        for (const dy of [16, 34]) {
          ctx.beginPath();
          for (let k = 0; k < 3; k++) {
            const x0 = p.x + 6 + k * 13;
            ctx.moveTo(x0, p.y + dy);
            ctx.quadraticCurveTo(x0 + 3.5, p.y + dy - 4, x0 + 7, p.y + dy);
          }
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = thin(C.clay, 0.35);
        ctx.fillRect(p.x + cell / 2 - 1, p.y + cell / 2 - 1, 2, 2);
      }
    }
  }
  ctx.strokeStyle = thin(C.glaze, 0.5);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let c = 0; c <= chart.cols; c++) { ctx.moveTo(gx + c * cell, gy); ctx.lineTo(gx + c * cell, gy + gh); }
  for (let r = 0; r <= chart.rows; r++) { ctx.moveTo(gx, gy + r * cell); ctx.lineTo(gx + gw, gy + r * cell); }
  ctx.stroke();
  ctx.strokeStyle = C.clay;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(gx - 3.5, gy - 3.5, gw + 7, gh + 7);

  // islands and reefs, in world metres: col = x / cellM, row = rows - y / cellM
  for (const land of chart.land || []) {
    const col = land.x / chart.cellM, row = chart.rows - land.y / chart.cellM;
    if (chart.charted[Math.floor(row)]?.[Math.floor(col)] !== '#') continue;
    const p = at(col, row), r = (land.radiusM / chart.cellM) * cell;
    if (land.kind === 'reef') {
      ctx.strokeStyle = C.white;
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        const a = i * 1.3, d = r * 0.6;
        const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        ctx.beginPath(); ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3); ctx.stroke();
      }
    } else {
      ctx.fillStyle = C.glaze;
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * Math.PI * 2, wob = 0.8 + 0.25 * Math.sin(a * 3 + land.x);
        const x = p.x + Math.cos(a) * r * wob, y = p.y + Math.sin(a) * r * wob * 0.8;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.fill();
    }
  }

  // the five waters: the four reaches named round the chart's edges, home water in the middle;
  // those not yet sailed are fainter
  const seen = new Set(chart.reaches);
  const edges = { north: [gx + gw / 2, gy - 14, 0], south: [gx + gw / 2, gy + gh + 16, 0], west: [gx - 24, gy + gh / 2, -90], east: [gx + gw + 24, gy + gh / 2, 90], home: [at(4.5, 4.8).x, at(4.5, 4.8).y, 0] };
  for (const [key, [x, y, turn]] of Object.entries(edges)) {
    const lab = REACH_LABELS[key];
    const on = seen.has(key);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn * RAD);
    ctx.textAlign = 'center';
    ctx.font = displayFont(14, 900);
    const tw = ctx.measureText(lab.title).width;
    ctx.font = textFont(10.5, 700);
    const nw = ctx.measureText(on ? lab.note : 'unexplored').width;
    const w = tw + nw + 26;
    ctx.fillStyle = on ? C.glaze : thin(C.glaze, 0.55);
    ctx.fillRect(-w / 2, -11, w, 22);
    if (on) { ctx.strokeStyle = C.clay; ctx.lineWidth = 0.8; ctx.strokeRect(-w / 2 + 2.5, -8.5, w - 5, 17); }
    ctx.textAlign = 'left';
    ctx.font = displayFont(14, 900);
    ctx.fillStyle = on ? C.white : thin(C.white, 0.6);
    ctx.fillText(lab.title, -w / 2 + 9, 5);
    ctx.font = textFont(10.5, 700);
    ctx.fillStyle = on ? C.clay : thin(C.clay, 0.8);
    ctx.fillText(on ? lab.note : 'unexplored', -w / 2 + 17 + tw, 4.5);
    ctx.restore();
  }

  // the course to the port she is making for
  const me = at(chart.playerCol, chart.playerRow);
  const goal = chart.course && chart.ports.find((p) => p.name === chart.course.toPort);
  if (goal) {
    const g = at(goal.col + 0.5, goal.row + 0.5);
    for (const [colour, width] of [[C.glaze, 4], [C.white, 2]]) {
      ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.moveTo(me.x, me.y); ctx.lineTo(g.x, g.y); ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // ports: known ones named with what they sell and want; unknown ones a '?'
  for (const port of chart.ports) {
    const p = at(port.col + 0.5, port.row + 0.5);
    ctx.beginPath();
    ctx.arc(p.x, p.y, port.known ? 6 : 5, 0, Math.PI * 2);
    ctx.fillStyle = port.known ? C.white : C.glaze;
    ctx.fill();
    ctx.strokeStyle = port.known ? C.glaze : C.white;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    if (!port.known) {
      ctx.font = displayFont(13, 900);
      ctx.fillStyle = C.white;
      ctx.textAlign = 'center';
      ctx.fillText('?', p.x, p.y + 4.5);
      continue;
    }
    const name = port.name.toUpperCase();
    const trade = `sells ${goodName(game, port.sells)} · wants ${goodName(game, port.wants)}`;
    ctx.font = displayFont(11.5, 800);
    const nw = ctx.measureText(name).width;
    ctx.font = textFont(10, 600);
    const tw = ctx.measureText(trade).width;
    const w = Math.max(nw, tw) + 10;
    const right = p.x + 10 + w > gx + gw;
    const lx = right ? p.x - 10 - w : p.x + 10;
    ctx.fillStyle = C.glaze;
    ctx.fillRect(lx, p.y - 13, w, 27);
    ctx.textAlign = 'left';
    ctx.font = displayFont(11.5, 800);
    ctx.fillStyle = C.white;
    ctx.fillText(name, lx + 5, p.y - 1);
    ctx.font = textFont(10, 600);
    ctx.fillStyle = C.clay;
    ctx.fillText(trade, lx + 5, p.y + 10.5);
    regions.push({ x: Math.min(lx, p.x - 8), y: p.y - 14, w: w + 18, h: 29, port: port.id });
  }

  // enemy sails and the ship herself
  for (const e of chart.enemies) {
    const p = at(e.col, e.row);
    ctx.fillStyle = e.faction === 'merchant' ? C.white : C.purple;
    ctx.strokeStyle = C.glaze;
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 6); ctx.lineTo(p.x + 6, p.y); ctx.lineTo(p.x, p.y + 6); ctx.lineTo(p.x - 6, p.y); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.save();
  ctx.translate(me.x, me.y);
  ctx.rotate(chart.headingDeg * RAD);
  ctx.fillStyle = C.white; ctx.strokeStyle = C.glaze; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(8, 8); ctx.lineTo(0, 4); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();

  // right column: goals and the log
  const rx = 484, rw = 276;
  const goals = scene.hud.goals || [];
  plate(ctx, theme, rx, 70, rw, 34 + goals.length * 30, 'VOYAGE GOALS');
  goals.forEach((g, i) => {
    const y = 70 + 32 + i * 30;
    const done = g.have >= g.need;
    ctx.strokeStyle = C.clay; ctx.lineWidth = 1.2; ctx.strokeRect(rx + 10.5, y - 8.5, 11, 11);
    if (done) { ctx.strokeStyle = C.white; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(rx + 12, y - 3); ctx.lineTo(rx + 15.5, y + 1); ctx.lineTo(rx + 21, y - 8); ctx.stroke(); }
    ctx.textAlign = 'left';
    ctx.font = textFont(11, 700);
    ctx.fillStyle = done ? C.white : C.clay;
    ctx.fillText(g.text, rx + 28, y + 1, rw - 90);
    ctx.textAlign = 'right';
    ctx.fillStyle = C.white;
    ctx.fillText(`${Math.min(g.have, g.need)} / ${g.need}`, rx + rw - 10, y + 1);
    meter(ctx, theme, rx + 28, y + 6, rw - 38, 4, g.have / g.need, C.white);
  });
  const logY = 70 + 34 + goals.length * 30 + 10;
  const log = scene.hud.log || [];
  const logH = Math.min(450 - logY, 30 + Math.max(1, log.length) * 15);
  plate(ctx, theme, rx, logY, rw, logH, "CAPTAIN'S LOG");
  ctx.textAlign = 'left';
  log.slice(0, Math.floor((logH - 30) / 15)).forEach((line, i) => {
    ctx.font = textFont(10.5, i ? 600 : 700);
    ctx.fillStyle = i ? C.clay : C.white;
    ctx.fillText(typeof line === 'string' ? line : line.text, rx + 10, logY + 38 + i * 15, rw - 20);
  });
  footer(ctx, 'click a port to lay a course  ·  M or Esc: back to the helm');
  return regions;
}

/** A port: the market, the shipwright with every class in profile, and the tavern, all at once. */
export function drawHarbourScreen(ctx, ledger, tab, scene) {
  const regions = [];
  ground(ctx);
  headline(ctx, `PORT ${ledger.name.toUpperCase()}`, `market · shipwright · tavern  ·  ${ledger.reach} · day ${ledger.day}${ledger.navy ? ' · navy station' : ''}`, 16, 40);
  ctx.textAlign = 'right';
  ctx.font = displayFont(26, 900);
  ctx.fillStyle = C.glaze;
  ctx.fillText(`${ledger.gold.toLocaleString('en-US')}`, 712, 38);
  ctx.font = textFont(12, 700);
  ctx.fillText('gold', 752, 38);

  // MARKET
  const mx = 8, my = 56, mw = 306, mh = 386;
  plate(ctx, theme, mx, my, mw, mh, 'MARKET', 'buy · sell · best market');
  ctx.font = textFont(10, 700);
  ctx.fillStyle = C.clay;
  ctx.textAlign = 'left';
  ctx.fillText('GOOD', mx + 10, my + 36);
  ctx.textAlign = 'right';
  ctx.fillText('BUY', mx + 116, my + 36);
  ctx.fillText('SELL', mx + 150, my + 36);
  ctx.fillText('HELD', mx + 184, my + 36);
  ledger.goods.forEach((g, i) => {
    const y = my + 46 + i * 40;
    if (i % 2 === 0) { ctx.fillStyle = thin(C.clay, 0.1); ctx.fillRect(mx + 6, y - 4, mw - 12, 40); }
    ctx.textAlign = 'left';
    ctx.font = textFont(12, 700);
    ctx.fillStyle = C.white;
    ctx.fillText(g.name, mx + 10, y + 11);
    ctx.font = textFont(9.5, 700);
    if (g.madeHere) { ctx.fillStyle = C.slip; ctx.fillText('MADE HERE · cheap', mx + 10, y + 23); }
    else if (g.wantedHere) { ctx.fillStyle = C.purple; ctx.fillRect(mx + 9, y + 15, 76, 11); ctx.fillStyle = C.white; ctx.fillText('WANTED · dear', mx + 12, y + 23.5); }
    ctx.textAlign = 'right';
    ctx.font = textFont(12, 700);
    ctx.fillStyle = C.white;
    ctx.fillText(String(g.buy), mx + 116, y + 11);
    ctx.fillText(String(g.sell), mx + 150, y + 11);
    ctx.fillText(g.held ? `${g.held} t` : '–', mx + 184, y + 11);
    ctx.font = textFont(9.5, 600);
    ctx.fillStyle = C.clay;
    ctx.textAlign = 'left';
    ctx.fillText(g.best ? `+${g.best.gain} at ${g.best.port}` : 'no better market known', mx + 92, y + 30, 110);
    const bx = mx + 200;
    button(ctx, bx, y - 2, 46, 15, 'BUY', true); regions.push({ x: bx, y: y - 2, w: 46, h: 15, buy: g.key, tons: 1 });
    button(ctx, bx + 50, y - 2, 46, 15, 'SELL', g.held > 0); regions.push({ x: bx + 50, y: y - 2, w: 46, h: 15, sell: g.key, tons: 1 });
    button(ctx, bx, y + 16, 46, 14, 'BUY x5', true, true); regions.push({ x: bx, y: y + 16, w: 46, h: 14, buy: g.key, tons: 5 });
    button(ctx, bx + 50, y + 16, 46, 14, 'SELL x5', g.held > 0, true); regions.push({ x: bx + 50, y: y + 16, w: 46, h: 14, sell: g.key, tons: 5 });
  });
  const hy = my + 46 + 7 * 40 + 6;
  words(ctx, mx + 10, hy + 6, [{ t: 'HOLD ', c: C.clay, w: 700 }, { t: `${Math.round(ledger.hold.tons)} / ${ledger.hold.capacity} t`, c: C.white, w: 700 }], 11.5);
  meter(ctx, theme, mx + 110, hy - 3, mw - 120, 10, ledger.hold.tons / ledger.hold.capacity, C.white);
  ctx.fillStyle = C.purple;
  ctx.fillRect(mx + 8, hy + 12, mw - 16, 22);
  ctx.strokeStyle = C.white; ctx.lineWidth = 0.9; ctx.strokeRect(mx + 10.5, hy + 14.5, mw - 21, 17);
  ctx.textAlign = 'center';
  ctx.font = displayFont(13, 900);
  ctx.fillStyle = C.white;
  ctx.fillText(`WEIGHT COSTS SPEED −${ledger.hold.speedCostPct}%`, mx + mw / 2, hy + 28);

  // SHIPWRIGHT
  const sx = 320, sy = 56, sw = 270, sh = 386;
  plate(ctx, theme, sx, sy, sw, sh, 'SHIPWRIGHT', ledger.yard.open ? 'five hulls' : 'no yard here');
  const offers = ledger.yard.offers;
  const maxOf = (f) => Math.max(...offers.map(f));
  const stats = [['SPEED', (o) => o.speedKn], ['GUNS', (o) => o.gunsPerSide], ['HOLD', (o) => o.holdTons], ['HANDY', (o) => o.turn]];
  offers.forEach((o, i) => {
    const y = sy + 26 + i * 60;
    ctx.fillStyle = o.owned ? thin(C.white, 0.12) : thin(C.clay, i % 2 ? 0.06 : 0.12);
    ctx.fillRect(sx + 6, y, sw - 12, 57);
    shipProfile(ctx, o.key, sx + 8, y + 1, 92, 55);
    ctx.textAlign = 'left';
    ctx.font = displayFont(11.5, 900);
    ctx.fillStyle = C.white;
    ctx.fillText(o.title.toUpperCase(), sx + 104, y + 13);
    ctx.textAlign = 'right';
    ctx.font = textFont(10.5, 700);
    ctx.fillStyle = o.owned ? C.white : C.clay;
    ctx.fillText(o.owned ? 'YOURS' : o.cost == null ? '–' : `${o.cost.toLocaleString('en-US')} g`, sx + sw - 10, y + 13);
    stats.forEach(([label, f], k) => {
      const ry = y + 22 + k * 8.5;
      ctx.textAlign = 'left';
      ctx.font = textFont(8.5, 700);
      ctx.fillStyle = C.clay;
      ctx.fillText(label, sx + 104, ry + 6);
      meter(ctx, theme, sx + 140, ry, sw - 156, 5, f(o) / maxOf(f), C.white);
    });
    if (ledger.yard.open && !o.owned && o.cost != null) regions.push({ x: sx + 6, y, w: sw - 12, h: 57, ship: o.key });
  });
  const ry = sy + 26 + 5 * 60 + 4;
  button(ctx, sx + 8, ry, sw - 16, 22, `REFIT hull & canvas: ${ledger.yard.repairCost} gold`, ledger.yard.repairCost > 0);
  regions.push({ x: sx + 8, y: ry, w: sw - 16, h: 22, refit: true });
  ctx.textAlign = 'center';
  ctx.font = textFont(10, 600);
  ctx.fillStyle = C.clay;
  ctx.fillText(`${ledger.ship.name} · ${ledger.ship.title} · hull ${Math.round(ledger.ship.hull * 100)}% · canvas ${Math.round(ledger.ship.canvas * 100)}%`, sx + sw / 2, ry + 36, sw - 16);

  // TAVERN
  const tx = 596, ty = 56, tw = 164, th = 300;
  const tav = ledger.tavern;
  plate(ctx, theme, tx, ty, tw, th, 'TAVERN');
  ctx.textAlign = 'left';
  words(ctx, tx + 10, ty + 46, [{ t: 'CREW ', c: C.clay, w: 700 }, { t: `${tav.hands} / ${tav.max}`, c: C.white, w: 700 }], 15);
  button(ctx, tx + 8, ty + 56, tw - 16, 18, `SIGN ON 1 hand: ${tav.wage} g`, tav.hands < tav.max); regions.push({ x: tx + 8, y: ty + 56, w: tw - 16, h: 18, hire: 1 });
  button(ctx, tx + 8, ty + 78, tw - 16, 18, `SIGN ON 5: ${tav.wage * 5} g`, tav.hands < tav.max); regions.push({ x: tx + 8, y: ty + 78, w: tw - 16, h: 18, hire: 5 });
  ctx.fillStyle = C.clay; ctx.fillRect(tx + 8, ty + 106, tw - 16, 0.8);
  button(ctx, tx + 8, ty + 116, tw - 16, 18, `PILOT'S RUMOUR: ${tav.rumourCost} g`, tav.unknownPorts > 0); regions.push({ x: tx + 8, y: ty + 116, w: tw - 16, h: 18, rumour: true });
  ctx.font = textFont(10, 600); ctx.fillStyle = C.clay; ctx.textAlign = 'left';
  ctx.fillText(`${tav.unknownPorts} ports still unknown`, tx + 10, ty + 148);
  ctx.fillStyle = C.clay; ctx.fillRect(tx + 8, ty + 158, tw - 16, 0.8);
  ctx.font = displayFont(11, 900); ctx.fillStyle = C.white;
  ctx.fillText('CONTRACT', tx + 10, ty + 176);
  ctx.font = textFont(10.5, 600);
  if (tav.contract) {
    const k = tav.contract;
    ctx.fillStyle = C.clay;
    ctx.fillText(`bring ${k.tons} t of ${goodName(null, k.good)}`, tx + 10, ty + 192, tw - 20);
    words(ctx, tx + 10, ty + 208, [{ t: 'bonus ', c: C.clay }, { t: `${k.bonus} gold`, c: C.white, w: 700 }], 10.5);
    words(ctx, tx + 10, ty + 224, [{ t: `${k.delivered} / ${k.tons}`, c: C.white, w: 700 }, { t: k.done ? ' · DONE' : ' delivered', c: C.clay }], 10.5);
    meter(ctx, theme, tx + 10, ty + 232, tw - 20, 6, k.delivered / k.tons, C.white);
  } else {
    ctx.fillStyle = C.clay;
    ctx.fillText('none posted here', tx + 10, ty + 192);
  }

  ctx.fillStyle = C.glaze;
  ctx.fillRect(tx, 364, tw, 78);
  ctx.fillStyle = C.purple;
  ctx.fillRect(tx + 6, 370, tw - 12, 44);
  ctx.strokeStyle = C.white; ctx.lineWidth = 1; ctx.strokeRect(tx + 9.5, 373.5, tw - 19, 37);
  ctx.textAlign = 'center';
  ctx.font = displayFont(20, 900);
  ctx.fillStyle = C.white;
  ctx.fillText('SET SAIL', tx + tw / 2, 399);
  ctx.font = textFont(10, 600); ctx.fillStyle = C.clay;
  ctx.fillText('Esc or Enter', tx + tw / 2, 432);
  regions.push({ x: tx, y: 364, w: tw, h: 78, leave: true });
  footer(ctx, 'buy cheap where it is made, sell dear where it is wanted  ·  a full hold sails slower');
  return regions;
}

/** The title: the game's name over the black-figure sea, two ships under sail, and the orders card. */
export function drawTitleScreen(ctx, clock) {
  const t = clock || 0;
  const look = 0;
  const scene = {
    t, land: [{ name: 'KALYDRA', kind: 'port', x: 900, y: 2050, radiusM: 260 }, { name: '', kind: 'island', x: -1200, y: 2000, radiusM: 330 }],
    ships: [], wind: { fromDeg: 270, knots: 16 }, swell: { fromDeg: 230 },
    sky: { sunBearingDeg: -8, sunAltDeg: 7.5, birds: [{ bearingDeg: 9, altDeg: 6, span: 6 }, { bearingDeg: 11.5, altDeg: 4.8, span: 4.5 }] },
    chartMarks: { originLatDeg: 36.5, originLonDeg: 24.2, minuteM: 100, graticuleMin: 2, rose: { x: -200, y: 220, radiusM: 46 }, course: null },
    dolphins: [],
  };
  const camera = createCamera({ focusX: 0, focusY: 120, lookDeg: look, heightM: 110, backM: 280, fovDeg: 52, horizonM: 2300, horizonFrac: 0.42, shipScale: 3.5 }, theme.frame);
  ctx.fillStyle = C.clay;
  ctx.fillRect(0, 0, 768, 480);
  drawSea(ctx, camera, scene, theme);
  const ships = [
    { id: 'a', name: '', cls: 'brigantine', faction: 'player', x: 70 + Math.sin(t * 0.1) * 4, y: 260, headingDeg: 290, heelDeg: 7, speedKn: 7, sailSet: 1, canvas: 1 },
    { id: 'b', name: '', cls: 'xebec', faction: 'navy', x: -300, y: 900, headingDeg: 70, heelDeg: 5, speedKn: 6, sailSet: 1, canvas: 1 },
  ];
  for (const s of ships.sort((a, b) => camera.distanceTo(b.x, b.y) - camera.distanceTo(a.x, a.y))) drawShip(ctx, camera, s, theme, { wind: scene.wind, t });

  ctx.fillStyle = C.glaze;
  ctx.fillRect(0, 24, 768, 112);
  meander(ctx, 0, 28, 768, 6, C.clay);
  meander(ctx, 0, 124, 768, 6, C.clay);
  ctx.textAlign = 'center';
  ctx.font = displayFont(46, 900);
  ctx.fillStyle = C.white;
  ctx.fillText('SHERD SEA CORSAIRS', 384, 88);
  ctx.font = textFont(13, 600);
  ctx.fillStyle = C.clay;
  ctx.fillText('Sail a brigantine across a sea painted on a pot: trade wine and bronze, chart five waters, take prizes.', 384, 112);

  ctx.fillStyle = C.glaze;
  ctx.fillRect(110, 360, 548, 96);
  ctx.strokeStyle = C.clay; ctx.lineWidth = 0.9; ctx.strokeRect(113.5, 363.5, 541, 89);
  ctx.font = displayFont(17, 900);
  ctx.fillStyle = C.white;
  ctx.fillText('ENTER: begin a voyage     ·     B: battle practice', 384, 388);
  ctx.font = textFont(10.5, 600);
  ctx.fillStyle = C.clay;
  ctx.fillText('A/D helm · W/S canvas · Q/E broadsides · mouse: lay the guns, click to fire · 1 2 3 crew to sails/guns/repair', 384, 410);
  ctx.fillText('R shot · J jettison cargo · M chart · Enter: go ashore · , . look around · P pause · N mute', 384, 426);
  ctx.fillStyle = C.white;
  ctx.fillText('wind, canvas, crew and cargo set her speed; the guns only bear on the beam', 384, 444);
  return [];
}

/** The end of a voyage: won or lost, why, and the tally. */
export function drawVoyageEnd(ctx, scene, over) {
  ground(ctx);
  ctx.fillStyle = C.glaze;
  ctx.fillRect(84, 40, 600, 400);
  meander(ctx, 96, 52, 576, 6, C.clay);
  meander(ctx, 96, 422, 576, 6, C.clay);
  ctx.textAlign = 'center';
  ctx.font = displayFont(36, 900);
  ctx.fillStyle = over.won ? C.white : C.purple;
  ctx.fillText(over.won ? 'THE SEA IS YOURS' : 'LOST WITH ALL HANDS', 384, 112);
  ctx.font = textFont(13, 600);
  ctx.fillStyle = C.clay;
  ctx.fillText(over.reason, 384, 140, 560);
  const tally = [
    [`${scene.day}`, 'days at sea'], [scene.hud.cargo.gold.toLocaleString('en-US'), 'gold'], [`${scene.hud.prizes}`, 'prizes taken'],
    [`${scene.hud.sunk}`, 'ships sunk'], [`${scene.chart.chartedPct}%`, 'charted'],
  ];
  tally.forEach(([big, small], i) => {
    const x = 144 + i * 120;
    ctx.font = displayFont(28, 900); ctx.fillStyle = C.white; ctx.fillText(big, x, 204);
    ctx.font = textFont(11, 600); ctx.fillStyle = C.clay; ctx.fillText(small, x, 222);
  });
  (scene.hud.goals || []).forEach((g, i) => {
    const done = g.have >= g.need;
    ctx.font = textFont(12, 700);
    ctx.fillStyle = done ? C.white : C.clay;
    ctx.fillText(`${done ? '✓' : '·'}  ${g.text}  ${Math.min(g.have, g.need)} / ${g.need}`, 384, 262 + i * 22);
  });
  ctx.font = displayFont(18, 900);
  ctx.fillStyle = C.white;
  ctx.fillText('ENTER: sail again', 384, 404);
  return [];
}

// ---- shared pieces ----------------------------------------------------------------------------

function ground(ctx) {
  ctx.fillStyle = C.clay;
  ctx.fillRect(0, 0, 768, 480);
  ctx.strokeStyle = thin(C.slip, 0.5);
  ctx.lineWidth = 1;
  for (let y = 6; y < 480; y += 9) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(768, y + 0.5); ctx.stroke(); }
}

function headline(ctx, title, sub, x, y) {
  ctx.textAlign = 'left';
  ctx.font = displayFont(30, 900);
  ctx.fillStyle = C.glaze;
  ctx.fillText(title, x, y);
  const w = ctx.measureText(title).width;
  ctx.font = textFont(12, 700);
  ctx.fillStyle = C.glaze;
  ctx.fillText(sub, x + w + 14, y - 2);
}

function footer(ctx, text) {
  ctx.fillStyle = C.glaze;
  ctx.fillRect(0, 463, 768, 17);
  meander(ctx, 0, 459, 768, 4, C.glaze);
  ctx.textAlign = 'center';
  ctx.font = textFont(10.5, 600);
  ctx.fillStyle = C.clay;
  ctx.fillText(text, 384, 475);
}

function button(ctx, x, y, w, h, label, live, quiet) {
  ctx.fillStyle = live ? (quiet ? C.glaze : C.clay) : thin(C.clay, 0.25);
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = C.clay;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.textAlign = 'center';
  ctx.font = textFont(h > 16 ? 11 : 9.5, 700);
  ctx.fillStyle = live ? (quiet ? C.clay : C.glaze) : thin(C.glaze, 0.6);
  ctx.fillText(label, x + w / 2, y + h / 2 + 3.5, w - 6);
}

/** One ship class drawn in profile, broadside on, sized into a box: how the classes are told apart. */
function shipProfile(ctx, key, x, y, w, h) {
  const camera = createCamera({ focusX: 0, focusY: 0, lookDeg: 0, heightM: 6, backM: 300, fovDeg: 30, horizonM: 2300, horizonFrac: 0.2, shipScale: 1 }, theme.frame);
  const base = camera.project(0, 0, 0);
  const ship = { id: key, name: '', cls: key, faction: 'player', x: 0, y: 0, headingDeg: 90, heelDeg: 0, speedKn: 0, sailSet: 1, canvas: 1 };
  const k = Math.min(w / 120, h / 92);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.translate(x + w / 2 - base.x * k, y + h - 6 - base.y * k);
  ctx.scale(k, k);
  drawShip(ctx, camera, ship, theme, { wind: { fromDeg: 200 }, t: 0, silhouette: false });
  ctx.restore();
  ctx.fillStyle = C.clay;
  ctx.fillRect(x + 4, y + h - 6, w - 8, 1.2);
}

function goodName(game, key) {
  return GOODS[key] ? GOODS[key].name : key;
}
